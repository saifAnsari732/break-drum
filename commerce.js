async function commerceRequest(path, body) {
  const options = body === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  };
  const response = await fetch('/api/' + path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Store service is unavailable. Please try again.');
  return data;
}

const orderRequestKey = crypto.randomUUID();
document.addEventListener('submit', async (event) => {
  const form = event.target;
  const isAccount = form.matches('.account-form');
  if (!isAccount && form.id !== 'checkout-form') return;
  event.preventDefault();
  const button = form.querySelector('button');
  if (button.disabled) return;
  const status = isAccount ? document.querySelector('#account-status') : form.querySelector('.checkout-feedback');
  status.setAttribute('role', 'status');
  status.textContent = isAccount ? 'Checking your account…' : 'Saving your order…';
  button.disabled = true;
  try {
    const fields = Object.fromEntries(new FormData(form));
    if (isAccount) {
      await commerceRequest(view === 'signup' ? 'signup' : 'login', fields);
      location.assign('shop.html?view=orders');
      return;
    }
    const result = await commerceRequest('orders', { ...fields, items: cart, requestKey: orderRequestKey });
    for (const id of Object.keys(cart)) setQuantity(id, 0);
    page.innerHTML = `<section class="cart-empty"><span class="section-kicker">ORDER RECEIVED</span><h1>Thank you for your order</h1><p>Order reference <strong>${result.reference}</strong></p><p>Jyoti Enterprises will confirm pricing, availability and delivery using the contact details provided.</p><a class="button button-orange" href="shop.html?view=catalog">Continue shopping</a></section>`;
    page.querySelector('h1').tabIndex = -1;
    page.querySelector('h1').focus();
  } catch (error) {
    status.textContent = error.message;
    button.disabled = false;
  }
});

async function loadOrderHistory() {
  page.innerHTML = '<h1>My orders</h1><p role="status">Loading orders…</p>';
  try {
    const { customer } = await commerceRequest('account');
    if (!customer) {
      page.innerHTML = '<h1>My orders</h1><p>Sign in to view orders placed with your account.</p><a class="button button-orange" href="shop.html?view=login">Sign in</a>';
      return;
    }
    const { orders } = await commerceRequest('orders');
    page.innerHTML = '<h1>My orders</h1><button type="button" class="button button-orange" id="sign-out">Sign out</button><p id="order-status" role="status"></p><div class="cart-list"></div>';
    const list = page.querySelector('.cart-list');
    if (!orders.length) list.textContent = 'You have no orders yet.';
    for (const order of orders) {
      const row = document.createElement('article');
      row.className = 'cart-summary';
      const title = document.createElement('h2');
      title.textContent = order.reference;
      const details = document.createElement('p');
      details.textContent = order.status + ' · ' + order.created.slice(0, 10);
      const items = document.createElement('p');
      items.textContent = order.items.map((item) => item.quantity + ' × ' + item.name).join(', ');
      row.append(title, details, items);
      list.append(row);
    }
    page.querySelector('#sign-out').onclick = async () => {
      try {
        await commerceRequest('logout', {});
        location.assign('shop.html?view=login');
      } catch (error) {
        page.querySelector('#order-status').textContent = error.message;
      }
    };
  } catch (error) {
    page.querySelector('[role="status"]').textContent = error.message;
  }
}

if (view === 'orders') loadOrderHistory();
if (view === 'login' || view === 'signup') {
  commerceRequest('account').then(({ customer }) => {
    if (customer) location.replace('shop.html?view=orders');
  }).catch(() => {});
}
