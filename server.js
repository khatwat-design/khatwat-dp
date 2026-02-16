const express = require("express");
const https = require("https");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;

const TELEGRAM_BOT_TOKEN = "7993485752:AAF-DghFPPeFKQlOsOVA16eISKKAqqQC1p8";
const TELEGRAM_GROUP_CHAT_ID = "-5073242961";
const TELEGRAM_POLLING_INTERVAL_MS = 2000;
const SHEETS_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbyj4gkziyHtFiuz2opy2WHsf-gATaTLyQHNvjq1CvF7j5PQFLLx_bzxRD9jl0zbhcwM/exec";

const SMTP_HOST = "smtp.hostinger.com";
const SMTP_PORT = 587;
const SMTP_USER = "dp@khtwat.com";
const SMTP_PASS = "2005mMM#$";
const SMTP_FROM = "dp@khtwat.com";
const PLAN_DELIVERY_URL = "https://docs.google.com/spreadsheets/d/17bk2Sg1flk4KnhJcoVkrI1CRr577mIR_nUeWIGai0CM/edit?usp=sharing";

const DATA_DIR = path.join(ROOT, "data");
const STORE_FILE = path.join(DATA_DIR, "store.json");
const UPLOADS_DIR = path.join(ROOT, "uploads");

ensureDir(DATA_DIR);
ensureDir(UPLOADS_DIR);

let store = loadStore();

function sendTelegramMessage(chatId, text, extra) {
  if (!TELEGRAM_BOT_TOKEN || !chatId) return;
  const normalizedExtra = extra ? { ...extra } : {};
  if (normalizedExtra.reply_markup && typeof normalizedExtra.reply_markup === "object") {
    normalizedExtra.reply_markup = JSON.stringify(normalizedExtra.reply_markup);
  }
  const payload = JSON.stringify({
    chat_id: chatId,
    text: text || "تم استلام طلب جديد.",
    ...normalizedExtra,
  });

  const req = https.request(
    {
      method: "POST",
      hostname: "api.telegram.org",
      path: `/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(payload),
      },
    },
    (res) => {
      res.on("data", () => {});
    }
  );

  req.on("error", () => {});
  req.write(payload);
  req.end();
}

function formatLeadMessage(data, orderId) {
  const createdAt = data.createdAt ? `⏱️ ${data.createdAt}` : "⏱️ غير متوفر";
  return [
    "🟠 طلب جديد - استمارة",
    "━━━━━━━━━━━━━━",
    `🆔 رقم الطلب: ${orderId || "—"}`,
    `👤 الاسم: ${data.fullName || "—"}`,
    `📧 البريد: ${data.email || "—"}`,
    `📱 الهاتف: ${data.phone || "—"}`,
    `📦 الخطة: ${data.planName || "—"}`,
    `🏷️ التخصص: ${data.primary || "—"} / ${data.secondary || "—"}`,
    `📝 الوصف: ${data.about || "—"}`,
    createdAt,
  ].join("\n");
}

function formatPaymentMessage(data, orderId) {
  const lead = data.lead || {};
  const submittedAt = lead.proofSubmittedAt ? `⏱️ ${lead.proofSubmittedAt}` : "⏱️ غير متوفر";
  const fileName = data.fileName || "—";
  const fileUrl = data.fileUrl || "غير متوفر";
  return [
    "🟢 إثبات دفع جديد",
    "━━━━━━━━━━━━━━",
    `🆔 رقم الطلب: ${orderId || "—"}`,
    `👤 الاسم: ${lead.fullName || "—"}`,
    `📧 البريد: ${lead.email || "—"}`,
    `📱 الهاتف: ${lead.phone || "—"}`,
    `📦 الخطة: ${lead.planName || "—"}`,
    `🏷️ التخصص: ${lead.primary || "—"} / ${lead.secondary || "—"}`,
    `📎 اسم الملف: ${fileName}`,
    `🔗 رابط الملف: ${fileUrl}`,
    submittedAt,
  ].join("\n");
}

function handleNotify(req, res) {
  let payload = {};
  try {
    if (typeof req.body === "string") {
      payload = JSON.parse(req.body || "{}");
    } else if (req.body && typeof req.body === "object") {
      payload = req.body;
    }
  } catch {
    // Ignore parse errors
  }
  const type = payload.type;
  const data = payload.data || {};
  if (type === "lead") {
    const order = createOrderFromLead(data);
    saveStore();
    sendTelegramMessage(TELEGRAM_GROUP_CHAT_ID, formatLeadMessage(data, order.id));
    notifyAccountantsLead(order);
  } else if (type === "payment_proof") {
    const order = attachPaymentProof(data, req);
    saveStore();
    sendTelegramMessage(TELEGRAM_GROUP_CHAT_ID, formatPaymentMessage(data, order && order.id));
    notifyAccountantsPayment(order);
  }
  res.sendStatus(204);
}

const app = express();
app.use(express.json({ limit: "20mb" }));
app.use(express.text({ type: "text/plain", limit: "20mb" }));
app.use(express.urlencoded({ extended: true, limit: "20mb" }));

app.post("/notify", handleNotify);
app.post("/test-email", handleTestEmail);
app.use(express.static(ROOT));
app.use("/uploads", express.static(UPLOADS_DIR));

const pageMap = {
  "/": "index.html",
  "/index.html": "index.html",
  "/form.html": "form.html",
  "/payment.html": "payment.html",
  "/thank-you.html": "thank-you.html",
};
app.get(Object.keys(pageMap), (req, res) => {
  res.sendFile(path.join(ROOT, pageMap[req.path]));
});

app.use((req, res) => {
  res.status(404).send("Not Found");
});

app.listen(PORT, async () => {
  console.log(`Server running at http://localhost:${PORT}`);
  await deleteTelegramWebhook();
  startTelegramPolling();
});

function deleteTelegramWebhook() {
  if (!TELEGRAM_BOT_TOKEN) return Promise.resolve();
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/deleteWebhook`;
  return new Promise((resolve) => {
    const req = https.request(
      {
        method: "POST",
        hostname: "api.telegram.org",
        path: `/bot${TELEGRAM_BOT_TOKEN}/deleteWebhook`,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength("{}"),
        },
      },
      (res) => {
        res.on("data", () => {});
        res.on("end", () => resolve());
      }
    );
    req.on("error", () => resolve());
    req.write("{}");
    req.end();
  });
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function loadStore() {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
      parsed.roles = parsed.roles || { admins: [], accountants: [] };
      parsed.userStates = parsed.userStates || {};
      parsed.orders = parsed.orders || {};
      return parsed;
    }
  } catch {
    // ignore
  }
  return { orders: {}, roles: { admins: [], accountants: [] }, userStates: {} };
}

function saveStore() {
  fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), "utf8");
}

function generateOrderId() {
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `ORD-${stamp}-${rand}`.toUpperCase();
}

function createOrderFromLead(data) {
  const id = data.orderId || generateOrderId();
  const order = {
    id,
    lead: data,
    status: "lead_submitted",
    createdAt: new Date().toISOString(),
  };
  store.orders[id] = order;
  return order;
}

function attachPaymentProof(data, req) {
  const lead = data.lead || {};
  const order = findLatestOrderByEmail(lead.email);
  if (!order) return null;
  const fileUrl = saveProofFile(data, order.id, req);
  order.payment = {
    fileName: data.fileName || "",
    fileType: data.fileType || "",
    fileUrl,
    submittedAt: lead.proofSubmittedAt || new Date().toISOString(),
  };
  order.status = "payment_submitted";
  return order;
}

function findLatestOrderByEmail(email) {
  if (!email) return null;
  const orders = Object.values(store.orders);
  const matches = orders.filter((o) => o.lead && o.lead.email === email);
  if (!matches.length) return null;
  matches.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return matches[0];
}

function saveProofFile(data, orderId, req) {
  if (!data.fileBase64) return "";
  const ext = extensionFromMime(data.fileType);
  const fileName = `${orderId}${ext}`;
  const filePath = path.join(UPLOADS_DIR, fileName);
  fs.writeFileSync(filePath, Buffer.from(data.fileBase64, "base64"));
  const host = req.headers.host || "";
  const protocol = req.headers["x-forwarded-proto"] || "http";
  return `${protocol}://${host}/uploads/${fileName}`;
}

function extensionFromMime(mime) {
  if (!mime) return "";
  if (mime.includes("jpeg")) return ".jpg";
  if (mime.includes("png")) return ".png";
  if (mime.includes("gif")) return ".gif";
  if (mime.includes("webp")) return ".webp";
  return "";
}

function isAdmin(userId) {
  const admins = store.roles.admins || [];
  return admins.includes(userId);
}

function isAccountant(userId) {
  const accountants = store.roles.accountants || [];
  return accountants.includes(userId) || isAdmin(userId);
}

function ensureBootstrapAdmin(userId) {
  if (!store.roles.admins.length) {
    store.roles.admins.push(userId);
    saveStore();
  }
}

function notifyAccountantsLead(order) {
  const ids = (store.roles.accountants || []).length ? store.roles.accountants : store.roles.admins;
  ids.forEach((id) => {
    sendTelegramMessage(
      id,
      `🟠 طلب جديد وصل.\n🆔 رقم الطلب: ${order.id}\n👤 ${order.lead.fullName || "—"}\n📧 ${order.lead.email || "—"}\n📱 ${order.lead.phone || "—"}\n📦 ${order.lead.planName || "—"}`
    );
  });
}

function notifyAccountantsPayment(order) {
  if (!order) return;
  const ids = (store.roles.accountants || []).length ? store.roles.accountants : store.roles.admins;
  const text = formatPaymentMessage({ lead: order.lead, fileName: order.payment.fileName, fileUrl: order.payment.fileUrl }, order.id);
  const keyboard = {
    inline_keyboard: [
      [
        { text: "✅ موافقة", callback_data: `approve:${order.id}` },
        { text: "❌ رفض", callback_data: `reject:${order.id}` },
      ],
    ],
  };
  ids.forEach((id) => {
    sendTelegramMessage(id, text, { reply_markup: keyboard });
  });
}

async function startTelegramPolling() {
  if (!TELEGRAM_BOT_TOKEN) return;
  let offset = 0;
  async function poll() {
    try {
      const updates = await telegramGetUpdates(offset);
      if (updates && updates.length) {
        updates.forEach((update) => {
          offset = Math.max(offset, update.update_id + 1);
          handleTelegramUpdate(update);
        });
      }
    } catch {
      // ignore errors
    }
    setTimeout(poll, TELEGRAM_POLLING_INTERVAL_MS);
  }
  poll();
}

function telegramGetUpdates(offset) {
  const params = new URLSearchParams({
    timeout: "25",
    offset: String(offset || 0),
  });
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates?${params.toString()}`;
  return new Promise((resolve) => {
    https
      .get(url, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const parsed = JSON.parse(data || "{}");
            resolve(parsed.result || []);
          } catch {
            resolve([]);
          }
        });
      })
      .on("error", () => resolve([]));
  });
}

function handleTelegramUpdate(update) {
  if (update.message) {
    handleTelegramMessage(update.message);
  }
  if (update.callback_query) {
    handleTelegramCallback(update.callback_query);
  }
}

function handleTelegramMessage(message) {
  const chatId = message.chat && message.chat.id;
  const userId = message.from && message.from.id;
  const text = String(message.text || "").trim();

  if (!chatId || !userId) return;
  ensureBootstrapAdmin(userId);

  if (text === "/id") {
    sendTelegramMessage(chatId, `معرفك: ${userId}`);
    return;
  }

  if (text === "/start") {
    if (!isAdmin(userId) && !isAccountant(userId)) {
      sendTelegramMessage(chatId, "عذرًا، لا تملك صلاحية الوصول.");
      return;
    }
    const keyboard = {
      keyboard: [[{ text: "الطلبات المعلقة" }], [{ text: "الإعدادات" }]],
      resize_keyboard: true,
    };
    sendTelegramMessage(chatId, "مرحبًا بك في لوحة التحكم.", { reply_markup: keyboard });
    return;
  }

  if (text === "الطلبات المعلقة") {
    if (!isAccountant(userId)) {
      sendTelegramMessage(chatId, "هذه الميزة للمحاسبين فقط.");
      return;
    }
    const pending = Object.values(store.orders).filter((o) => o.status === "payment_submitted");
    if (!pending.length) {
      sendTelegramMessage(chatId, "لا توجد طلبات معلقة.");
      return;
    }
    pending.forEach((order) => {
      notifyAccountantsPayment(order);
    });
    return;
  }

  if (text.startsWith("/addaccountant")) {
    if (!isAdmin(userId)) {
      sendTelegramMessage(chatId, "هذه الميزة للمسؤول فقط.");
      return;
    }
    const id = text.split(" ")[1];
    if (!id) {
      sendTelegramMessage(chatId, "استخدم: /addaccountant USER_ID");
      return;
    }
    if (!store.roles.accountants.includes(Number(id))) {
      store.roles.accountants.push(Number(id));
      saveStore();
    }
    sendTelegramMessage(chatId, "تم إضافة المحاسب.");
    return;
  }

  if (text.startsWith("/removeaccountant")) {
    if (!isAdmin(userId)) {
      sendTelegramMessage(chatId, "هذه الميزة للمسؤول فقط.");
      return;
    }
    const id = text.split(" ")[1];
    if (!id) {
      sendTelegramMessage(chatId, "استخدم: /removeaccountant USER_ID");
      return;
    }
    store.roles.accountants = store.roles.accountants.filter((x) => String(x) !== String(id));
    saveStore();
    sendTelegramMessage(chatId, "تم حذف المحاسب.");
    return;
  }

  if (text === "الإعدادات") {
    if (!isAdmin(userId)) {
      sendTelegramMessage(chatId, "هذه الميزة للمسؤول فقط.");
      return;
    }
    const keyboard = {
      inline_keyboard: [
        [
          { text: "➕ إضافة محاسب", callback_data: "settings:add_accountant" },
          { text: "➕ إضافة مسؤول", callback_data: "settings:add_admin" },
        ],
        [
          { text: "➖ حذف محاسب", callback_data: "settings:remove_accountant" },
          { text: "➖ حذف مسؤول", callback_data: "settings:remove_admin" },
        ],
      ],
    };
    sendTelegramMessage(chatId, "اختر الإجراء المطلوب:", { reply_markup: keyboard });
    return;
  }

  if (store.userStates && store.userStates[userId]) {
    const state = store.userStates[userId];
    const id = text.replace(/[^0-9\-]/g, "");
    if (!id) {
      sendTelegramMessage(chatId, "أرسل معرفًا رقميًا صحيحًا.");
      return;
    }
    handleRoleAction(chatId, userId, state.action, id);
    delete store.userStates[userId];
    saveStore();
    return;
  }

  if (text === "المحاسبين") {
    if (!isAdmin(userId)) {
      sendTelegramMessage(chatId, "هذه الميزة للمسؤول فقط.");
      return;
    }
    const list = store.roles.accountants.length ? store.roles.accountants.join(", ") : "لا يوجد";
    sendTelegramMessage(chatId, `المحاسبون: ${list}`);
    return;
  }
}

function handleTelegramCallback(query) {
  const userId = query.from && query.from.id;
  const chatId = query.message && query.message.chat && query.message.chat.id;
  const data = String(query.data || "");

  if (!userId || !data) return;
  if (data.startsWith("settings:")) {
    if (!isAdmin(userId)) {
      sendTelegramMessage(chatId, "هذه الميزة للمسؤول فقط.");
      return;
    }
    const action = data.split(":")[1];
    if (store.userStates) {
      store.userStates[userId] = { action };
      saveStore();
    }
    sendTelegramMessage(chatId, "أرسل معرف المستخدم (User ID) الآن.");
    return;
  }

  if (!isAccountant(userId)) {
    sendTelegramMessage(chatId, "ليست لديك صلاحية تنفيذ هذا الإجراء.");
    return;
  }

  const [action, orderId] = data.split(":");
  const order = store.orders[orderId];
  if (!order) {
    sendTelegramMessage(chatId, "الطلب غير موجود.");
    return;
  }

  if (action === "approve") {
    order.status = "approved";
    saveStore();
    sendTelegramMessage(chatId, `✅ تمت الموافقة على الطلب ${orderId}.`);
    sendTelegramMessage(TELEGRAM_GROUP_CHAT_ID, `✅ تمت الموافقة على الطلب ${orderId}.`);
    moveLeadToApproved(order);
    const result = sendPlanEmail(order);
    if (!result.sent) {
      sendTelegramMessage(chatId, `ℹ️ تم تأكيد الطلب بدون إرسال بريد (${result.reason}).`);
    }
    return;
  }

  if (action === "reject") {
    order.status = "rejected";
    saveStore();
    sendTelegramMessage(chatId, `❌ تم رفض الطلب ${orderId}.`);
    sendTelegramMessage(TELEGRAM_GROUP_CHAT_ID, `❌ تم رفض الطلب ${orderId}.`);
    const result = sendRejectEmail(order);
    if (!result.sent) {
      sendTelegramMessage(chatId, `ℹ️ تم رفض الطلب بدون إرسال بريد (${result.reason}).`);
    }
  }
}

function handleRoleAction(chatId, userId, action, targetId) {
  if (!isAdmin(userId)) {
    sendTelegramMessage(chatId, "هذه الميزة للمسؤول فقط.");
    return;
  }
  const idNum = Number(targetId);
  if (!Number.isFinite(idNum)) {
    sendTelegramMessage(chatId, "المعرف غير صالح.");
    return;
  }
  if (action === "add_accountant") {
    if (!store.roles.accountants.includes(idNum)) {
      store.roles.accountants.push(idNum);
      saveStore();
    }
    sendTelegramMessage(chatId, "تمت إضافة المحاسب.");
    return;
  }
  if (action === "remove_accountant") {
    store.roles.accountants = store.roles.accountants.filter((x) => x !== idNum);
    saveStore();
    sendTelegramMessage(chatId, "تم حذف المحاسب.");
    return;
  }
  if (action === "add_admin") {
    if (!store.roles.admins.includes(idNum)) {
      store.roles.admins.push(idNum);
      saveStore();
    }
    sendTelegramMessage(chatId, "تمت إضافة المسؤول.");
    return;
  }
  if (action === "remove_admin") {
    store.roles.admins = store.roles.admins.filter((x) => x !== idNum);
    saveStore();
    sendTelegramMessage(chatId, "تم حذف المسؤول.");
  }
}

function moveLeadToApproved(order) {
  if (!SHEETS_WEB_APP_URL || !order || !order.lead) return;
  const payload = JSON.stringify({
    action: "approve_lead",
    data: {
      orderId: order.id,
      email: order.lead.email,
    },
  });
  const req = https.request(
    {
      method: "POST",
      hostname: new URL(SHEETS_WEB_APP_URL).hostname,
      path: new URL(SHEETS_WEB_APP_URL).pathname,
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
        "Content-Length": Buffer.byteLength(payload),
      },
    },
    (res) => {
      res.on("data", () => {});
    }
  );
  req.on("error", () => {});
  req.write(payload);
  req.end();
}

function sendPlanEmail(order) {
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !SMTP_FROM || !PLAN_DELIVERY_URL) {
    return { sent: false, reason: "smtp_not_configured" };
  }
  try {
    const nodemailer = require("nodemailer");
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });
    const planUrl = order.lead.planUrl || PLAN_DELIVERY_URL;
    const mail = {
      from: SMTP_FROM,
      to: order.lead.email,
      subject: "تم تفعيل خطة المحتوى الخاصة بك",
      text: [
        `مرحبًا ${order.lead.fullName || "عميلنا العزيز"}،`,
        "",
        "تم تأكيد الدفع بنجاح، وهذه هي رابط خطتك:",
        planUrl,
        "",
        "إذا احتجت أي مساعدة، رد على هذا البريد وسنخدمك مباشرة.",
        "",
        "مع التحية،",
        "فريق خطوات",
      ].join("\n"),
    };
    transporter.sendMail(mail, () => {});
    return { sent: true };
  } catch (err) {
    const message = err && err.message ? String(err.message) : "unknown_error";
    const reason = message.includes("Cannot find module") ? "nodemailer_missing" : "smtp_failed";
    return { sent: false, reason, detail: message };
  }
  return { sent: false, reason: "unknown_error" };
}

function sendRejectEmail(order) {
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !SMTP_FROM) {
    return { sent: false, reason: "smtp_not_configured" };
  }
  try {
    const nodemailer = require("nodemailer");
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });
    const mail = {
      from: SMTP_FROM,
      to: order.lead.email,
      subject: "تعذر تأكيد عملية الدفع",
      text: [
        `مرحبًا ${order.lead.fullName || "عميلنا العزيز"}،`,
        "",
        "تعذر تأكيد عملية الدفع الخاصة بطلبك.",
        "إذا كان لديك إثبات دفع آخر أو تفاصيل إضافية، يرجى الرد على هذا البريد.",
        "",
        "مع التحية،",
        "فريق خطوات",
      ].join("\n"),
    };
    transporter.sendMail(mail, () => {});
    return { sent: true };
  } catch (err) {
    const message = err && err.message ? String(err.message) : "unknown_error";
    const reason = message.includes("Cannot find module") ? "nodemailer_missing" : "smtp_failed";
    return { sent: false, reason, detail: message };
  }
}

function handleTestEmail(req, res) {
  try {
    const payload =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const email = payload.email || "";
    const planUrl = payload.planUrl || PLAN_DELIVERY_URL;
    const name = payload.name || "عميل";
    const order = {
      lead: {
        fullName: name,
        email,
        planUrl,
      },
    };
    const result = sendPlanEmail(order);
    res.status(result.sent ? 200 : 400).json(result);
  } catch {
    res.status(400).json({ sent: false, reason: "بيانات غير صالحة" });
  }
}

