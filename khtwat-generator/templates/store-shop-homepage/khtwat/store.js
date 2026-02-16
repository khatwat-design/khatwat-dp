const CART_KEY = "khtwat_cart_v2";
let storeConfig = null;
let products = [];

function formatCurrency(value) {
  return Number(value || 0).toLocaleString("en-US");
}

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

function updateCartUI() {
  const cart = loadCart();
  const cartItems = document.getElementById("kht-cart-items");
  const cartTotal = document.getElementById("kht-cart-total");
  const cartCount = document.getElementById("kht-cart-count");
  if (!cartItems || !cartTotal || !cartCount) return;
  cartItems.innerHTML = "";
  let total = 0;
  cart.forEach((item) => {
    total += item.price * item.qty;
    const row = document.createElement("div");
    row.className = "kht-cart-item";
    row.innerHTML = `
      <div>${item.name} Ãƒâ€” ${item.qty}</div>
      <div>${formatCurrency(item.price * item.qty)} Ø¯ÙŠÙ†Ø§Ø±</div>
    `;
    cartItems.appendChild(row);
  });
  cartTotal.textContent = formatCurrency(total);
  cartCount.textContent = cart.reduce((sum, item) => sum + item.qty, 0);
}

function addToCart(product) {
  const cart = loadCart();
  const existing = cart.find((item) => item.id === product.id);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ id: product.id, name: product.name, price: product.price, qty: 1 });
  }
  saveCart(cart);
  updateCartUI();
}

function renderProducts() {
  const productsGrid = document.getElementById("kht-products");
  if (!productsGrid) return;
  productsGrid.innerHTML = "";
  if (!products.length) {
    productsGrid.innerHTML = `<div class="kht-muted">Ù„Ø§ ØªÙˆØ¬Ø¯ Ù…Ù†ØªØ¬Ø§Øª Ø­Ø§Ù„ÙŠØ§Ù‹.</div>`;
    return;
  }
  products.forEach((product) => {
    if (!product.available) return;
    const col = document.createElement("div");
    col.className = "col-md-4 mb-4";
    col.innerHTML = `
      <div class="card kht-product-card">
        <img src="${product.imageUrl || "https://via.placeholder.com/600x400"}" class="card-img-top" alt="${product.name}">
        <div class="card-body">
          <h5 class="card-title">${product.name}</h5>
          <p class="card-text">${formatCurrency(product.price)} Ø¯ÙŠÙ†Ø§Ø±</p>
          <button class="btn btn-primary kht-btn-primary" data-id="${product.id}">Ø£Ø¶Ù Ù„Ù„Ø³Ù„Ø©</button>
        </div>
      </div>
    `;
    productsGrid.appendChild(col);
  });
}

function applyBranding() {
  if (!storeConfig) return;
  document.body.classList.add("kht-theme");
  if (storeConfig.themeColor) {
    document.documentElement.style.setProperty("--kht-primary", storeConfig.themeColor);
  }
  if (storeConfig.storeName) {
    document.title = storeConfig.storeName;
    const nameEl = document.getElementById("kht-store-name");
    if (nameEl) nameEl.textContent = storeConfig.storeName;
    const footerName = document.getElementById("kht-footer-name");
    if (footerName) footerName.textContent = storeConfig.storeName;
  }
  const taglineEl = document.getElementById("kht-store-tagline");
  if (taglineEl) {
    taglineEl.textContent = storeConfig.tagline || storeConfig.heroSubtitle || "ØªØ³ÙˆÙ‚ Ù…Ù†ØªØ¬Ø§Øª Ù…Ø®ØªØ§Ø±Ø© Ø¨Ø¹Ù†Ø§ÙŠØ©";
  }
  const heroTitle = document.getElementById("kht-hero-title");
  if (heroTitle && storeConfig.heroTitle) heroTitle.textContent = storeConfig.heroTitle;
  const heroSubtitle = document.getElementById("kht-hero-subtitle");
  if (heroSubtitle && (storeConfig.heroSubtitle || storeConfig.tagline)) {
    heroSubtitle.textContent = storeConfig.heroSubtitle || storeConfig.tagline;
  }
  const description = document.getElementById("kht-store-description");
  if (description && storeConfig.description) description.textContent = storeConfig.description;
  const logoEl = document.getElementById("kht-store-logo");
  if (logoEl) {
    if (storeConfig.logoUrl) {
      logoEl.src = storeConfig.logoUrl;
    } else {
      logoEl.style.display = "none";
    }
  }
}

async function loadStore() {
  let configData = window.__STORE_CONFIG__;
  if (!configData) {
    let configRes = await fetch("../store-config.json");
    if (!configRes.ok) {
      configRes = await fetch("store-config.json");
    }
    if (configRes.ok) {
      configData = await configRes.json();
    }
  }
  if (!configData) throw new Error("config");
  storeConfig = configData;
  applyBranding();
  const dataRes = await fetch(`${storeConfig.apiBase}/api/store-data/${storeConfig.storeId}`);
  const data = await dataRes.json();
  products = data.products || [];
  renderProducts();
}

function bindEvents() {
  const productsGrid = document.getElementById("kht-products");
  const cartToggle = document.getElementById("kht-cart-toggle");
  const cartToggleSecondary = document.getElementById("kht-cart-toggle-secondary");
  const cartClose = document.getElementById("kht-cart-close");
  const cartPanel = document.getElementById("kht-cart");
  const checkoutForm = document.getElementById("kht-checkout-form");
  const checkoutStatus = document.getElementById("kht-checkout-status");
  const heroContact = document.getElementById("kht-hero-contact");

  productsGrid?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-id]");
    if (!button) return;
    const product = products.find((item) => item.id === button.dataset.id);
    if (product) addToCart(product);
  });

  cartToggle?.addEventListener("click", () => cartPanel?.classList.add("open"));
  cartToggleSecondary?.addEventListener("click", () => cartPanel?.classList.add("open"));
  cartClose?.addEventListener("click", () => cartPanel?.classList.remove("open"));

  heroContact?.addEventListener("click", () => {
    const target = document.getElementById("products-section");
    target?.scrollIntoView({ behavior: "smooth" });
  });

  checkoutForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (checkoutStatus) checkoutStatus.textContent = "";
    const cart = loadCart();
    if (!cart.length) {
      if (checkoutStatus) checkoutStatus.textContent = "Ø§Ù„Ø³Ù„Ø© ÙØ§Ø±ØºØ©";
      return;
    }
    const formData = new FormData(checkoutForm);
    const payload = {
      storeId: storeConfig.storeId,
      customer: Object.fromEntries(formData.entries()),
      items: cart,
    };
    try {
      const res = await fetch(`${storeConfig.apiBase}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("failed");
      if (checkoutStatus) checkoutStatus.textContent = "ØªÙ… Ø¥Ø±Ø³Ø§Ù„ Ø§Ù„Ø·Ù„Ø¨ Ø¨Ù†Ø¬Ø§Ø­";
      saveCart([]);
      updateCartUI();
      checkoutForm.reset();
    } catch {
      if (checkoutStatus) checkoutStatus.textContent = "Ø­Ø¯Ø« Ø®Ø·Ø£ Ø­Ø§ÙˆÙ„ Ù…Ø±Ø© Ø£Ø®Ø±Ù‰";
    }
  });
}

updateCartUI();
bindEvents();
loadStore().catch(() => {
  const productsGrid = document.getElementById("kht-products");
  if (productsGrid) {
    productsGrid.innerHTML = `<div class="kht-muted">ØªØ¹Ø°Ø± ØªØ­Ù…ÙŠÙ„ Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„Ù…ØªØ¬Ø±.</div>`;
  }
});


