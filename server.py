import hashlib
import hmac
import json
import re
import secrets
import shutil
import sqlite3
import time
from contextlib import closing
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
DATABASE = ROOT / "store.sqlite3"
CATALOG = {item["id"]: item for item in json.loads(
    (ROOT / "products.js").read_text(encoding="utf-8-sig").split("=", 1)[1].strip().rstrip(";")
)}
SESSION_SECONDS = 7 * 24 * 60 * 60


def connect():
    db = sqlite3.connect(DATABASE)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def initialize():
    with closing(connect()) as db, db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS customers (
                id INTEGER PRIMARY KEY, name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL, password TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id),
                expires INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS orders (
                reference TEXT PRIMARY KEY, customer_id INTEGER REFERENCES customers(id),
                request_key TEXT UNIQUE, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                status TEXT NOT NULL, delivery TEXT NOT NULL, items TEXT NOT NULL
            );
        """)


def password_hash(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 600_000).hex()


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def field(data, key, max_length, required=True):
    value = data.get(key, "")
    if not isinstance(value, str) or len(value) > max_length or (required and not value.strip()):
        raise ValueError("Enter a valid " + key + ".")
    return value.strip()


class StoreHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "dist"), **kwargs)

    def json_response(self, data, status=200, cookie=None):
        payload = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(payload)))
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(payload)

    def session(self):
        for entry in self.headers.get("Cookie", "").split(";"):
            name, _, value = entry.strip().partition("=")
            if name == "jyoti_session" and re.fullmatch(r"[A-Za-z0-9_-]{43}", value):
                return token_hash(value)
        return ""

    def customer(self, db):
        return db.execute("""
            SELECT customers.id, name, email FROM sessions JOIN customers
            ON customers.id = sessions.customer_id WHERE token_hash = ? AND expires > ?
        """, (self.session(), int(time.time()))).fetchone()

    def do_GET(self):
        path = urlsplit(self.path).path
        if not path.startswith("/api/"):
            return super().do_GET()
        with closing(connect()) as db:
            customer = self.customer(db)
            if path == "/api/account":
                return self.json_response({"customer": dict(customer) if customer else None})
            if path == "/api/orders" and customer:
                orders = db.execute(
                    "SELECT reference, created, status, items FROM orders WHERE customer_id = ? ORDER BY created DESC",
                    (customer["id"],),
                ).fetchall()
                return self.json_response({"orders": [
                    dict(row) | {"items": json.loads(row["items"])} for row in orders
                ]})
            if path == "/api/orders":
                return self.json_response({"error": "Sign in to view orders."}, 401)
        self.json_response({"error": "Page not found."}, 404)

    def do_POST(self):
        origin = self.headers.get("Origin")
        if origin and urlsplit(origin).netloc.lower() != self.headers.get("Host", "").lower():
            return self.json_response({"error": "Request origin is invalid."}, 403)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if self.headers.get_content_type() != "application/json" or not 0 < size <= 16000:
                raise ValueError("Invalid request.")
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError("Invalid request.")
            with closing(connect()) as db, db:
                path = urlsplit(self.path).path
                if path in ("/api/signup", "/api/login"):
                    return self.authenticate(db, data, path == "/api/signup")
                if path == "/api/logout":
                    db.execute("DELETE FROM sessions WHERE token_hash = ?", (self.session(),))
                    db.commit()
                    return self.json_response({}, cookie="jyoti_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax")
                if path == "/api/orders":
                    return self.place_order(db, data)
                self.json_response({"error": "Page not found."}, 404)
        except (ValueError, TypeError) as error:
            self.json_response({"error": str(error)}, 400)

    def authenticate(self, db, data, signup):
        email = field(data, "email", 254).lower()
        password = data.get("password")
        if not isinstance(password, str) or not 8 <= len(password) <= 128:
            raise ValueError("Use a password between 8 and 128 characters.")
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            raise ValueError("Enter a valid email address.")
        if signup:
            name = field(data, "name", 100)
            salt = secrets.token_bytes(16)
            try:
                customer_id = db.execute(
                    "INSERT INTO customers (name, email, password) VALUES (?, ?, ?)",
                    (name, email, salt.hex() + ":" + password_hash(password, salt)),
                ).lastrowid
            except sqlite3.IntegrityError:
                return self.json_response({"error": "This email already has an account."}, 409)
        else:
            row = db.execute("SELECT * FROM customers WHERE email = ?", (email,)).fetchone()
            salt, expected = row["password"].split(":") if row else ("00" * 16, "0" * 64)
            if not hmac.compare_digest(password_hash(password, bytes.fromhex(salt)), expected) or not row:
                return self.json_response({"error": "Email or password is incorrect."}, 401)
            customer_id = row["id"]
        token = secrets.token_urlsafe(32)
        expiry = int(time.time()) + SESSION_SECONDS
        db.execute("DELETE FROM sessions WHERE expires <= ? OR token_hash = ?", (int(time.time()), self.session()))
        db.execute("INSERT INTO sessions VALUES (?, ?, ?)", (token_hash(token), customer_id, expiry))
        db.commit()
        self.json_response({}, cookie=f"jyoti_session={token}; Path=/; Max-Age={SESSION_SECONDS}; HttpOnly; SameSite=Lax")

    def place_order(self, db, data):
        delivery = {key: field(data, key, limit, required) for key, limit, required in (
            ("name", 100, True), ("mobile", 20, True), ("email", 254, True),
            ("company", 120, False), ("address", 400, True), ("notes", 500, False)
        )}
        if not re.fullmatch(r"[+0-9 ()-]{7,20}", delivery["mobile"]):
            raise ValueError("Enter a valid mobile number.")
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", delivery["email"]):
            raise ValueError("Enter a valid email address.")
        quantities = data.get("items")
        if not isinstance(quantities, dict) or not quantities or len(quantities) > len(CATALOG):
            raise ValueError("Your cart is empty or invalid.")
        items = []
        for product_id, qty in quantities.items():
            if product_id not in CATALOG or type(qty) is not int or not 1 <= qty <= 999:
                raise ValueError("A product or quantity is invalid.")
            items.append({"name": CATALOG[product_id]["name"], "quantity": qty})
        request_key = field(data, "requestKey", 64)
        if not re.fullmatch(r"[a-f0-9-]{36}", request_key):
            raise ValueError("Invalid order request.")
        customer = self.customer(db)
        reference = "JE-" + secrets.token_hex(5).upper()
        db.execute("""
            INSERT OR IGNORE INTO orders (reference, customer_id, request_key, status, delivery, items)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (reference, customer["id"] if customer else None, request_key, "Awaiting confirmation",
              json.dumps(delivery), json.dumps(items)))
        result = db.execute("SELECT reference FROM orders WHERE request_key = ?", (request_key,)).fetchone()
        db.commit()
        self.json_response({"reference": result["reference"]}, 201)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Run Jyoti Enterprises storefront")
    parser.add_argument("--port", type=int, default=3000)
    args = parser.parse_args()
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    shutil.copytree(ROOT / "assets", dist / "assets", dirs_exist_ok=True)
    for name in ("index.html", "shop.html", "styles.css", "storefront.css", "catalog.css",
                 "script.js", "products.js", "industrial.js", "shop.js", "commerce.js"):
        shutil.copy2(ROOT / name, dist / name)
    initialize()
    with ThreadingHTTPServer(("127.0.0.1", args.port), StoreHandler) as server:
        print(f"Jyoti Enterprises is running at http://127.0.0.1:{args.port}/", flush=True)
        server.serve_forever()

