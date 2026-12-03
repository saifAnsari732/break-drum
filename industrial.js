const industrialCategories = [
  ['drums', 'Industrial brake drums', 'Brake drum samples and raw castings.', 'cast-iron-brake-drum'],
  ['precision', 'Precision machined components', 'Machined housings and fittings.', 'circular-machined-housing'],
  ['metal', 'Metal components', 'Cast rings and metal parts.', 'cast-metal-rings'],
  ['toolroom', 'Tool room products', 'Component work based on drawings.', 'machined-fittings'],
  ['custom', 'Customized industrial parts', 'Parts made to customer requirements.', 'raw-brake-drum-casting'],
  ['lathe', 'Lathe work products', 'Turned rings and bushings.', 'turned-metal-bushing']
];

const industrialProductCategories = {
  'cast-metal-rings': ['metal', 'lathe'],
  'circular-machined-housing': ['precision', 'toolroom', 'custom'],
  'machined-fittings': ['precision', 'toolroom'],
  'turned-metal-bushing': ['lathe', 'precision'],
  'cast-iron-brake-drum': ['drums'],
  'heavy-duty-brake-drum': ['drums'],
  'raw-brake-drum-casting': ['drums', 'metal', 'custom']
};

function industrialWhatsApp(message) {
  return 'https://wa.me/918510961994?text=' + encodeURIComponent(message);
}

function renderIndustrialPage(view, page) {
  if (view === 'catalog') {
    document.title = 'Product catalogue | Jyoti Enterprises';
    const options = industrialCategories.map(([id, title]) => `<option value="${id}">${title}</option>`).join('');
    page.innerHTML = `<div class="industrial-heading"><h1>Product catalogue</h1><p>Browse industrial components and brake drums.</p></div>
      <div class="catalog-controls"><label>Search products<input type="search" id="catalog-query" placeholder="Try brake drum or bushing"></label>
      <label>Category<select id="catalog-category"><option value="">All categories</option>${options}</select></label></div>
      <p id="catalog-count" role="status"></p><div class="gallery-grid" id="catalog-results"></div>`;
    const query = page.querySelector('#catalog-query');
    const category = page.querySelector('#catalog-category');
    const results = page.querySelector('#catalog-results');
    category.value = new URLSearchParams(location.search).get('category') || '';
    function update() {
      const term = query.value.trim().toLowerCase();
      const matches = products.filter((product) => {
        const groups = product.categories || industrialProductCategories[product.id] || [];
        return product.name.toLowerCase().includes(term) && (!category.value || groups.includes(category.value));
      });
      page.querySelector('#catalog-count').textContent = matches.length ? `${matches.length} products` : 'No products found. Try another search or category.';
      results.innerHTML = matches.map((product) => `<figure class="gallery-item"><a class="product-image-link" href="shop.html?product=${product.id}"><div class="gallery-image"><img src="${product.image}" alt="${product.name}" loading="lazy"></div></a><figcaption>
        <strong>${product.name}</strong><small>${product.description || ""}</small><small>${product.sample ? 'Illustrative sample · Confirm fitment' : 'Industrial component · Confirm dimensions'}</small>
        <a class="under-link" href="shop.html?product=${product.id}">View details</a>
        <a class="under-link" href="${industrialWhatsApp('Hello Jyoti Enterprises, I am interested in ' + product.name)}">WhatsApp enquiry</a>
        <button type="button" class="product-quote" data-add="${product.id}">Add to cart</button></figcaption></figure>`).join('');
    }
    query.addEventListener('input', update);
    category.addEventListener('change', update);
    update();
    if (location.hash === '#catalog-query') query.focus();
    return true;
  }

  if (view === 'about' || view === 'manufacturing') {
    const manufacturing = view === 'manufacturing';
    const title = manufacturing ? 'Manufacturing capabilities' : 'About Jyoti Enterprises';
    document.title = title + ' | Jyoti Enterprises';
    const work = ['Precision Tool Room Work', 'Industrial Job Work', 'Customized Metal Components', 'Lathe Work', 'Surface Grinding', 'Drill Machine Work'];
    page.innerHTML = `<div class="industrial-split"><div><h1>${title}</h1><p>Jyoti Enterprises provides precision tool room work, industrial job work and customized engineering components in Ballabhgarh, Faridabad.</p><p>Discuss drawings, material and finish requirements with our team before production.</p><a class="button button-orange" href="shop.html?view=contact">Contact us</a></div><img src="assets/casting-rings.jpg" alt="Industrial cast rings from Jyoti Enterprises"></div>
      <h2>Workshop equipment</h2><div class="capability-strip"><span><b>6</b> Lathes</span><span><b>2</b> Surface grinders</span><span><b>2</b> Drill machines</span><a href="shop.html?view=contact">Discuss your job</a></div>
      <h2 class="industrial-subheading">Services</h2><ul class="industrial-services">${work.map((service) => `<li>${service}</li>`).join('')}</ul>`;
    return true;
  }

  if (view === 'contact') {
    document.title = 'Contact | Jyoti Enterprises';
    page.innerHTML = `<div class="industrial-split"><div><h1>Contact Jyoti Enterprises</h1><p><a href="tel:+918510961994">+91 85109 61994</a> · <a href="tel:+918796472362">+91 87964 72362</a></p>
      <address>Gali No. 2, Jeevan Nagar Part 2, near Chandila School, Gaounchi, Ballabhgarh, Faridabad 121004, Haryana, India</address><p>GSTIN 06FMMPA5723B1ZF</p>
      <a class="under-link" href="https://maps.google.com/?q=Gali+No.+2+Jeevan+Nagar+Part+2+Ballabhgarh+Faridabad+121004">Get directions</a></div>
      <form id="industrial-enquiry"><h2>Send an enquiry</h2><label>Name<input name="name" autocomplete="name" required maxlength="100"></label><label>Mobile<input name="mobile" type="tel" autocomplete="tel" required pattern="[+0-9 ()-]{7,20}"></label><label>Requirement<textarea name="message" required maxlength="1000"></textarea></label><button class="button button-orange">Continue to WhatsApp</button></form></div>`;
    page.querySelector('#industrial-enquiry').addEventListener('submit', (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      location.href = industrialWhatsApp(['Hello Jyoti Enterprises', data.get('name'), data.get('mobile'), data.get('message')].join('\n'));
    });
    return true;
  }
  return false;
}


const newProductsGrid = document.querySelector('#new-products-grid');
if (newProductsGrid) {
  newProductsGrid.innerHTML = products.filter((product) => product.description).map((product) => {
    const url = 'shop.html?product=' + product.id;
    const category = industrialCategories.find(([id]) => id === product.categories[0]);
    return `<figure class="gallery-item"><a class="product-image-link" href="${url}">
      <div class="gallery-image"><img src="${product.image}" alt="Illustrative ${product.name}" loading="lazy"></div></a>
      <figcaption><small>${category[1]} · Sample</small><strong><a href="${url}">${product.name}</a></strong>
      <small>${product.description}</small><a class="under-link" href="${url}">View details</a>
      <button type="button" class="product-quote" data-add="${product.id}">Add to cart</button></figcaption></figure>`;
  }).join('');
}
