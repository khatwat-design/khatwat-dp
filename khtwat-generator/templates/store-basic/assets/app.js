const cartToggle = document.getElementById("cart-toggle");
const cartClose = document.getElementById("cart-close");
const cartPanel = document.getElementById("cart");
const cartItems = document.getElementById("cart-items");
const cartTotal = document.getElementById("cart-total");
const cartCount = document.getElementById("cart-count");
const productsGrid = document.getElementById("products");
const checkoutForm = document.getElementById("checkout-form");
const checkoutStatus = document.getElementById("checkout-status");

const CART_KEY = "khtwat_cart_v1";
let storeConfig = null;
let products = [];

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

function formatCurrency(value) {
  return Number(value || 0).toLocaleString("en-US");
}

function updateCartUI() {
  const cart = loadCart();
  cartItems.innerHTML = "";
  let total = 0;
  cart.forEach((item) => {
    total += item.price * item.qty;
    const row = document.createElement("div");
    row.className = "cart-item";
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
  productsGrid.innerHTML = "";
  if (!products.length) {
    productsGrid.innerHTML = `<div class="muted">Ù„Ø§ ØªÙˆØ¬Ø¯ Ù…Ù†ØªØ¬Ø§Øª Ø­Ø§Ù„ÙŠØ§Ù‹.</div>`;
    return;
  }
  products.forEach((product) => {
    if (!product.available) return;
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <img src="${product.imageUrl || "https://via.placeholder.com/400x260"}" alt="${product.name}" />
      <strong>${product.name}</strong>
      <div>${formatCurrency(product.price)} Ø¯ÙŠÙ†Ø§Ø±</div>
      <button class="primary" data-id="${product.id}">Ø£Ø¶Ù Ù„Ù„Ø³Ù„Ø©</button>
    `;
    productsGrid.appendChild(card);
  });
}

async function loadStore() {
  let config = window.__STORE_CONFIG__;
  if (!config) {
    const configRes = await fetch("../store-config.json");
    if (configRes.ok) {
      config = await configRes.json();
    }
  }
  if (!config) throw new Error("config");
  storeConfig = config;
  document.body.classList.add("kht-theme");
  document.title = storeConfig.storeName || "Ù…ØªØ¬Ø±";
  document.getElementById("store-name").textContent = storeConfig.storeName || "Ù…ØªØ¬Ø±";
  const footerName = document.getElementById("footer-name");
  if (footerName) footerName.textContent = storeConfig.storeName || "Ù…ØªØ¬Ø±";
  const logo = document.getElementById("store-logo");
  if (storeConfig.logoUrl) {
    logo.src = storeConfig.logoUrl;
  } else {
    logo.style.display = "none";
  }
  if (storeConfig.themeColor) {
    document.documentElement.style.setProperty("--primary", storeConfig.themeColor);
    document.documentElement.style.setProperty("--kht-primary", storeConfig.themeColor);
  }

  const tagline = document.getElementById("store-tagline");
  if (tagline) {
    tagline.textContent = storeConfig.tagline || "ØªØ³ÙˆÙ‚ Ù…Ù†ØªØ¬Ø§Øª Ù…Ø®ØªØ§Ø±Ø© Ø¨Ø¹Ù†Ø§ÙŠØ©";
  }

  const heroTitle = document.getElementById("hero-title");
  if (heroTitle) heroTitle.textContent = storeConfig.heroTitle || "Ø§Ø®ØªÙŠØ§Ø±Ø§Øª Ø°ÙƒÙŠØ© Ù„Ø§Ø­ØªÙŠØ§Ø¬Ùƒ Ø§Ù„ÙŠÙˆÙ…ÙŠ";
  const heroSubtitle = document.getElementById("hero-subtitle");
  if (heroSubtitle) heroSubtitle.textContent = storeConfig.heroSubtitle || storeConfig.tagline || "Ù…Ù†ØªØ¬Ø§Øª Ù…ÙˆØ«ÙˆÙ‚Ø©ØŒ Ø£Ø³Ø¹Ø§Ø± ÙˆØ§Ø¶Ø­Ø©ØŒ ÙˆØªØ³Ù„ÙŠÙ… Ø³Ø±ÙŠØ¹ Ø¯Ø§Ø®Ù„ Ø§Ù„Ù…Ø¯ÙŠÙ†Ø©.";
  const description = document.getElementById("store-description");
  if (description && storeConfig.description) description.textContent = storeConfig.description;

  const dataRes = await fetch(`${storeConfig.apiBase}/api/store-data/${storeConfig.storeId}`);
  const data = await dataRes.json();
  products = data.products || [];
  renderProducts();
}

productsGrid.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-id]");
  if (!button) return;
  const product = products.find((item) => item.id === button.dataset.id);
  if (product) addToCart(product);
});

cartToggle.addEventListener("click", () => cartPanel.classList.add("open"));
cartClose.addEventListener("click", () => cartPanel.classList.remove("open"));

document.getElementById("hero-contact")?.addEventListener("click", () => {
  const cartSection = document.querySelector("#products-section");
  cartSection?.scrollIntoView({ behavior: "smooth" });
});

checkoutForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  checkoutStatus.textContent = "";
  const cart = loadCart();
  if (!cart.length) {
    checkoutStatus.textContent = "Ø§Ù„Ø³Ù„Ø© ÙØ§Ø±ØºØ©";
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
    if (!res.ok) throw new Error("ØªØ¹Ø°Ø± Ø¥Ø±Ø³Ø§Ù„ Ø§Ù„Ø·Ù„Ø¨");
    checkoutStatus.textContent = "ØªÙ… Ø¥Ø±Ø³Ø§Ù„ Ø§Ù„Ø·Ù„Ø¨ Ø¨Ù†Ø¬Ø§Ø­";
    saveCart([]);
    updateCartUI();
    checkoutForm.reset();
  } catch {
    checkoutStatus.textContent = "Ø­Ø¯Ø« Ø®Ø·Ø£ Ø­Ø§ÙˆÙ„ Ù…Ø±Ø© Ø£Ø®Ø±Ù‰";
  }
});

updateCartUI();
loadStore().catch(() => {
  productsGrid.innerHTML = `<div class="muted">ØªØ¹Ø°Ø± ØªØ­Ù…ÙŠÙ„ Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„Ù…ØªØ¬Ø±.</div>`;
});


