/**
 * V-com.id — Google Apps Script Free Email Relay (Code.gs)
 *
 * Cara pasang: lihat docs/email/apps-script/README.md
 * Script Properties wajib:
 *   - RELAY_SECRET : rahasia acak >= 32 karakter (harus sama dengan GMAIL_RELAY_SECRET di Supabase)
 *   - DAILY_CAP    : batas kirim harian (bawaan "90", maks "500")
 *   - REPLY_TO     : email toko (bawaan "viacomputertangerang@gmail.com")
 *
 * Keamanan:
 * - Memverifikasi header/body rahasia secara konstan-waktu.
 * - Tidak pernah mencatat isi email atau rahasia ke Logger/console.
 */

var MAX_SUBJECT_LEN = 150;
var MAX_BODY_BYTES = 100 * 1024; // 100 kB
var SINGLE_EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/;

function timingSafeEqual_(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  var lenA = a.length;
  var lenB = b.length;
  var maxLen = Math.max(lenA, lenB);
  var diff = lenA ^ lenB;
  for (var i = 0; i < maxLen; i++) {
    var ca = i < lenA ? a.charCodeAt(i) : 0;
    var cb = i < lenB ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0 && lenA > 0;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getJakartaDateKey_() {
  return Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd");
}

function doPost(e) {
  try {
    var props = PropertiesService.getScriptProperties();
    var expectedSecret = (props.getProperty("RELAY_SECRET") || "").trim();
    if (!expectedSecret || expectedSecret.length < 16) {
      return jsonResponse_({ ok: false, error: "unauthorized" });
    }

    // Catatan Apps Script: header kustom kadang tidak selalu diteruskan ke e.headers;
    // kita periksa header X-Relay-Secret (case-insensitive) atau parameter fallback.
    var providedSecret = "";
    if (e && e.headers) {
      providedSecret =
        e.headers["X-Relay-Secret"] ||
        e.headers["x-relay-secret"] ||
        "";
    }
    if (!providedSecret && e && e.parameter && e.parameter.secret) {
      providedSecret = e.parameter.secret;
    }

    if (!timingSafeEqual_(String(providedSecret).trim(), expectedSecret)) {
      return jsonResponse_({ ok: false, error: "unauthorized" });
    }

    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: "invalid" });
    }

    var payload;
    try {
      payload = JSON.parse(e.postData.contents);
    } catch (_err) {
      return jsonResponse_({ ok: false, error: "invalid" });
    }

    var to = typeof payload.to === "string" ? payload.to.trim() : "";
    var subject = typeof payload.subject === "string" ? payload.subject.trim() : "";
    var html = typeof payload.html === "string" ? payload.html : "";
    var text = typeof payload.text === "string" ? payload.text : "";
    var replyTo =
      typeof payload.replyTo === "string" && SINGLE_EMAIL_RE.test(payload.replyTo.trim())
        ? payload.replyTo.trim()
        : (props.getProperty("REPLY_TO") || "viacomputertangerang@gmail.com").trim();

    if (
      !SINGLE_EMAIL_RE.test(to) ||
      !subject ||
      subject.length > MAX_SUBJECT_LEN ||
      html.length + text.length > MAX_BODY_BYTES ||
      (!html && !text)
    ) {
      return jsonResponse_({ ok: false, error: "invalid" });
    }

    // Batas harian berbasis Asia/Jakarta memakai LockService agar aman terhadap paralel
    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var cap = parseInt(props.getProperty("DAILY_CAP") || "90", 10);
      if (isNaN(cap) || cap < 1 || cap > 500) cap = 90;

      var todayKey = "sent_" + getJakartaDateKey_();
      var sentToday = parseInt(props.getProperty(todayKey) || "0", 10) || 0;

      if (sentToday >= cap || MailApp.getRemainingDailyQuota() <= 0) {
        return jsonResponse_({ ok: false, error: "quota_exceeded", remaining: 0 });
      }

      GmailApp.sendEmail(to, subject, text || " ", {
        htmlBody: html || undefined,
        name: "Via Computer",
        replyTo: replyTo,
      });

      var nextSent = sentToday + 1;
      props.setProperty(todayKey, String(nextSent));

      return jsonResponse_({
        ok: true,
        remaining: Math.max(0, cap - nextSent),
      });
    } finally {
      lock.releaseLock();
    }
  } catch (_err) {
    return jsonResponse_({ ok: false, error: "upstream_error" });
  }
}
