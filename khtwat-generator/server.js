const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 8090;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "khtwat-admin";
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "";
const COMPANY_SHEETS_WEBHOOK = process.env.COMPANY_SHEETS_WEBHOOK || "";
const authTokens = new Set();

const DATA_FILE = path.join(__dirname, "data", "db.json");
const EXPORTS_DIR = path.join(__dirname, "exports");
const TEMPLATES_DIR = path.join(__dirname, "templates");
const PUBLIC_DIR = path.join(__dirname, "public");

app.use(cors());
app.use(express.json({ limit: "2mb" }));

function formatOrderMessage(store, order) {
  const items = (order.items || [])
    .map((item) => `- ${item.name} × ${item.qty} (${Number(item.price || 0).toLocaleString("en-US")} دينار)`)
    .join("\n");
  const total = (order.items || []).reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0), 0);
  const customer = order.customer || {};
  return [
    `طلب جديد من ${store.name}`,
    `رقم الطلب: ${order.id}`,
    `العميل: ${customer.name || "-"}`,
    `الهاتف: ${customer.phone || "-"}`,
    `العنوان: ${customer.address || "-"}`,
    customer.notes ? `ملاحظات: ${customer.notes}` : null,
    "الطلبات:",
    items || "-",
    `الإجمالي: ${total.toLocaleString("en-US")} دينار`,
  ]
    .filter(Boolean)
    .join("\n");
}

async function sendTelegramNotification(store, order, settings) {
  const botToken =
    store.telegramBotToken || settings?.telegramBotToken || TELEGRAM_BOT_TOKEN;
  if (!botToken || !store.telegramChatId) return;
  const payload = {
    chat_id: store.telegramChatId,
    text: formatOrderMessage(store, order),
  };
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

async function sendSheetsWebhook(store, order, settings) {
  const companyWebhook = settings?.companySheetsWebhook || COMPANY_SHEETS_WEBHOOK;
  if (!store.sheetsWebhook && !companyWebhook) return;
  const total = (order.items || []).reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0), 0);
  const payload = {
    type: "order",
    store: {
      id: store.id,
      name: store.name,
    },
    order,
    total,
  };
  const targets = [companyWebhook, store.sheetsWebhook].filter(Boolean);
  await Promise.allSettled(
    targets.map((url) =>
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    )
  );
}

async function notifyOrder(store, order, settings) {
  await Promise.allSettled([
    sendTelegramNotification(store, order, settings),
    sendSheetsWebhook(store, order, settings),
  ]);
}

function parseCookies(req) {
  const header = String(req.headers.cookie || "");
  return header.split(";").reduce((acc, part) => {
    const [key, ...rest] = part.trim().split("=");
    if (!key) return acc;
    acc[key] = decodeURIComponent(rest.join("="));
    return acc;
  }, {});
}

function requireAuth(req, res, next) {
  const auth = String(req.headers.authorization || "");
  const tokenFromHeader = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const cookies = parseCookies(req);
  const token = tokenFromHeader || cookies.admin_token || "";
  if (!token || !authTokens.has(token)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  return next();
}

app.use("/admin", (req, res, next) => {
  if (req.path.endsWith("login.html") || req.path.startsWith("/assets/")) {
    return next();
  }
  const cookies = parseCookies(req);
  const token = cookies.admin_token || "";
  if (!token || !authTokens.has(token)) {
    return res.redirect("/admin/login.html");
  }
  return next();
});

app.use("/admin", express.static(path.join(PUBLIC_DIR, "admin")));
app.use(express.static(PUBLIC_DIR));
app.use("/templates", express.static(TEMPLATES_DIR));

function ensureDataFile() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(
      DATA_FILE,
      JSON.stringify(
        {
          stores: [],
          products: [],
          orders: [],
          settings: { telegramBotToken: "", companySheetsWebhook: "" },
        },
        null,
        2
      )
    );
  }
}

function loadDb() {
  ensureDataFile();
  const raw = fs.readFileSync(DATA_FILE, "utf8");
  try {
    const db = JSON.parse(raw);
    return {
      stores: [],
      products: [],
      orders: [],
      settings: { telegramBotToken: "", companySheetsWebhook: "" },
      ...db,
      settings: {
        telegramBotToken: "",
        companySheetsWebhook: "",
        ...(db.settings || {}),
      },
    };
  } catch {
    return {
      stores: [],
      products: [],
      orders: [],
      settings: { telegramBotToken: "", companySheetsWebhook: "" },
    };
  }
}

function saveDb(db) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}

function newId(prefix) {
  const suffix = crypto.randomUUID().slice(0, 8);
  return `${prefix}_${suffix}`;
}

function toSlug(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function findStore(db, storeId) {
  return db.stores.find((store) => store.id === storeId);
}

function exportStoreFiles(store, apiBase, templateOverride) {
  const templateName = String(templateOverride || store.template || "store-basic");
  const templateDir = path.join(TEMPLATES_DIR, templateName);
  if (!fs.existsSync(templateDir)) {
    throw new Error("Template not found");
  }

  const exportSlug = store.slug || toSlug(store.name) || store.id;
  const exportDir = path.join(EXPORTS_DIR, exportSlug);
  fs.rmSync(exportDir, { recursive: true, force: true });
  fs.mkdirSync(exportDir, { recursive: true });
  fs.cpSync(templateDir, exportDir, { recursive: true });

  const config = {
    storeId: store.id,
    storeName: store.name,
    themeColor: store.themeColor,
    logoUrl: store.logoUrl,
    apiBase,
    storeType: store.storeType || "store",
    template: store.template || "store-basic",
    tagline: store.tagline || "",
    heroTitle: store.heroTitle || "",
    heroSubtitle: store.heroSubtitle || "",
    description: store.description || "",
    customHtml: store.customHtml || "",
    telegramChatId: store.telegramChatId || "",
    telegramBotToken: store.telegramBotToken || "",
    sheetsWebhook: store.sheetsWebhook || "",
  };

  fs.writeFileSync(path.join(exportDir, "store-config.json"), JSON.stringify(config, null, 2));
  const khtwatDir = path.join(exportDir, "khtwat");
  if (fs.existsSync(khtwatDir)) {
    fs.writeFileSync(path.join(khtwatDir, "store-config.json"), JSON.stringify(config, null, 2));
  }

  const indexPath = path.join(exportDir, "index.html");
  if (fs.existsSync(indexPath)) {
    const configJson = JSON.stringify(config).replace(/</g, "\\u003c");
    const inlineConfig = `<script>window.__STORE_CONFIG__=${configJson};</script>`;
    let html = fs.readFileSync(indexPath, "utf8");
    if (!html.includes("window.__STORE_CONFIG__")) {
      const targets = [
        '<script src="khtwat/store.js"></script>',
        '<script src="khtwat/landing.js"></script>',
        '<script src="assets/app.js"></script>',
      ];
      let injected = false;
      for (const tag of targets) {
        if (html.includes(tag)) {
          html = html.replace(tag, `${inlineConfig}\n  ${tag}`);
          injected = true;
          break;
        }
      }
      if (!injected && html.includes("</body>")) {
        html = html.replace("</body>", `${inlineConfig}\n</body>`);
      }
      fs.writeFileSync(indexPath, html);
    }
  }

  return { exportDir, config };
}

function autoExportStore(store, req) {
  try {
    const apiBase = `${req.protocol}://${req.get("host")}`;
    exportStoreFiles(store, apiBase);
  } catch (err) {
    console.warn("Auto export failed:", err.message || err);
  }
}

function sanitizeStoreInput(payload) {
  const name = String(payload.name || "").trim();
  if (!name) throw new Error("Store name is required");
  return {
    name,
    slug: toSlug(payload.slug || name),
    themeColor: String(payload.themeColor || "#4f46e5"),
    logoUrl: String(payload.logoUrl || ""),
    domain: String(payload.domain || ""),
    telegramChatId: String(payload.telegramChatId || ""),
    telegramBotToken: String(payload.telegramBotToken || ""),
    sheetsWebhook: String(payload.sheetsWebhook || ""),
    storeType: String(payload.storeType || "store"),
    template: String(payload.template || "store-basic"),
    tagline: String(payload.tagline || ""),
    heroTitle: String(payload.heroTitle || ""),
    heroSubtitle: String(payload.heroSubtitle || ""),
    description: String(payload.description || ""),
    customHtml: String(payload.customHtml || ""),
  };
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.post("/api/login", (req, res) => {
  const password = String(req.body?.password || "");
  if (!password || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  const token = crypto.randomUUID();
  authTokens.add(token);
  res.setHeader(
    "Set-Cookie",
    `admin_token=${token}; HttpOnly; Path=/; SameSite=Lax`
  );
  res.json({ token });
});

app.post("/api/logout", (req, res) => {
  const auth = String(req.headers.authorization || "");
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (token) authTokens.delete(token);
  res.setHeader("Set-Cookie", "admin_token=; HttpOnly; Path=/; Max-Age=0");
  res.json({ ok: true });
});

app.get("/api/stores", requireAuth, (req, res) => {
  const db = loadDb();
  res.json(db.stores);
});

app.post("/api/stores", requireAuth, (req, res) => {
  const db = loadDb();
  try {
    const data = sanitizeStoreInput(req.body || {});
    const store = {
      id: newId("store"),
      ...data,
      createdAt: new Date().toISOString(),
    };
    db.stores.push(store);
    saveDb(db);
    res.status(201).json(store);
  } catch (err) {
    res.status(400).json({ error: err.message || "Invalid payload" });
  }
});

app.put("/api/stores/:id", requireAuth, (req, res) => {
  const db = loadDb();
  const store = findStore(db, req.params.id);
  if (!store) return res.status(404).json({ error: "Store not found" });
  try {
    const data = sanitizeStoreInput({ ...store, ...req.body });
    Object.assign(store, data);
    saveDb(db);
    autoExportStore(store, req);
    res.json(store);
  } catch (err) {
    res.status(400).json({ error: err.message || "Invalid payload" });
  }
});

app.delete("/api/stores/:id", requireAuth, (req, res) => {
  const db = loadDb();
  const store = findStore(db, req.params.id);
  if (!store) return res.status(404).json({ error: "Store not found" });
  db.stores = db.stores.filter((item) => item.id !== store.id);
  db.products = db.products.filter((item) => item.storeId !== store.id);
  db.orders = db.orders.filter((item) => item.storeId !== store.id);
  saveDb(db);
  res.json({ ok: true });
});

app.get("/api/stores/:id/products", requireAuth, (req, res) => {
  const db = loadDb();
  const store = findStore(db, req.params.id);
  if (!store) return res.status(404).json({ error: "Store not found" });
  res.json(db.products.filter((item) => item.storeId === store.id));
});

app.get("/api/orders", requireAuth, (req, res) => {
  const db = loadDb();
  const storeId = String(req.query.storeId || "");
  const orders = storeId
    ? db.orders.filter((order) => order.storeId === storeId)
    : db.orders;
  res.json(orders);
});

app.get("/api/settings", requireAuth, (req, res) => {
  const db = loadDb();
  res.json(db.settings || {});
});

app.put("/api/settings", requireAuth, (req, res) => {
  const db = loadDb();
  db.settings = {
    telegramBotToken: String(req.body?.telegramBotToken || "").trim(),
    companySheetsWebhook: String(req.body?.companySheetsWebhook || "").trim(),
  };
  saveDb(db);
  res.json(db.settings);
});

app.get("/api/orders/:id", requireAuth, (req, res) => {
  const db = loadDb();
  const order = db.orders.find((item) => item.id === req.params.id);
  if (!order) return res.status(404).json({ error: "Order not found" });
  res.json(order);
});

app.post("/api/stores/:id/products", requireAuth, (req, res) => {
  const db = loadDb();
  const store = findStore(db, req.params.id);
  if (!store) return res.status(404).json({ error: "Store not found" });
  const name = String(req.body?.name || "").trim();
  if (!name) return res.status(400).json({ error: "Product name is required" });
  const product = {
    id: newId("prod"),
    storeId: store.id,
    name,
    price: Number(req.body?.price || 0),
    imageUrl: String(req.body?.imageUrl || ""),
    available: req.body?.available !== false,
    createdAt: new Date().toISOString(),
  };
  db.products.push(product);
  saveDb(db);
  autoExportStore(store, req);
  res.status(201).json(product);
});

app.put("/api/products/:id", requireAuth, (req, res) => {
  const db = loadDb();
  const product = db.products.find((item) => item.id === req.params.id);
  if (!product) return res.status(404).json({ error: "Product not found" });
  if (req.body?.name !== undefined) product.name = String(req.body.name).trim();
  if (req.body?.price !== undefined) product.price = Number(req.body.price || 0);
  if (req.body?.imageUrl !== undefined) product.imageUrl = String(req.body.imageUrl || "");
  if (req.body?.available !== undefined) product.available = Boolean(req.body.available);
  saveDb(db);
  const store = findStore(db, product.storeId);
  if (store) autoExportStore(store, req);
  res.json(product);
});

app.delete("/api/products/:id", requireAuth, (req, res) => {
  const db = loadDb();
  const product = db.products.find((item) => item.id === req.params.id);
  if (!product) return res.status(404).json({ error: "Product not found" });
  db.products = db.products.filter((item) => item.id !== product.id);
  saveDb(db);
  const store = findStore(db, product.storeId);
  if (store) autoExportStore(store, req);
  res.json({ ok: true });
});

app.get("/api/store-data/:storeId", (req, res) => {
  const db = loadDb();
  const store = findStore(db, req.params.storeId);
  if (!store) return res.status(404).json({ error: "Store not found" });
  const products = db.products.filter((item) => item.storeId === store.id);
  res.json({ store, products });
});

app.post("/api/orders", (req, res) => {
  const db = loadDb();
  const store = findStore(db, req.body?.storeId);
  if (!store) return res.status(404).json({ error: "Store not found" });
  const order = {
    id: newId("order"),
    storeId: store.id,
    customer: req.body?.customer || {},
    items: Array.isArray(req.body?.items) ? req.body.items : [],
    status: "new",
    createdAt: new Date().toISOString(),
  };
  db.orders.push(order);
  saveDb(db);
  notifyOrder(store, order, db.settings).catch(() => {});
  res.status(201).json({ ok: true, orderId: order.id });
});

app.post("/api/stores/:id/test-notify", requireAuth, async (req, res) => {
  const db = loadDb();
  const store = findStore(db, req.params.id);
  if (!store) return res.status(404).json({ error: "Store not found" });
  const order = {
    id: newId("order"),
    storeId: store.id,
    customer: {
      name: "طلب تجريبي",
      phone: "0000000000",
      address: "اختبار التنبيهات",
      notes: "هذا طلب تجريبي لاختبار الربط",
    },
    items: [
      { id: "test-1", name: "منتج تجريبي", price: 1000, qty: 1 },
      { id: "test-2", name: "منتج تجريبي 2", price: 2000, qty: 1 },
    ],
    status: "test",
    createdAt: new Date().toISOString(),
  };
  await notifyOrder(store, order, db.settings);
  const hasTelegram = Boolean(store.telegramChatId && (store.telegramBotToken || db.settings?.telegramBotToken || TELEGRAM_BOT_TOKEN));
  const hasSheets = Boolean(store.sheetsWebhook || db.settings?.companySheetsWebhook || COMPANY_SHEETS_WEBHOOK);
  res.json({
    ok: true,
    telegram: hasTelegram,
    sheets: hasSheets,
  });
});

app.post("/api/stores/:id/export", requireAuth, (req, res) => {
  const db = loadDb();
  const store = findStore(db, req.params.id);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const apiBase = String(req.body?.apiBase || "").trim() || `${req.protocol}://${req.get("host")}`;
  try {
    const result = exportStoreFiles(store, apiBase, req.body?.template);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err.message || "Export failed" });
  }
});

app.listen(PORT, () => {
  console.log(`Generator running on http://localhost:${PORT}`);
});
