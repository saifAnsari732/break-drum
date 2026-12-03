const cartKey = 'jyoti-cart-v1';
const productById = new Map(products.map((product) => [product.id, product]));
let cart = {};
try {
  const saved = JSON.parse(localStorage.getItem(cartKey) || '{}');
  for (const [id, qty] of Object.entries(saved ?? {})) {
    if (productById.has(id) && Number.isInteger(qty) && qty > 0) cart[id] = Math.min(qty, 999);
  }
} catch {
  // The storefront can still use the cart for this page.
}

const page = document.querySelector('#shop-page');
const params = new URLSearchParams(location.search);
const view = params.get('view');

function updateCount() {
  const count = Object.values(cart).reduce((total, qty) => total + qty, 0);
  document.querySelectorAll('[data-cart-count]').forEach((badge) => { badge.textContent = count; });
}

function setQuantity(id, qty) {
  if (!productById.has(id)) return;
  if (qty > 0) cart[id] = Math.min(qty, 999);
  else delete cart[id];
  try { localStorage.setItem(cartKey, JSON.stringify(cart)); } catch { /* Storage unavailable. */ }
  updateCount();
}

function cartRows() {
  return Object.entries(cart).map(([id, qty]) => {
    const product = productById.get(id);
    return `<article class="cart-row"><img src="${product.image}" alt="">
      <a href="shop.html?product=${id}"><strong>${product.name}</strong></a>
      <div class="cart-controls">
        <button type="button" data-adjust="-1" data-item="${id}" aria-label="Decrease ${product.name} quantity" ${qty === 1 ? 'disabled' : ''}>−</button>
        <span aria-label="Quantity">${qty}</span>
        <button type="button" data-adjust="1" data-item="${id}" aria-label="Increase ${product.name} quantity" ${qty === 999 ? 'disabled' : ''}>+</button>
        <button type="button" data-remove="${id}">Remove</button>
      </div></article>`;
  }).join('');
}

const info = {
  about: ['About Jyoti Enterprises', 'We provide tool room work, component machining and industrial job work in Ballabhgarh, Faridabad.', 'Explore our workshop', 'index.html#capabilities'],
  ordering: ['Ordering help', 'Add products and quantities to your cart, then open checkout to prepare your order message. Jyoti Enterprises confirms availability, pricing, delivery and payment directly.', 'Browse products', 'index.html#work'],
  privacy: ['Privacy', 'Your cart is saved in this browser. Checkout details are included in your WhatsApp message when you choose to send it. You can clear saved items from your cart.', 'Open your cart', 'shop.html?view=cart']
};

function render() {
  if (!page) return;
  const id = params.get('product');
  const product = productById.get(id);
  if (product) {
    document.title = product.name + ' | Jyoti Enterprises';
    page.innerHTML = `<nav class="product-breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><a href="index.html#work">Products</a><span aria-hidden="true">/</span><span aria-current="page">${product.name}</span></nav>
      <article class="product-page-grid">
        <figure class="product-stage"><img src="${product.image}" alt="${product.name}"><figcaption>${product.sample ? 'Illustrative product image' : 'Jyoti Enterprises product photo'}</figcaption></figure>
        <div class="product-buy">
          <span class="section-kicker">${(product.categories || industrialProductCategories[product.id] || []).includes('drums') ? 'BRAKE DRUMS' : 'INDUSTRIAL COMPONENTS'}</span>
          <h1>${product.name}</h1>${product.description ? '<p>' + product.description + '</p>' : ''}
          <p>${product.sample ? 'Confirm dimensions and application with Jyoti Enterprises before ordering.' : 'Industrial component from the Jyoti Enterprises product profile. Confirm dimensions and finish for your application.'}</p>
          <form id="product-order" class="detail-form" data-product="${id}"><label>Quantity <input name="quantity" type="number" value="1" min="1" max="999" required></label>
            <button class="button button-orange" type="submit">Add to cart</button></form>
          <a class="under-link" href="shop.html?view=cart">View cart</a>
          <dl class="product-specs"><dt>Material</dt><dd>${product.material || "Confirm with workshop"}</dd><dt>Dimensions</dt><dd>Confirm against drawing or sample</dd><dt>Availability</dt><dd>Contact workshop</dd><dt>Price</dt><dd>Request current price</dd></dl><div class="product-actions"><button class="button button-orange" type="submit" form="product-order" name="buy" value="now">Buy now</button><a class="under-link" href="${industrialWhatsApp("Hello Jyoti Enterprises, please share pricing and specifications for " + product.name)}">WhatsApp enquiry</a></div><p class="product-purchase-note">Jyoti Enterprises confirms pricing and availability after you share your order at checkout.</p>
        </div>
      </article>`;
    return;
  }
  if (renderIndustrialPage(view, page)) return;
  if (view === 'login' || view === 'signup') {
    const signup = view === 'signup';
    const title = signup ? 'Create an account' : 'Welcome back';
    document.title = title + ' | Jyoti Enterprises';
    page.innerHTML = `<section class="account-panel">
      <div class="account-intro"><span class="section-kicker">JYOTI ENTERPRISES</span>
        <h1>${title}</h1><p>${signup ? 'Set up your Jyoti Enterprises account.' : 'Sign in to your Jyoti Enterprises account.'}</p>
        <img src="assets/brake-drum-cutout.png" alt="" width="300" height="250">
      </div>
      <div class="account-content">
        <h2>${signup ? 'Sign up' : 'Login'}</h2>
        <p class="account-status" id="account-status">Account access is currently unavailable. You can continue shopping and check out as a guest.</p>
        <form class="account-form" aria-describedby="account-status">
          <fieldset disabled>
            ${signup ? '<label>Full name <input autocomplete="name" type="text"></label>' : ''}
            <label>Email address <input autocomplete="email" type="email"></label>
            <label>Password <input autocomplete="${signup ? 'new-password' : 'current-password'}" type="password"></label>
            <button class="button button-orange" type="button">${signup ? 'Create account' : 'Sign in'}</button>
          </fieldset>
        </form>
        <p>${signup ? 'Already have an account?' : 'New to Jyoti Enterprises?'} <a class="under-link" href="shop.html?view=${signup ? 'login' : 'signup'}">${signup ? 'Login' : 'Sign up'}</a></p>
        <a class="under-link" href="index.html#work">Continue shopping</a>
      </div>
    </section>`;
    return;
  }
  if (view === 'cart' || view === 'checkout') {
    const rows = cartRows();
    if (!rows) {
      page.innerHTML = '<div class="cart-empty"><span class="section-kicker">SHOPPING CART</span><h1>Your cart is empty</h1><p>Explore machined components, castings and brake drums from Jyoti Enterprises.</p><a class="button button-orange" href="index.html#work">Browse products</a></div>';
    } else if (view === 'cart') {
      page.innerHTML = `<div class="cart-heading"><a class="under-link" href="index.html#work">Continue shopping</a><h1>Your cart</h1><p>Review your components and quantities before checkout.</p></div>
      <div class="cart-layout">
        <section class="cart-panel" aria-label="Cart items"><div class="cart-panel-heading"><h2>Selected products</h2><span>${Object.keys(cart).length} <span class="cart-count-label">in cart</span></span></div><div class="cart-list">${rows}</div></section>
        <aside class="cart-summary" aria-labelledby="cart-summary-title"><h2 id="cart-summary-title">Order summary</h2>
          <div class="cart-summary-row"><span>Total units</span><strong>${Object.values(cart).reduce((total, qty) => total + qty, 0)}</strong></div>
          <p>Pricing and availability are confirmed by Jyoti Enterprises after you share your order.</p>
          <a class="button button-orange" href="shop.html?view=checkout">Continue to checkout</a>
        </aside>
      </div>`;
    } else {
      page.innerHTML = `<h1>Checkout</h1><p>Review your cart and open your order message in WhatsApp. Jyoti Enterprises will confirm pricing and availability directly.</p>
      <div class="cart-list">${rows}</div><form id="checkout-form"><label>Name <input name="name" autocomplete="name" required maxlength="100"></label>
      <label>Mobile number <input name="mobile" type="tel" autocomplete="tel" required pattern="[+0-9 ()-]{7,20}"></label><label>Email <input name="email" type="email" autocomplete="email" required></label><label>Company (optional) <input name="company" autocomplete="organization" maxlength="120"></label><label>Delivery address <textarea name="address" autocomplete="street-address" required maxlength="400"></textarea></label><p>Total amount: pending price confirmation.</p>
      <label>Order notes <textarea name="notes" maxlength="500"></textarea></label><button class="button button-orange">Continue to WhatsApp</button></form>`;
    }
    return;
  }
  const [title, description, label, url] = (Object.hasOwn(info, view) ? info[view] : null) || ['Page unavailable', 'Explore the product catalog to continue.', 'Browse products', 'index.html#work'];
  page.innerHTML = `<h1>${title}</h1><p>${description}</p><a class="button button-orange" href="${url}">${label}</a>`;
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const { add, adjust, item, remove } = button.dataset;
  if (add) {
    setQuantity(add, (cart[add] || 0) + 1);
    button.textContent = 'Added to cart';
  } else if (adjust || remove) {
    const focused = adjust ? `[data-item="${item}"][data-adjust="${adjust}"]` : 'h1';
    setQuantity(remove || item, remove ? 0 : (cart[item] || 0) + Number(adjust));
    if (view === 'checkout' && Object.keys(cart).length) {
      page.querySelector('.cart-list').innerHTML = cartRows();
    } else render();
    const next = page.querySelector(focused);
    if (next?.matches('h1')) next.tabIndex = -1;
    next?.focus();
  }
});

document.addEventListener('submit', (event) => {
  const form = event.target;
  if (form.matches('.detail-form')) {
    event.preventDefault();
    const id = form.dataset.product;
    setQuantity(id, (cart[id] || 0) + Number(new FormData(form).get('quantity')));
    if (event.submitter?.value === 'now') location.href = 'shop.html?view=checkout';
    else form.querySelector('button').textContent = 'Added to cart';
  } else if (form.id === 'checkout-form') {
    event.preventDefault();
    const fields = new FormData(form);
    const items = Object.entries(cart).map(([id, qty]) => `• ${qty} × ${productById.get(id).name}`);
    const message = ['Hello Jyoti Enterprises, I would like to place an order.', '', ...items, '', 'Name: ' + fields.get('name'), 'Mobile: ' + fields.get('mobile'), 'Email: ' + fields.get('email'), 'Company: ' + fields.get('company'), 'Delivery address: ' + fields.get('address'), 'Notes: ' + fields.get('notes')].join('\n');
    location.href = 'https://wa.me/918510961994?text=' + encodeURIComponent(message);
  }
});

updateCount();
render();






