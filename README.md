# Jyoti Enterprises storefront

Run from this folder with Python 3.10 or newer:

    python server.py --port 3001

Open http://127.0.0.1:3001/. This starts the storefront and its account and order API. Serving the static build alone does not enable sign-in or checkout.

Accounts and orders are stored in the local SQLite database. Sign in before checking out to show orders in the customer account. Guest orders get a reference on completion. Orders start as Awaiting confirmation. Pricing, availability, payment and delivery are arranged directly with Jyoti Enterprises. The app currently does not send order notifications.

The server binds to the local machine. Public production deployment requires a production hosting and security configuration.
