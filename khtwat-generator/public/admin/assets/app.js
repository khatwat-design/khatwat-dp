const storeForm = document.getElementById("store-form");
const storeStatus = document.getElementById("store-status");
const storesList = document.getElementById("stores-list");
const productForm = document.getElementById("product-form");
const productsList = document.getElementById("products-list");
const ordersList = document.getElementById("orders-list");
const ordersFilter = document.getElementById("orders-store-filter");
const refreshOrdersBtn = document.getElementById("refresh-orders");
const storesSearchInput = document.getElementById("stores-search");
const storesSortSelect = document.getElementById("stores-sort");
const openStoreModalBtn = document.getElementById("open-store-modal");
const storeModal = document.getElementById("store-modal");
const closeStoreModalBtn = document.getElementById("close-store-modal");
const productsModal = document.getElementById("products-modal");
const closeProductsModalBtn = document.getElementById("close-products-modal");
const productsModalTitle = document.getElementById("products-modal-title");
const productsModalSubtitle = document.getElementById("products-modal-subtitle");
const navLinks = Array.from(document.querySelectorAll(".nav-link"));
const sections = Array.from(document.querySelectorAll("[data-section]"));
const dashboardRecentOrders = document.getElementById("dashboard-recent-orders");
const dashboardStoresSummary = document.getElementById("dashboard-stores-summary");
const dashboardOrdersChart = document.getElementById("dashboard-orders-chart");
const dashboardStoresChart = document.getElementById("dashboard-stores-chart");
const dashboardOrdersTotal = document.getElementById("dashboard-orders-total");
const dashboardLatestStore = document.getElementById("dashboard-latest-store");
const tempProductName = document.getElementById("temp-product-name");
const tempProductPrice = document.getElementById("temp-product-price");
const tempProductImage = document.getElementById("temp-product-image");
const tempProductAvailable = document.getElementById("temp-product-available");
const addTempProductBtn = document.getElementById("add-temp-product");
const tempProductsList = document.getElementById("temp-products-list");
const existingProductsList = document.getElementById("existing-products-list");
const templateGrid = document.getElementById("template-grid");
const templateCards = Array.from(document.querySelectorAll("[data-template-type]"));
const templatePreviewModal = document.getElementById("template-preview-modal");
const templatePreviewFrame = document.getElementById("template-preview-frame");
const closeTemplatePreview = document.getElementById("close-template-preview");
const prevStepBtn = document.getElementById("prev-step");
const nextStepBtn = document.getElementById("next-step");
const finishStepBtn = document.getElementById("finish-step");
const steps = Array.from(document.querySelectorAll(".step"));
const panels = Array.from(document.querySelectorAll(".wizard-panel"));
const logoutBtn = document.getElementById("logout-btn");
const settingsForm = document.getElementById("settings-form");
const settingsStatus = document.getElementById("settings-status");

let currentStoreId = null;
let editingStoreId = null;
let stepIndex = 0;
let storesCache = [];
let ordersCache = [];
let productCounts = new Map();
let tempProducts = [];

const TOKEN_KEY = "khtwat_admin_token";

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

if (!getToken()) {
  window.location.href = "/admin/login.html";
}

function setStatus(msg, isError = false) {
  storeStatus.textContent = msg;
  storeStatus.style.color = isError ? "#b91c1c" : "#16a34a";
}

function readFileAsDataUrl(file) {
  if (!file) return Promise.resolve("");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("تعذر قراءة الملف"));
    reader.readAsDataURL(file);
  });
}

async function api(path, options) {
  const res = await fetch(path, {
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken() || ""}`,
    },
    ...options,
  });
  if (res.status === 401) {
    window.location.href = "/admin/login.html";
    return {};
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function loadSettings() {
  if (!settingsForm) return;
  try {
    const settings = await api("/api/settings");
    settingsForm.telegramBotToken.value = settings.telegramBotToken || "";
    settingsForm.companySheetsWebhook.value = settings.companySheetsWebhook || "";
  } catch (err) {
    if (settingsStatus) settingsStatus.textContent = "تعذر تحميل الإعدادات.";
  }
}

function openModal(edit = false) {
  storeModal.classList.remove("hidden");
  storeModal.style.display = "flex";
  document.body.style.overflow = "hidden";
  document.getElementById("store-modal-title").textContent = edit ? "تعديل عميل" : "إضافة عميل";
  renderTempProducts();
  filterTemplates();
}

function closeModal() {
  storeModal.classList.add("hidden");
  storeModal.style.display = "none";
  document.body.style.overflow = "";
  storeForm.reset();
  editingStoreId = null;
  tempProducts = [];
  if (tempProductsList) tempProductsList.innerHTML = "";
  if (existingProductsList) existingProductsList.innerHTML = "";
  setStatus("");
  goToStep(0);
}

function canShowStep(idx) {
  const storeType = storeForm?.storeType?.value || "store";
  const panel = panels[idx];
  if (!panel) return false;
  const skip = panel.dataset.skip;
  if (skip === "landing" && storeType === "landing") return false;
  return true;
}

function filterTemplates() {
  if (!templateCards.length) return;
  const storeType = storeForm?.storeType?.value || "store";
  templateCards.forEach((card) => {
    const type = card.dataset.templateType;
    card.style.display = type === storeType ? "" : "none";
  });
  const selected = storeForm?.template?.value;
  const visibleInputs = templateCards
    .filter((card) => card.dataset.templateType === storeType)
    .map((card) => card.querySelector("input"))
    .filter(Boolean);
  if (visibleInputs.length && !visibleInputs.some((input) => input.value === selected)) {
    visibleInputs[0].checked = true;
  }
}

function openTemplatePreview(url) {
  if (!templatePreviewModal || !templatePreviewFrame) return;
  templatePreviewFrame.src = url;
  templatePreviewModal.classList.remove("hidden");
  templatePreviewModal.style.display = "flex";
  document.body.style.overflow = "hidden";
}

function closeTemplatePreviewModal() {
  if (!templatePreviewModal || !templatePreviewFrame) return;
  templatePreviewModal.classList.add("hidden");
  templatePreviewModal.style.display = "none";
  templatePreviewFrame.src = "about:blank";
  document.body.style.overflow = "";
}

function goToStep(index) {
  let nextIndex = Math.min(Math.max(index, 0), panels.length - 1);
  if (!canShowStep(nextIndex)) {
    // find the nearest available step
    let forward = nextIndex + 1;
    while (forward < panels.length && !canShowStep(forward)) forward += 1;
    nextIndex = forward < panels.length ? forward : nextIndex;
  }
  stepIndex = nextIndex;
  steps.forEach((step, i) => step.classList.toggle("active", i === stepIndex));
  panels.forEach((panel, i) => panel.classList.toggle("hidden", i !== stepIndex));
  prevStepBtn.disabled = stepIndex === 0;
  nextStepBtn.classList.toggle("hidden", stepIndex === panels.length - 1);
  finishStepBtn.classList.toggle("hidden", stepIndex !== panels.length - 1);
}

function moveStep(direction) {
  let nextIndex = stepIndex + direction;
  while (nextIndex >= 0 && nextIndex < panels.length && !canShowStep(nextIndex)) {
    nextIndex += direction;
  }
  goToStep(nextIndex);
}

async function loadStores() {
  const stores = await api("/api/stores");
  storesCache = stores;
  renderStores(stores);
  renderStoreFilters(stores);
  updateStats(stores);
  await refreshProductTotals(stores);
  renderStoreSummary();
}

function updateStats(stores) {
  document.getElementById("stat-stores").textContent = stores.length;
}

function renderStores(stores) {
  storesList.innerHTML = "";
  if (!stores.length) {
    storesList.innerHTML = `<div class="muted">لا توجد متاجر بعد.</div>`;
    return;
  }
  const filtered = applyStoreFilters(stores);
  if (!filtered.length) {
    storesList.innerHTML = `<div class="muted">لا توجد نتائج مطابقة.</div>`;
    return;
  }
  const maxOrders = Math.max(1, ...stores.map((store) => getStoreStats(store.id).orders));
  filtered.forEach((store) => {
    const stats = getStoreStats(store.id);
    const progress = Math.round((stats.orders / maxOrders) * 100);
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div class="store-card">
        <div class="store-header">
          <div>
            <strong>${store.name}</strong>
            <div class="muted">${store.slug} • ${store.domain || "بدون دومين"}</div>
          </div>
          <div class="store-meta">
            <span class="badge">طلبات: ${stats.orders}</span>
            <span class="badge">منتجات: ${stats.products}</span>
            <span class="badge badge-soft">${store.storeType === "landing" ? "صفحة هبوط" : "متجر"}</span>
            <span class="badge badge-soft">${store.template || "-"}</span>
          </div>
        </div>
        <div class="store-stats">
          <span>تاريخ الإنشاء: ${new Date(store.createdAt).toLocaleDateString("ar-IQ")}</span>
          <div class="progress" title="نسبة الطلبات">
            <span style="width:${progress}%"></span>
          </div>
        </div>
        <div class="actions">
          <button class="secondary" data-action="products" data-id="${store.id}">صفحة المنتجات</button>
          <button class="secondary" data-action="view-orders" data-id="${store.id}">عرض الطلبات</button>
          <button class="secondary" data-action="edit" data-id="${store.id}">تعديل</button>
          <button class="secondary" data-action="export" data-id="${store.id}">تصدير الملفات</button>
          <button class="secondary" data-action="test-notify" data-id="${store.id}">اختبار التنبيهات</button>
          <button class="secondary" data-action="delete" data-id="${store.id}">حذف</button>
        </div>
      </div>
    `;
    storesList.appendChild(item);
  });
}

function applyStoreFilters(stores) {
  const query = (storesSearchInput?.value || "").trim();
  let result = stores;
  if (query) {
    result = result.filter((store) => {
      const hay = `${store.name} ${store.domain || ""} ${store.slug}`.toLowerCase();
      return hay.includes(query.toLowerCase());
    });
  }
  const sort = storesSortSelect?.value || "newest";
  if (sort === "orders") {
    result = result
      .slice()
      .sort((a, b) => getStoreStats(b.id).orders - getStoreStats(a.id).orders);
  } else if (sort === "products") {
    result = result
      .slice()
      .sort((a, b) => getStoreStats(b.id).products - getStoreStats(a.id).products);
  } else {
    result = result
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  return result;
}

function getStoreStats(storeId) {
  const products = productCounts.get(storeId) || 0;
  const orders = ordersCache.filter((order) => order.storeId === storeId).length;
  return { products, orders };
}

function renderStoreFilters(stores) {
  if (!ordersFilter) return;
  const current = ordersFilter.value;
  ordersFilter.innerHTML = `<option value="">كل المتاجر</option>`;
  stores.forEach((store) => {
    const option = document.createElement("option");
    option.value = store.id;
    option.textContent = store.name;
    ordersFilter.appendChild(option);
  });
  if (current) ordersFilter.value = current;
}

async function loadProducts(storeId) {
  if (!storeId) return;
  const products = await api(`/api/stores/${storeId}/products`);
  renderProducts(products);
}

function renderProducts(products) {
  productsList.innerHTML = "";
  if (!products.length) {
    productsList.innerHTML = `<div class="muted">لا توجد منتجات.</div>`;
    return;
  }
  products.forEach((product) => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div>
        <strong>${product.name}</strong>
        <div class="muted">${product.price.toLocaleString("en-US")} دينار</div>
      </div>
      <div class="actions">
        <button class="secondary" data-action="edit-product" data-id="${product.id}" data-name="${product.name}" data-price="${product.price}" data-image="${product.imageUrl || ""}" data-available="${product.available}">
          تعديل
        </button>
        <button class="secondary" data-action="toggle" data-id="${product.id}">
          ${product.available ? "إيقاف" : "تفعيل"}
        </button>
        <button class="secondary" data-action="delete-product" data-id="${product.id}">حذف</button>
      </div>
    `;
    productsList.appendChild(item);
  });
}

async function loadOrders(storeId) {
  const query = storeId ? `?storeId=${storeId}` : "";
  const orders = await api(`/api/orders${query}`);
  ordersCache = orders;
  renderOrders(orders);
  document.getElementById("stat-orders").textContent = orders.length;
  renderRecentOrders();
  renderCharts();
  renderOrdersTotal();
}

function renderOrders(orders) {
  ordersList.innerHTML = "";
  if (!orders.length) {
    ordersList.innerHTML = `<div class="muted">لا توجد طلبات بعد.</div>`;
    return;
  }
  orders
    .slice()
    .reverse()
    .forEach((order) => {
      const item = document.createElement("div");
      item.className = "list-item";
      const total = order.items.reduce((sum, row) => sum + row.price * row.qty, 0);
      item.innerHTML = `
        <div>
          <strong>${order.customer?.name || "بدون اسم"}</strong>
          <div class="muted">${order.customer?.phone || "بدون هاتف"} • ${order.customer?.address || "بدون عنوان"}</div>
          <div class="muted">عدد المنتجات: ${order.items.length} • الإجمالي: ${total.toLocaleString("en-US")} دينار</div>
        </div>
        <div class="muted">${new Date(order.createdAt).toLocaleString("ar-IQ")}</div>
      `;
      ordersList.appendChild(item);
    });
}

storeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(storeForm);
  const payload = Object.fromEntries(formData.entries());
  delete payload.logoFile;
  const logoFile = formData.get("logoFile");
  if (logoFile && logoFile.size) {
    try {
      payload.logoUrl = await readFileAsDataUrl(logoFile);
    } catch (err) {
      setStatus(err.message, true);
      return;
    }
  } else if (editingStoreId && storeForm.dataset.logoUrl) {
    payload.logoUrl = storeForm.dataset.logoUrl;
  }
  if (!storeForm.domain) delete payload.domain;
  try {
    if (editingStoreId) {
      await api(`/api/stores/${editingStoreId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      if (payload.storeType === "store" && tempProducts.length) {
        for (const product of tempProducts) {
          await api(`/api/stores/${editingStoreId}/products`, {
            method: "POST",
            body: JSON.stringify(product),
          });
        }
      }
      setStatus("تم تحديث بيانات المتجر.");
    } else {
      const created = await api("/api/stores", { method: "POST", body: JSON.stringify(payload) });
      if (payload.storeType === "store" && tempProducts.length) {
        for (const product of tempProducts) {
          await api(`/api/stores/${created.id}/products`, {
            method: "POST",
            body: JSON.stringify(product),
          });
        }
      }
      setStatus("تم إنشاء المتجر بنجاح.");
    }
    await loadStores();
    closeModal();
  } catch (err) {
    setStatus(err.message, true);
  }
});

settingsForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (settingsStatus) settingsStatus.textContent = "";
  const formData = new FormData(settingsForm);
  const payload = Object.fromEntries(formData.entries());
  try {
    await api("/api/settings", { method: "PUT", body: JSON.stringify(payload) });
    if (settingsStatus) settingsStatus.textContent = "تم حفظ الإعدادات.";
  } catch (err) {
    if (settingsStatus) settingsStatus.textContent = err.message || "تعذر حفظ الإعدادات.";
  }
});

storesList.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const action = button.dataset.action;
  const storeId = button.dataset.id;
  if (!storeId) return;

  if (action === "select" || action === "products") {
    currentStoreId = storeId;
    const store = storesCache.find((item) => item.id === storeId);
    openProductsModal(store);
    loadProducts(storeId);
    return;
  }

  if (action === "view-orders") {
    ordersFilter.value = storeId;
    loadOrders(storeId);
    setActiveSection("orders");
    return;
  }

  if (action === "edit") {
    const target = storesCache.find((item) => item.id === storeId);
    if (!target) return;
    editingStoreId = target.id;
    storeForm.name.value = target.name || "";
    storeForm.slug.value = target.slug || "";
    if (storeForm.domain) storeForm.domain.value = target.domain || "";
    storeForm.themeColor.value = target.themeColor || "#ff6b00";
    storeForm.dataset.logoUrl = target.logoUrl || "";
    storeForm.telegramChatId.value = target.telegramChatId || "";
    storeForm.telegramBotToken.value = target.telegramBotToken || "";
    storeForm.sheetsWebhook.value = target.sheetsWebhook || "";
    storeForm.storeType.value = target.storeType || "store";
    storeForm.template.value = target.template || "store-basic";
    storeForm.tagline.value = target.tagline || "";
    storeForm.heroTitle.value = target.heroTitle || "";
    storeForm.heroSubtitle.value = target.heroSubtitle || "";
    storeForm.description.value = target.description || "";
    storeForm.customHtml.value = target.customHtml || "";
    filterTemplates();
    await loadExistingProducts(storeId);
    openModal(true);
    return;
  }

  if (action === "export") {
    const apiBase = prompt("ضع رابط الـ API (اتركه فارغًا لاستخدام نفس الدومين)", location.origin);
    try {
      const res = await api(`/api/stores/${storeId}/export`, {
        method: "POST",
        body: JSON.stringify({ apiBase }),
      });
      alert(`تم تصدير الملفات إلى: ${res.exportDir}`);
    } catch (err) {
      alert(err.message);
    }
    return;
  }

  if (action === "test-notify") {
    try {
      const res = await api(`/api/stores/${storeId}/test-notify`, { method: "POST" });
      const telegramStatus = res.telegram ? "جاهز" : "غير مفعّل";
      const sheetsStatus = res.sheets ? "جاهز" : "غير مفعّل";
      alert(`تم إرسال طلب تجريبي.\nتلجرام: ${telegramStatus}\nالشيت: ${sheetsStatus}`);
    } catch (err) {
      alert(err.message);
    }
    return;
  }

  if (action === "delete") {
    if (!confirm("هل أنت متأكد من حذف المتجر؟")) return;
    try {
      await api(`/api/stores/${storeId}`, { method: "DELETE" });
      await loadStores();
      if (currentStoreId === storeId) {
        currentStoreId = null;
        closeProductsModal();
      }
    } catch (err) {
      alert(err.message);
    }
  }
});

productForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentStoreId) return;
  const formData = new FormData(productForm);
  const payload = Object.fromEntries(formData.entries());
  delete payload.imageFile;
  delete payload.imageUrlExisting;
  const imageFile = formData.get("imageFile");
  const existingImage = formData.get("imageUrlExisting");
  if (imageFile && imageFile.size) {
    try {
      payload.imageUrl = await readFileAsDataUrl(imageFile);
    } catch (err) {
      alert(err.message);
      return;
    }
  } else if (existingImage) {
    payload.imageUrl = existingImage;
  }
  payload.available = formData.get("available") === "on";
  payload.price = Number(payload.price || 0);
  try {
    const editId = productForm.dataset.editId;
    if (editId) {
      await api(`/api/products/${editId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    } else {
      await api(`/api/stores/${currentStoreId}/products`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }
    productForm.reset();
    productForm.querySelector("input[name='available']").checked = true;
    productForm.querySelector("input[name='imageUrlExisting']").value = "";
    delete productForm.dataset.editId;
    const submitBtn = productForm.querySelector("button[type='submit']");
    if (submitBtn) submitBtn.textContent = "إضافة المنتج";
    loadProducts(currentStoreId);
    await loadStores();
  } catch (err) {
    alert(err.message);
  }
});

productsList.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const productId = button.dataset.id;
  if (!productId) return;
  const action = button.dataset.action;

  if (action === "edit-product") {
    productForm.dataset.editId = productId;
    productForm.name.value = button.dataset.name || "";
    productForm.price.value = button.dataset.price || 0;
    productForm.imageUrlExisting.value = button.dataset.image || "";
    productForm.available.checked = button.dataset.available !== "false";
    const submitBtn = productForm.querySelector("button[type='submit']");
    if (submitBtn) submitBtn.textContent = "تحديث المنتج";
    return;
  }

  if (action === "toggle") {
    try {
      await api(`/api/products/${productId}`, {
        method: "PUT",
        body: JSON.stringify({ available: button.textContent.includes("تفعيل") }),
      });
      loadProducts(currentStoreId);
    } catch (err) {
      alert(err.message);
    }
    return;
  }

  if (action === "delete-product") {
    if (!confirm("حذف هذا المنتج؟")) return;
    try {
      await api(`/api/products/${productId}`, { method: "DELETE" });
      loadProducts(currentStoreId);
      await loadStores();
    } catch (err) {
      alert(err.message);
    }
  }
});

if (refreshOrdersBtn) {
  refreshOrdersBtn.addEventListener("click", () => {
    loadOrders(ordersFilter.value).catch(() => {
      ordersList.innerHTML = `<div class="muted">تعذر تحميل الطلبات.</div>`;
    });
  });
}

if (ordersFilter) {
  ordersFilter.addEventListener("change", () => {
    loadOrders(ordersFilter.value).catch(() => {
      ordersList.innerHTML = `<div class="muted">تعذر تحميل الطلبات.</div>`;
    });
  });
}

function openProductsModal(store) {
  if (!store) return;
  productsModal.classList.remove("hidden");
  productsModal.style.display = "flex";
  document.body.style.overflow = "hidden";
  productsModalTitle.textContent = `منتجات ${store.name}`;
  productsModalSubtitle.textContent = store.domain || store.slug || store.id;
}

function closeProductsModal() {
  productsModal.classList.add("hidden");
  productsModal.style.display = "none";
  document.body.style.overflow = "";
  productForm.reset();
  productsList.innerHTML = "";
}

function setActiveSection(sectionId) {
  sections.forEach((section) => {
    section.classList.toggle("is-hidden", section.dataset.section !== sectionId);
  });
  navLinks.forEach((link) => {
    link.classList.toggle("active", link.dataset.target === sectionId);
  });
}

openStoreModalBtn.addEventListener("click", () => openModal(false));
closeStoreModalBtn.addEventListener("click", closeModal);
storeModal.addEventListener("click", (event) => {
  if (event.target === storeModal) closeModal();
});
closeProductsModalBtn.addEventListener("click", closeProductsModal);
productsModal.addEventListener("click", (event) => {
  if (event.target === productsModal) closeProductsModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModal();
    closeProductsModal();
    closeTemplatePreviewModal();
  }
});

prevStepBtn.addEventListener("click", () => moveStep(-1));
nextStepBtn.addEventListener("click", () => moveStep(1));
Array.from(storeForm?.storeType || []).forEach((radio) => {
  radio.addEventListener("change", () => {
    filterTemplates();
    goToStep(stepIndex);
  });
});

goToStep(0);
closeModal();
setActiveSection("dashboard");

async function refreshProductTotals(stores) {
  let total = 0;
  productCounts = new Map();
  for (const store of stores) {
    const products = await api(`/api/stores/${store.id}/products`);
    productCounts.set(store.id, products.length);
    total += products.length;
  }
  document.getElementById("stat-products").textContent = total;
}

function renderRecentOrders() {
  if (!dashboardRecentOrders) return;
  dashboardRecentOrders.innerHTML = "";
  if (!ordersCache.length) {
    dashboardRecentOrders.innerHTML = `<div class="muted">لا توجد طلبات بعد.</div>`;
    return;
  }
  ordersCache
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5)
    .forEach((order) => {
      const total = order.items.reduce((sum, row) => sum + row.price * row.qty, 0);
      const item = document.createElement("div");
      item.className = "list-item";
      item.innerHTML = `
        <div>
          <strong>${order.customer?.name || "بدون اسم"}</strong>
          <div class="muted">${total.toLocaleString("en-US")} دينار • ${order.items.length} منتج</div>
        </div>
        <div class="muted">${new Date(order.createdAt).toLocaleDateString("ar-IQ")}</div>
      `;
      dashboardRecentOrders.appendChild(item);
    });
}

function renderStoreSummary() {
  if (!dashboardStoresSummary) return;
  dashboardStoresSummary.innerHTML = "";
  if (!storesCache.length) {
    dashboardStoresSummary.innerHTML = `<div class="muted">لا توجد متاجر بعد.</div>`;
    return;
  }
  const ordersByStore = ordersCache.reduce((acc, order) => {
    acc[order.storeId] = (acc[order.storeId] || 0) + 1;
    return acc;
  }, {});
  storesCache.forEach((store) => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div>
        <strong>${store.name}</strong>
        <div class="muted">${store.domain || store.slug || store.id}</div>
      </div>
      <div class="muted">منتجات: ${productCounts.get(store.id) || 0} • طلبات: ${ordersByStore[store.id] || 0}</div>
    `;
    dashboardStoresSummary.appendChild(item);
  });
  renderLatestStore();
}

function renderOrdersTotal() {
  if (!dashboardOrdersTotal) return;
  const total = ordersCache.reduce((sum, order) => {
    const orderTotal = order.items.reduce((acc, row) => acc + row.price * row.qty, 0);
    return sum + orderTotal;
  }, 0);
  dashboardOrdersTotal.textContent = `${total.toLocaleString("en-US")} دينار`;
}

function renderLatestStore() {
  if (!dashboardLatestStore) return;
  dashboardLatestStore.innerHTML = "";
  if (!storesCache.length) {
    dashboardLatestStore.innerHTML = `<div class="muted">لا توجد متاجر بعد.</div>`;
    return;
  }
  const latest = storesCache
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
  const item = document.createElement("div");
  item.className = "list-item";
  item.innerHTML = `
    <div>
      <strong>${latest.name}</strong>
      <div class="muted">${latest.domain || latest.slug || latest.id}</div>
    </div>
    <div class="muted">${new Date(latest.createdAt).toLocaleDateString("ar-IQ")}</div>
  `;
  dashboardLatestStore.appendChild(item);
}

function renderCharts() {
  renderOrdersChart();
  renderStoresChart();
}

function renderOrdersChart() {
  if (!dashboardOrdersChart) return;
  dashboardOrdersChart.innerHTML = "";
  const last7 = Array.from({ length: 7 }).map((_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = date.toISOString().slice(0, 10);
    return { key, label: date.toLocaleDateString("ar-IQ", { month: "short", day: "numeric" }), count: 0 };
  });
  ordersCache.forEach((order) => {
    const key = new Date(order.createdAt).toISOString().slice(0, 10);
    const day = last7.find((item) => item.key === key);
    if (day) day.count += 1;
  });
  const max = Math.max(1, ...last7.map((item) => item.count));
  last7.forEach((day) => {
    const row = document.createElement("div");
    row.className = "chart-row";
    row.innerHTML = `
      <div class="chart-label">${day.label}</div>
      <div class="chart-bar"><span style="width:${(day.count / max) * 100}%"></span></div>
      <div class="chart-value">${day.count}</div>
    `;
    dashboardOrdersChart.appendChild(row);
  });
}

function renderStoresChart() {
  if (!dashboardStoresChart) return;
  dashboardStoresChart.innerHTML = "";
  const ordersByStore = ordersCache.reduce((acc, order) => {
    acc[order.storeId] = (acc[order.storeId] || 0) + 1;
    return acc;
  }, {});
  const topStores = storesCache
    .map((store) => ({ name: store.name, count: ordersByStore[store.id] || 0 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  if (!topStores.length) {
    dashboardStoresChart.innerHTML = `<div class="muted">لا توجد بيانات كافية.</div>`;
    return;
  }
  const max = Math.max(1, ...topStores.map((item) => item.count));
  topStores.forEach((store) => {
    const row = document.createElement("div");
    row.className = "chart-row";
    row.innerHTML = `
      <div class="chart-label">${store.name}</div>
      <div class="chart-bar"><span style="width:${(store.count / max) * 100}%"></span></div>
      <div class="chart-value">${store.count}</div>
    `;
    dashboardStoresChart.appendChild(row);
  });
}

loadStores().catch((err) => setStatus(err.message, true));
loadOrders().catch(() => {
  ordersList.innerHTML = `<div class="muted">تعذر تحميل الطلبات.</div>`;
});
loadSettings();

logoutBtn.addEventListener("click", async () => {
  try {
    await api("/api/logout", { method: "POST" });
  } catch {
    // ignore
  }
  localStorage.removeItem(TOKEN_KEY);
  window.location.href = "/admin/login.html";
});

navLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    const target = link.dataset.target;
    if (target) setActiveSection(target);
  });
});

templateGrid?.addEventListener("click", (event) => {
  const previewBtn = event.target.closest(".preview-template");
  if (previewBtn) {
    event.preventDefault();
    const url = previewBtn.dataset.previewUrl;
    if (url) openTemplatePreview(url);
    return;
  }
  const card = event.target.closest(".template-card");
  if (card && card.querySelector("input[type='radio']")) {
    card.querySelector("input[type='radio']").checked = true;
  }
});

closeTemplatePreview?.addEventListener("click", closeTemplatePreviewModal);
templatePreviewModal?.addEventListener("click", (event) => {
  if (event.target === templatePreviewModal) closeTemplatePreviewModal();
});

addTempProductBtn?.addEventListener("click", async () => {
  const name = tempProductName.value.trim();
  const price = Number(tempProductPrice.value || 0);
  if (!name) return;
  const file = tempProductImage?.files?.[0];
  let imageUrl = "";
  if (file) {
    try {
      imageUrl = await readFileAsDataUrl(file);
    } catch {
      imageUrl = "";
    }
  }
  tempProducts.push({
    name,
    price,
    imageUrl,
    available: tempProductAvailable.checked,
  });
  tempProductName.value = "";
  tempProductPrice.value = "";
  if (tempProductImage) tempProductImage.value = "";
  tempProductAvailable.checked = true;
  renderTempProducts();
});

function renderTempProducts() {
  if (!tempProductsList) return;
  tempProductsList.innerHTML = "";
  if (!tempProducts.length) {
    tempProductsList.innerHTML = `<div class="muted">لا توجد منتجات مضافة بعد.</div>`;
    return;
  }
  tempProducts.forEach((product, index) => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div>
        <strong>${product.name}</strong>
        <div class="muted">${product.price.toLocaleString("en-US")} دينار</div>
      </div>
      <div class="actions">
        <button type="button" class="secondary" data-temp-index="${index}">حذف</button>
      </div>
    `;
    tempProductsList.appendChild(item);
  });
}

tempProductsList?.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-temp-index]");
  if (!button) return;
  const index = Number(button.dataset.tempIndex);
  tempProducts = tempProducts.filter((_, i) => i !== index);
  renderTempProducts();
});

async function loadExistingProducts(storeId) {
  if (!existingProductsList) return;
  existingProductsList.innerHTML = `<div class="muted">جاري تحميل المنتجات الحالية...</div>`;
  try {
    const products = await api(`/api/stores/${storeId}/products`);
    existingProductsList.innerHTML = "";
    if (!products.length) {
      existingProductsList.innerHTML = `<div class="muted">لا توجد منتجات حالية.</div>`;
      return;
    }
    products.forEach((product) => {
      const item = document.createElement("div");
      item.className = "list-item";
      item.innerHTML = `
        <div>
          <strong>${product.name}</strong>
          <div class="muted">${product.price.toLocaleString("en-US")} دينار</div>
        </div>
        <div class="muted">${product.available ? "متوفر" : "غير متوفر"}</div>
      `;
      existingProductsList.appendChild(item);
    });
  } catch {
    existingProductsList.innerHTML = `<div class="muted">تعذر تحميل المنتجات الحالية.</div>`;
  }
}

storesSearchInput?.addEventListener("input", () => renderStores(storesCache));
storesSortSelect?.addEventListener("change", () => renderStores(storesCache));
