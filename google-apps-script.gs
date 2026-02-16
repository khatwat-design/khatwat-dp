const LEADS_SHEET_NAME = "Leads";
const PAYMENTS_SHEET_NAME = "Payments";
const APPROVED_SHEET_NAME = "Approved";
const DRIVE_FOLDER_ID = "1NzSUsPQCAqtaQbeJIX1sb7zX-0hQNj5M";
const NOTIFY_EMAIL = "khatwatdp@gmail.com";
const TELEGRAM_BOT_TOKEN = "7993485752:AAF-DghFPPeFKQlOsOVA16eISKKAqqQC1p8";
const TELEGRAM_CHAT_ID = "5073242961";
const TELEGRAM_BOT_USERNAME = "khtwat_bot";
const TELEGRAM_WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbzTsYL_IeW-dElA7kAvJD-OF1ftSux_7BsUwHk29nbNEYbsVMhA2pNoIRGtxvo4YdT5/exec";

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents || "{}");
    if (payload.message || payload.edited_message) {
      return handleTelegramUpdate_(payload);
    }
    const action = payload.action || "";
    const data = payload.data || {};

    if (action === "lead") {
      appendLeadRow(data);
      sendNotification_(buildLeadMessage_(data), "طلب جديد: بيانات الاستمارة");
      sendTelegram_(buildLeadMessage_(data));
    } else if (action === "payment_proof") {
      appendPaymentRow(data);
      sendNotification_(buildPaymentMessage_(data), "طلب جديد: إثبات الدفع");
      sendTelegram_(buildPaymentMessage_(data));
    } else if (action === "approve_lead") {
      moveLeadToApproved_(data);
    } else {
      return jsonResponse({ ok: false, error: "Unknown action" });
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function handleTelegramUpdate_(payload) {
  const message = payload.message || payload.edited_message || {};
  const text = String(message.text || "");
  const chatId = message.chat && message.chat.id ? String(message.chat.id) : "";
  const from = message.from || {};

  if (from.is_bot) {
    return jsonResponse({ ok: true });
  }

  if (shouldSetChatId_(text)) {
    if (chatId) {
      setTelegramChatId_(chatId);
      sendTelegramMessage_(chatId, "تم تعيين معرف القروب لإشعارات الطلبات.");
    }
    return jsonResponse({ ok: true });
  }

  if (shouldRespondWithChatId_(text)) {
    if (chatId) {
      sendTelegramMessage_(chatId, "معرف القروب: " + chatId);
    }
  }

  return jsonResponse({ ok: true });
}

function shouldRespondWithChatId_(text) {
  if (!text) return false;
  return text.trim().toLowerCase().startsWith("/chatid");
}

function shouldSetChatId_(text) {
  if (!text) return false;
  return text.trim().toLowerCase().startsWith("/setchatid");
}

function setTelegramChatId_(chatId) {
  const props = PropertiesService.getScriptProperties();
  const lastAt = Number(props.getProperty("CHAT_ID_LAST_SET_AT") || "0");
  const now = Date.now();
  if (now - lastAt < 3000) return;
  props.setProperty("TELEGRAM_CHAT_ID", chatId);
  props.setProperty("CHAT_ID_LAST_SET_AT", String(now));
}

function getTelegramChatId_() {
  const stored = PropertiesService.getScriptProperties().getProperty("TELEGRAM_CHAT_ID");
  return stored || TELEGRAM_CHAT_ID || "";
}

function appendLeadRow(data) {
  const sheet = getOrCreateSheet_(LEADS_SHEET_NAME, [
    "Timestamp",
    "Order ID",
    "Full Name",
    "Email",
    "Phone",
    "Plan",
    "Plan URL",
    "Package Name",
    "Package Price",
    "Package Original Price",
    "Primary",
    "Secondary",
    "About",
    "Terms",
    "Created At",
    "Status",
  ]);
  sheet.appendRow([
    new Date(),
    data.orderId || "",
    data.fullName || "",
    data.email || "",
    data.phone || "",
    data.planName || "",
    data.planUrl || "",
    data.packageName || "",
    data.packagePrice || "",
    data.packageOriginalPrice || "",
    data.primary || "",
    data.secondary || "",
    data.about || "",
    data.terms ? "Yes" : "No",
    data.createdAt || "",
    "pending",
  ]);
}

function appendPaymentRow(data) {
  const sheet = getOrCreateSheet_(PAYMENTS_SHEET_NAME, [
    "Timestamp",
    "Full Name",
    "Email",
    "Phone",
    "Plan",
    "Plan URL",
    "Package Name",
    "Package Price",
    "Package Original Price",
    "Primary",
    "Secondary",
    "File Name",
    "File URL",
    "Folder URL",
    "Proof Submitted At",
  ]);

  const lead = data.lead || {};
  let fileUrl = "";
  let folderUrl = "";

  if (data.fileBase64) {
    const bytes = Utilities.base64Decode(data.fileBase64);
    const blob = Utilities.newBlob(bytes, data.fileType || "application/octet-stream", data.fileName || "proof");
    const folder = getOrCreateClientFolder_(lead);
    folderUrl = folder.getUrl();
    const file = folder.createFile(blob);
    fileUrl = file.getUrl();
  }

  sheet.appendRow([
    new Date(),
    lead.fullName || "",
    lead.email || "",
    lead.phone || "",
    lead.planName || "",
    lead.planUrl || "",
    lead.packageName || "",
    lead.packagePrice || "",
    lead.packageOriginalPrice || "",
    lead.primary || "",
    lead.secondary || "",
    data.fileName || "",
    fileUrl,
    folderUrl,
    lead.proofSubmittedAt || "",
  ]);
}

function moveLeadToApproved_(data) {
  const orderId = String(data.orderId || "").trim();
  if (!orderId) return;
  const leads = getOrCreateSheet_(LEADS_SHEET_NAME, [
    "Timestamp",
    "Order ID",
    "Full Name",
    "Email",
    "Phone",
    "Plan",
    "Plan URL",
    "Package Name",
    "Package Price",
    "Package Original Price",
    "Primary",
    "Secondary",
    "About",
    "Terms",
    "Created At",
    "Status",
  ]);
  const approved = getOrCreateSheet_(APPROVED_SHEET_NAME, [
    "Timestamp",
    "Order ID",
    "Full Name",
    "Email",
    "Phone",
    "Plan",
    "Plan URL",
    "Package Name",
    "Package Price",
    "Package Original Price",
    "Primary",
    "Secondary",
    "About",
    "Terms",
    "Created At",
    "Status",
  ]);

  const values = leads.getDataRange().getValues();
  const headers = values[0] || [];
  const statusIndex = headers.indexOf("Status");
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (String(row[1] || "").trim() === orderId) {
      if (statusIndex !== -1) row[statusIndex] = "approved";
      approved.appendRow(row);
      leads.deleteRow(i + 1);
      break;
    }
  }
}

function sendNotification_(message, subject) {
  if (!NOTIFY_EMAIL) return;
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    subject: subject || "طلب جديد",
    body: message || "تم استلام طلب جديد.",
  });
}

function sendTelegram_(message) {
  const chatId = getTelegramChatId_();
  if (!TELEGRAM_BOT_TOKEN || !chatId) return;
  const payload = {
    chat_id: chatId,
    text: message || "تم استلام طلب جديد.",
  };
  sendTelegramMessage_(chatId, payload.text);
}

function sendTelegramMessage_(chatId, text) {
  if (!TELEGRAM_BOT_TOKEN || !chatId) return;
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
  const payload = {
    chat_id: chatId,
    text: text || "تم استلام طلب جديد.",
  };
  UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
}

function setTelegramWebhook() {
  setTelegramWebhook_();
}

function setTelegramWebhook_() {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_WEBHOOK_URL) return;
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook`;
  UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify({ url: TELEGRAM_WEBHOOK_URL }),
    muteHttpExceptions: true,
  });
}

function buildLeadMessage_(data) {
  return [
    "تم استلام طلب جديد.",
    "",
    "الاسم: " + (data.fullName || ""),
    "البريد الإلكتروني: " + (data.email || ""),
    "رقم الهاتف: " + (data.phone || ""),
    "الخطة: " + (data.planName || ""),
    "الباقة: " + (data.packageName || ""),
    "السعر: " + (data.packagePrice || ""),
    "التخصص: " + (data.primary || "") + " / " + (data.secondary || ""),
    "وصف المشروع: " + (data.about || ""),
    "تاريخ الإرسال: " + (data.createdAt || ""),
  ].join("\n");
}

function buildPaymentMessage_(data) {
  const lead = data.lead || {};
  return [
    "تم استلام إثبات دفع جديد.",
    "",
    "الاسم: " + (lead.fullName || ""),
    "البريد الإلكتروني: " + (lead.email || ""),
    "التخصص: " + (lead.primary || "") + " / " + (lead.secondary || ""),
    "الباقة: " + (lead.packageName || ""),
    "السعر: " + (lead.packagePrice || ""),
    "اسم الملف: " + (data.fileName || ""),
    "تاريخ الإرسال: " + (lead.proofSubmittedAt || ""),
  ].join("\n");
}

function getOrCreateSheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
  }
  return sheet;
}

function getOrCreateClientFolder_(lead) {
  const baseFolder = DRIVE_FOLDER_ID
    ? DriveApp.getFolderById(DRIVE_FOLDER_ID)
    : DriveApp.getRootFolder();
  const name = buildClientFolderName_(lead);
  const existing = baseFolder.getFoldersByName(name);
  if (existing.hasNext()) {
    return existing.next();
  }
  return baseFolder.createFolder(name);
}

function buildClientFolderName_(lead) {
  const fullName = String(lead.fullName || "").trim() || "عميل";
  const email = String(lead.email || "").trim();
  const stamp = new Date().toISOString().slice(0, 10);
  const base = email ? `${fullName} - ${email}` : fullName;
  return sanitizeFolderName_(base) + " - " + stamp;
}

function sanitizeFolderName_(name) {
  return String(name)
    .replace(/[\\\/\?\%\*\:\|\"<>\.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

