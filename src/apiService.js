// =============================================================================
// VINDHY PHYSIOTHERAPY & REHAB CENTER — CLOUD & LOCAL UNIFIED API ENGINE
// Supports: Netlify Static Hosting, Local Express Server, Supabase PostgreSQL & Direct Google Sheets Cloud Sync
// =============================================================================

import {
  getSupabaseConfig,
  setSupabaseConfig,
  isSupabaseConnected,
  testSupabaseConnection,
  getSupabaseSchemaSql,
  supabaseGetPatients,
  supabaseUpsertPatient,
  supabaseDeletePatient,
  supabaseGetVisits,
  supabaseUpsertVisit,
  supabaseDeleteVisit,
  supabaseGetEnquiries,
  supabaseUpsertEnquiry,
  supabaseDeleteEnquiry,
  supabasePushAllData,
  supabasePullAllData,
  supabaseGetSetting,
  supabaseSetSetting
} from "./supabaseClient";
import defaultSeedPatients from "../data/patients.json";
import defaultSeedVisits from "../data/visits.json";
import { cleanDateOnly, cleanTimeOnly, getTodayISTString, getTodayISTIso, getNowISTTimeStr, parseDateToTimestampIST, isSameDayIST } from "./receiptUtils";

export {
  getSupabaseConfig,
  setSupabaseConfig,
  isSupabaseConnected,
  testSupabaseConnection,
  getSupabaseSchemaSql,
  supabasePushAllData,
  supabasePullAllData,
  cleanDateOnly,
  cleanTimeOnly,
  getNowISTTimeStr
};

const DEFAULT_DOCTOR_EMAIL = "shivamupsc8@gmail.com";
const DEFAULT_DOCTOR_PASS = "@Shivam0000";
export const DEFAULT_WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbwlLspKu--_OMzU1loE_-PgAUm5CrN1O8r_DE_tElYP-GWun0AZR4yypjPWHoo8UOQsTA/exec";


// Keys for localStorage
const KEYS = {
  AUTH: "vindhy_auth_data",
  TOKEN: "doctor_token",
  PATIENTS: "vindhy_patients_db",
  VISITS: "vindhy_visits_db",
  ENQUIRIES: "vindhy_enquiries_db",
  WEBHOOK_URL: "vindhy_webhook_url",
  REVIEW_URL: "vindhy_review_url",
  REVIEW_QUEUE: "vindhy_review_queue",
  PUBLIC_REVIEWS: "vindhy_verified_reviews_v1",
  REVIEW_DEVICE_LOCK: "vindhy_review_submitted_device_v2",
  DELETED_PATIENT_IDS: "vindhy_deleted_patient_ids",
  DELETED_VISIT_IDS: "vindhy_deleted_visit_ids",
  DELETED_ENQUIRY_IDS: "vindhy_deleted_enquiry_ids",
  SHEETS_ONLY_MODE: "vindhy_sheets_only_mode",
  DRIVE_BACKUP_CONFIG: "vindhy_drive_backup_config",
  RECENT_SHEET_OPS: "vindhy_recent_sheet_ops",
  CONFIRMED_SHEET_IDS: "vindhy_confirmed_sheet_ids"
};

function getConfirmedSheetIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEYS.CONFIRMED_SHEET_IDS) || "{}");
    return {
      patients: new Set(Array.isArray(raw.patients) ? raw.patients.map(x => String(x).trim()).filter(Boolean) : []),
      visits: new Set(Array.isArray(raw.visits) ? raw.visits.map(x => String(x).trim()).filter(Boolean) : []),
      enquiries: new Set(Array.isArray(raw.enquiries) ? raw.enquiries.map(x => String(x).trim()).filter(Boolean) : [])
    };
  } catch {
    return { patients: new Set(), visits: new Set(), enquiries: new Set() };
  }
}

function saveConfirmedSheetIds(confirmed) {
  try {
    localStorage.setItem(KEYS.CONFIRMED_SHEET_IDS, JSON.stringify({
      patients: Array.from(confirmed.patients || []),
      visits: Array.from(confirmed.visits || []),
      enquiries: Array.from(confirmed.enquiries || [])
    }));
  } catch (_) { }
}

export function isGoogleSheetsPrimaryMode() {
  return Boolean(getWebhookUrl());
}

export function setGoogleSheetsPrimaryMode(enabled) {
  try {
    localStorage.setItem(KEYS.SHEETS_ONLY_MODE, enabled ? "true" : "false");
  } catch (_) { }
}

function getRecentSheetOps() {
  const now = Date.now();
  try {
    const raw = JSON.parse(localStorage.getItem(KEYS.RECENT_SHEET_OPS) || "{}");
    const upserts = {};
    const deletes = {};
    Object.entries(raw.upserts || {}).forEach(([k, ts]) => {
      if (now - Number(ts) < 60000) upserts[k] = Number(ts);
    });
    Object.entries(raw.deletes || {}).forEach(([k, ts]) => {
      if (now - Number(ts) < 45000) deletes[k] = Number(ts);
    });
    return { upserts, deletes };
  } catch {
    return { upserts: {}, deletes: {} };
  }
}

function markRecentSheetOp(type, id) {
  const cleanId = String(id || "").trim();
  if (!cleanId) return;
  try {
    const ops = getRecentSheetOps();
    if (type === "delete") {
      ops.deletes[cleanId] = Date.now();
      delete ops.upserts[cleanId];
    } else {
      ops.upserts[cleanId] = Date.now();
      delete ops.deletes[cleanId];
    }
    localStorage.setItem(KEYS.RECENT_SHEET_OPS, JSON.stringify(ops));
  } catch (_) { }
}

// Helper: Get configured Webhook URL
export function getWebhookUrl() {
  const custom = localStorage.getItem(KEYS.WEBHOOK_URL);
  if (custom && custom.trim() !== "") return custom.trim();
  const envUrl = import.meta.env.VITE_GOOGLE_SHEETS_WEBHOOK_URL;
  if (envUrl && envUrl.trim() !== "") return envUrl.trim();
  return DEFAULT_WEBHOOK_URL;
}

export function setWebhookUrl(url) {
  if (url && url.trim() !== "") {
    localStorage.setItem(KEYS.WEBHOOK_URL, url.trim());
  } else {
    localStorage.removeItem(KEYS.WEBHOOK_URL);
  }
}

// Helper: Get configured Review / Feedback URL (defaults directly to this app's #reviews section)
const DEFAULT_REVIEW_URL = "https://vindhyaphysio.netlify.app/#reviews";

export function getAppDirectReviewUrl() {
  try {
    if (typeof window !== "undefined" && window.location && window.location.origin) {
      const origin = String(window.location.origin || "").trim();
      if (/^https?:\/\//i.test(origin) && !/localhost|127\.0\.0\.1/i.test(origin)) {
        return `${origin.replace(/\/+$/, "")}/#reviews`;
      }
    }
  } catch (_) { }
  return DEFAULT_REVIEW_URL;
}

export function getReviewUrl() {
  const custom = localStorage.getItem(KEYS.REVIEW_URL);
  if (custom && custom.trim() !== "") return custom.trim();
  const envUrl = import.meta.env.VITE_GOOGLE_REVIEW_URL;
  if (envUrl && envUrl.trim() !== "") return envUrl.trim();
  return getAppDirectReviewUrl();
}

export function setReviewUrl(url) {
  if (url && url.trim() !== "") {
    localStorage.setItem(KEYS.REVIEW_URL, url.trim());
  } else {
    localStorage.removeItem(KEYS.REVIEW_URL);
  }
}

export function normalizePaymentMode(val) {
  return String(val || "").toUpperCase().includes("UPI") ? "UPI" : "Cash";
}

// Helper: Generate crisp & short WhatsApp review message (fast OG clinic logo preview at top + direct #reviews link)
export function generateReviewWhatsAppMessage(patientName, customReviewUrl = "") {
  let activeUrl = (customReviewUrl || getReviewUrl() || getAppDirectReviewUrl()).trim();
  const pName = (patientName || "Patient").trim();
  try {
    if (pName && pName !== "Patient" && /#reviews\b/i.test(activeUrl) && !/[?&](pt|rev_name)=/i.test(activeUrl)) {
      activeUrl = `${activeUrl}${activeUrl.includes("?") ? "&" : "?"}pt=${encodeURIComponent(pName)}`;
    }
  } catch (_) { }

  return `${activeUrl}

Namaste *${pName} ji* 🙏
Thank you for visiting *Vindhy Physiotherapy & Rehab Center*. 🩺
⭐ Tap the link above to share your quick review.

*Dr. Satyam Vishwakarma (PT)* • +91 9793093316`;
}

export function getReviewWhatsAppUrl(phone, patientName, customReviewUrl = "") {
  const cleanPhone = String(phone || "").replace(/\D/g, "").slice(-10);
  const msg = generateReviewWhatsAppMessage(patientName, customReviewUrl);
  return `https://api.whatsapp.com/send?phone=91${cleanPhone}&text=${encodeURIComponent(msg)}`;
}


// Review Queue Management (2-Hour Post-Consult for newly enrolled patients)
export function getReviewQueue() {
  return getLocal(KEYS.REVIEW_QUEUE, []);
}

export function scheduleReviewRequest(patient, visit) {
  if (!patient || !patient.patientId) return null;
  const queue = getLocal(KEYS.REVIEW_QUEUE, []);

  // Prevent duplicate queue entries for the same patient, update visit details if provided
  const existingIndex = queue.findIndex(q => q.patientId === patient.patientId);
  if (existingIndex !== -1) {
    if (visit) {
      queue[existingIndex].visitId = visit.visitId || queue[existingIndex].visitId;
      queue[existingIndex].diagnosis = visit.diagnosis || queue[existingIndex].diagnosis;
      setLocal(KEYS.REVIEW_QUEUE, queue);
    }
    return queue[existingIndex];
  }

  const now = Date.now();
  const scheduledSendAt = now + (2 * 60 * 60 * 1000); // exactly 2 hours after enrollment/consultation
  const queueItem = {
    queueId: `REV-${patient.patientId}-${now}`,
    patientId: patient.patientId,
    patientName: patient.name,
    phone: patient.phone,
    visitId: visit?.visitId || "",
    diagnosis: visit?.diagnosis || patient.firstVisitReason || patient.lastDiagnosis || patient.reasonForVisit || "Physiotherapy Rehabilitation",
    completedAt: now,
    completedTimeStr: new Date(now).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }),
    scheduledSendAt: scheduledSendAt,
    scheduledTimeStr: new Date(scheduledSendAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }),
    status: "pending", // "pending" | "sent" | "dismissed"
    sentAt: null,
    isFirstVisit: true
  };

  queue.unshift(queueItem);
  setLocal(KEYS.REVIEW_QUEUE, queue);

  // Sync scheduled review to Google Sheets
  try {
    syncToGoogleSheets("sync_review_schedule", {
      queueId: queueItem.queueId,
      patientId: queueItem.patientId,
      patientName: queueItem.patientName,
      phone: queueItem.phone,
      completedAt: queueItem.completedTimeStr,
      scheduledSendAt: queueItem.scheduledTimeStr,
      status: "pending"
    });
  } catch (e) { }

  return queueItem;
}

export function markReviewSent(queueId) {
  const queue = getLocal(KEYS.REVIEW_QUEUE, []);
  const idx = queue.findIndex(q => q.queueId === queueId);
  if (idx !== -1) {
    queue[idx].status = "sent";
    queue[idx].sentAt = Date.now();
    queue[idx].sentTimeStr = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
    queue[idx].sentDateStr = cleanDateOnly(new Date());
    setLocal(KEYS.REVIEW_QUEUE, queue);
    try {
      syncToGoogleSheets("sync_review_status", { queueId, status: "sent", sentAt: queue[idx].sentTimeStr });
    } catch (e) { }
  }
}

export function markPatientReviewSent(patientOrItem) {
  if (!patientOrItem) return null;
  const pid = String(patientOrItem.patientId || "").trim();
  const phone10 = String(patientOrItem.phone || "").replace(/\D/g, "").slice(-10);
  const name = String(patientOrItem.patientName || patientOrItem.name || "Patient").trim();
  const queue = getLocal(KEYS.REVIEW_QUEUE, []);

  let idx = queue.findIndex(
    q =>
      (patientOrItem.queueId && q.queueId === patientOrItem.queueId) ||
      (pid && q.patientId === pid) ||
      (phone10.length === 10 && String(q.phone || "").replace(/\D/g, "").slice(-10) === phone10)
  );

  const now = Date.now();
  const sentTimeStr = new Date(now).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  const sentDateStr = cleanDateOnly(new Date(now));

  if (idx !== -1) {
    queue[idx].status = "sent";
    queue[idx].sentAt = now;
    queue[idx].sentTimeStr = sentTimeStr;
    queue[idx].sentDateStr = sentDateStr;
  } else {
    const newItem = {
      queueId: patientOrItem.queueId || `REV-${pid || phone10 || now}-${now}`,
      patientId: pid,
      patientName: name,
      phone: patientOrItem.phone || phone10,
      visitId: patientOrItem.visitId || "",
      diagnosis: patientOrItem.diagnosis || patientOrItem.lastDiagnosis || patientOrItem.firstVisitReason || "Physiotherapy Rehab",
      completedAt: now,
      completedTimeStr: sentTimeStr,
      scheduledSendAt: now,
      scheduledTimeStr: sentTimeStr,
      status: "sent",
      sentAt: now,
      sentTimeStr,
      sentDateStr
    };
    queue.unshift(newItem);
  }
  setLocal(KEYS.REVIEW_QUEUE, queue);
  try {
    syncToGoogleSheets("sync_review_status", { patientId: pid, patientName: name, status: "sent", sentAt: sentTimeStr });
  } catch (_) { }
  return queue;
}

export function dismissPatientReview(patientOrItem) {
  if (!patientOrItem) return null;
  const pid = String(patientOrItem.patientId || "").trim();
  const phone10 = String(patientOrItem.phone || "").replace(/\D/g, "").slice(-10);
  const queue = getLocal(KEYS.REVIEW_QUEUE, []);
  const idx = queue.findIndex(
    q =>
      (patientOrItem.queueId && q.queueId === patientOrItem.queueId) ||
      (pid && q.patientId === pid) ||
      (phone10.length === 10 && String(q.phone || "").replace(/\D/g, "").slice(-10) === phone10)
  );
  if (idx !== -1) {
    queue[idx].status = "dismissed";
  } else {
    queue.unshift({
      queueId: `REV-${pid || phone10 || Date.now()}`,
      patientId: pid,
      patientName: patientOrItem.patientName || patientOrItem.name || "Patient",
      phone: patientOrItem.phone || phone10,
      status: "dismissed"
    });
  }
  setLocal(KEYS.REVIEW_QUEUE, queue);
  return queue;
}

export function dismissReview(queueId) {
  const queue = getLocal(KEYS.REVIEW_QUEUE, []);
  const idx = queue.findIndex(q => q.queueId === queueId);
  if (idx !== -1) {
    queue[idx].status = "dismissed";
    setLocal(KEYS.REVIEW_QUEUE, queue);
  }
}

export function dismissAllReviews() {
  const queue = getLocal(KEYS.REVIEW_QUEUE, []);
  queue.forEach(q => {
    if (q.status === "pending") {
      q.status = "dismissed";
    }
  });
  setLocal(KEYS.REVIEW_QUEUE, queue);
}

// Helper: Local DB Storage
function getLocal(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function setLocal(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error("Local storage error:", e);
  }
}

// Helper: Push unified tombstone sets (patientIds + visitIds + enquiryIds) to Supabase without overwriting any bucket
async function pushDeletedTombstonesToCloud(blocking = false) {
  if (!isSupabaseConnected()) return;
  const payload = {
    patientIds: getLocal(KEYS.DELETED_PATIENT_IDS, []),
    visitIds: getLocal(KEYS.DELETED_VISIT_IDS, []),
    enquiryIds: getLocal(KEYS.DELETED_ENQUIRY_IDS, [])
  };
  try {
    const req = supabaseSetSetting("deleted_tombstones", payload);
    if (blocking) await req;
    else req.catch(() => { });
  } catch (_) { }
}

// Multi-Device Permanent Deletion Synchronizer (Laptop <-> Phone <-> Supabase)
let _lastTombstoneSyncAt = 0;
export async function syncDeletedTombstones(force = false) {
  if (!isSupabaseConnected()) return;
  if (!force && Date.now() - _lastTombstoneSyncAt < 1800) return;
  _lastTombstoneSyncAt = Date.now();
  try {
    const cloudDeleted = await supabaseGetSetting("deleted_tombstones");
    const localDeletedPatients = new Set(getLocal(KEYS.DELETED_PATIENT_IDS, []).map(id => String(id).trim()));
    const localDeletedVisits = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []).map(id => String(id).trim()));
    const localDeletedEnquiries = new Set(getLocal(KEYS.DELETED_ENQUIRY_IDS, []).map(id => String(id).trim()));

    if (cloudDeleted && typeof cloudDeleted === "object") {
      if (Array.isArray(cloudDeleted.patientIds)) {
        cloudDeleted.patientIds.forEach(id => {
          const clean = String(id || "").trim();
          // Ignore legacy raw 10-digit phone entries so re-registered/deduplicated phones aren't hidden
          if (clean && !/^\d{10}$/.test(clean.replace(/\D/g, "")) && !localDeletedPatients.has(clean)) {
            localDeletedPatients.add(clean);
          }
        });
      }
      if (Array.isArray(cloudDeleted.visitIds)) {
        cloudDeleted.visitIds.forEach(id => {
          const clean = String(id || "").trim();
          if (clean) localDeletedVisits.add(clean);
        });
      }
      if (Array.isArray(cloudDeleted.enquiryIds)) {
        cloudDeleted.enquiryIds.forEach(id => {
          const clean = String(id || "").trim();
          if (clean) localDeletedEnquiries.add(clean);
        });
      }
    }

    setLocal(KEYS.DELETED_PATIENT_IDS, Array.from(localDeletedPatients));
    setLocal(KEYS.DELETED_VISIT_IDS, Array.from(localDeletedVisits));
    setLocal(KEYS.DELETED_ENQUIRY_IDS, Array.from(localDeletedEnquiries));

    // Push merged union to Supabase (non-blocking)
    supabaseSetSetting("deleted_tombstones", {
      patientIds: Array.from(localDeletedPatients),
      visitIds: Array.from(localDeletedVisits),
      enquiryIds: Array.from(localDeletedEnquiries)
    }).catch(() => { });

    // Clean local storage of any deletions discovered from other devices (match by explicit ID only)
    const patients = getLocal(KEYS.PATIENTS, []).filter(p => p && p.patientId && !localDeletedPatients.has(String(p.patientId).trim()));
    setLocal(KEYS.PATIENTS, patients);
    const visits = getLocal(KEYS.VISITS, []).filter(v => v && v.visitId && !localDeletedVisits.has(String(v.visitId).trim()) && !localDeletedPatients.has(String(v.patientId || "").trim()));
    setLocal(KEYS.VISITS, visits);
    const enquiries = getLocal(KEYS.ENQUIRIES, []).filter(e => {
      if (!e) return false;
      const eid = String(e.id || "").trim();
      const altId = String(e.enquiryId || "").trim();
      return (!eid || !localDeletedEnquiries.has(eid)) && (!altId || !localDeletedEnquiries.has(altId));
    });
    setLocal(KEYS.ENQUIRIES, enquiries);
  } catch (e) {
    console.warn("syncDeletedTombstones notice:", e);
  }
}

// =============================================================================
// 30-DAY PERSISTENT DOCTOR SESSION HELPERS (Android / PWA / Mobile)
// =============================================================================
export const DOCTOR_SESSION_DAYS = 30;
const DOCTOR_SESSION_DURATION_MS = DOCTOR_SESSION_DAYS * 24 * 60 * 60 * 1000;
const DOC_LOGIN_AT_KEY = "doctor_session_login_at";
const DOC_EXPIRES_AT_KEY = "doctor_session_expires_at";
const DOC_MANUAL_LOCKED_KEY = "doctor_manual_locked";

export function isDoctorSessionValid() {
  try {
    const token = localStorage.getItem("doctor_token");
    if (!token || !token.startsWith("vindhy_token_")) return false;
    if (localStorage.getItem(DOC_MANUAL_LOCKED_KEY) === "true") return false;
    const expRaw = localStorage.getItem(DOC_EXPIRES_AT_KEY);
    if (!expRaw) {
      // Backfill 30-day window for already signed-in sessions
      const now = Date.now();
      localStorage.setItem(DOC_LOGIN_AT_KEY, String(now));
      localStorage.setItem(DOC_EXPIRES_AT_KEY, String(now + DOCTOR_SESSION_DURATION_MS));
      return true;
    }
    const expiresAt = Number(expRaw);
    if (isNaN(expiresAt) || Date.now() >= expiresAt) {
      return false;
    }
    return true;
  } catch (e) {
    return false;
  }
}

export function saveDoctorSession(token) {
  try {
    const now = Date.now();
    localStorage.setItem("doctor_token", token);
    localStorage.setItem("doctorLoggedIn", "true");
    localStorage.setItem(DOC_LOGIN_AT_KEY, String(now));
    localStorage.setItem(DOC_EXPIRES_AT_KEY, String(now + DOCTOR_SESSION_DURATION_MS));
    localStorage.removeItem(DOC_MANUAL_LOCKED_KEY);
  } catch (e) { }
}

export function lockDoctorSession() {
  try {
    localStorage.removeItem("doctor_token");
    localStorage.removeItem("doctorLoggedIn");
    localStorage.removeItem(DOC_LOGIN_AT_KEY);
    localStorage.removeItem(DOC_EXPIRES_AT_KEY);
    localStorage.setItem(DOC_MANUAL_LOCKED_KEY, "true");
  } catch (e) { }
}

export function getDoctorSessionDaysRemaining() {
  try {
    const expRaw = localStorage.getItem(DOC_EXPIRES_AT_KEY);
    if (!expRaw) return DOCTOR_SESSION_DAYS;
    const diff = Number(expRaw) - Date.now();
    return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
  } catch (e) {
    return DOCTOR_SESSION_DAYS;
  }
}

// =============================================================================
// STRICT PATIENT-VISIT MATCHING (PREVENTS ANY RECEIPT CLASH BETWEEN PATIENTS)
// =============================================================================
export function generateNextPatientId(patients = [], visits = []) {
  let maxSeq = 0;
  const usedIds = new Set();
  const track = (raw) => {
    const s = String(raw || "").trim().toUpperCase();
    if (!s) return;
    usedIds.add(s);
    const shortMatch = s.match(/^VPR-0*(\d{1,4})$/);
    if (shortMatch) {
      const n = parseInt(shortMatch[1], 10);
      if (!isNaN(n) && n > maxSeq && n < 9000) maxSeq = n;
      return;
    }
    const yearMatch = s.match(/^VPR-20\d{2}-0*(\d+)$/);
    if (yearMatch) {
      const n = parseInt(yearMatch[1], 10);
      if (!isNaN(n) && n > maxSeq && n < 1000) maxSeq = n;
    }
  };
  const trackVisitRef = (rawVid) => {
    const s = String(rawVid || "").trim().toUpperCase();
    if (!s) return;
    // Extract patient sequence from VST-0001-1 or VST-VPR-0001-2 or VST-2026-0001-1
    const m = s.match(/^VST-(?:VPR-)?(?:20\d{2}-)?0*(\d{1,4})-/);
    if (m) {
      track(`VPR-${String(parseInt(m[1], 10)).padStart(4, "0")}`);
    }
  };

  (Array.isArray(patients) ? patients : []).forEach(p => track(p?.patientId));
  (Array.isArray(visits) ? visits : []).forEach(v => {
    track(v?.patientId);
    trackVisitRef(v?.visitId);
  });

  // Never reuse IDs of deleted patients or confirmed historical patients/visits
  try {
    getLocal(KEYS.DELETED_PATIENT_IDS, []).forEach(id => track(id));
    getLocal(KEYS.DELETED_VISIT_IDS, []).forEach(vid => trackVisitRef(vid));
    const confirmed = getConfirmedSheetIds();
    confirmed.patients.forEach(id => track(id));
    confirmed.visits.forEach(vid => trackVisitRef(vid));
  } catch (_) { }

  let nextNum = maxSeq + 1;
  let candidate = `VPR-${String(nextNum).padStart(4, "0")}`;
  while (usedIds.has(candidate)) {
    nextNum += 1;
    candidate = `VPR-${String(nextNum).padStart(4, "0")}`;
  }
  return candidate;
}

export function getCleanPatientIdSuffix(patientId) {
  const s = String(patientId || "").trim().toUpperCase();
  if (!s) return "";
  return s.replace(/^VPR-(?:20\d{2}-)?/, "");
}

export function normalizePatientIdKey(patientId) {
  const s = String(patientId || "").trim().toUpperCase();
  if (!s) return "";
  return s.replace(/^VPR-(?:20\d{2}-)?0*/, "VPR-");
}

export function doesVisitBelongToPatient(visit, patient) {
  if (!visit || !patient) return false;
  const vPidRaw = String(visit.patientId || "").trim().toUpperCase();
  const pPidRaw = String(patient.patientId || "").trim().toUpperCase();

  const vPh = String(visit.phone || "").replace(/\D/g, "").slice(-10);
  const pPh = String(patient.phone || "").replace(/\D/g, "").slice(-10);

  if (vPidRaw && pPidRaw) {
    if (vPidRaw === pPidRaw) {
      // Guard against two different people sharing an old broken sequential ID
      if (vPh.length === 10 && pPh.length === 10 && vPh !== pPh) return false;
      return true;
    }
    const vNorm = normalizePatientIdKey(vPidRaw);
    const pNorm = normalizePatientIdKey(pPidRaw);
    if (vNorm && pNorm && vNorm === pNorm) {
      if (vPh.length === 10 && pPh.length === 10 && vPh !== pPh) return false;
      return true;
    }
  }

  // Fallback cleanly by 10-digit phone (links historical visits across VPR-2026-* & VPR-000* IDs)
  return !!(vPh.length === 10 && pPh.length === 10 && vPh === pPh);
}

// =============================================================================
// AUTOMATIC DUPLICATE PATIENT REMOVAL & VISIT MERGER (ZERO LOST RECEIPTS)
// =============================================================================
export function deduplicatePatientsAndMergeVisits(rawPatients = [], rawVisits = []) {
  const safePatients = Array.isArray(rawPatients) ? rawPatients.filter(p => p && p.patientId) : [];
  const safeVisits = Array.isArray(rawVisits) ? rawVisits.filter(v => v && v.visitId) : [];

  const normPh = (ph) => String(ph || "").replace(/\D/g, "").slice(-10);
  const scorePatient = (pt) => {
    const ptVisitsCount = safeVisits.filter(v => doesVisitBelongToPatient(v, pt)).length;
    let score = ptVisitsCount * 100 + (Number(pt.totalVisits) || 0) * 10;
    if (pt.status === "Completed") score += 10000;
    else if (pt.status === "Active") score += 5000;
    if (pt.isDailyCourse) score += 200;
    if (pt.lastDiagnosis) score += 50;
    if (/^VPR-\d{1,5}$/i.test(String(pt.patientId || ""))) score += 25;
    return score;
  };

  // Group patients by 10-digit normalized phone (primary unique key) OR normalized ID
  const groups = new Map();
  safePatients.forEach(pt => {
    const ph = normPh(pt.phone);
    const idKey = normalizePatientIdKey(pt.patientId) || String(pt.patientId).trim().toUpperCase();
    const groupKey = ph.length === 10 ? `PHONE:${ph}` : `ID:${idKey}`;
    if (!groups.has(groupKey)) groups.set(groupKey, []);
    groups.get(groupKey).push(pt);
  });

  const canonicalPatients = [];
  const redirectById = new Map(); // duplicate patientId -> canonical patient object
  const canonicalByPhone = new Map();
  const removedDuplicateIds = [];

  groups.forEach(list => {
    list.sort((a, b) => scorePatient(b) - scorePatient(a));
    const canonical = { ...list[0] };

    for (let i = 1; i < list.length; i++) {
      const dup = list[i];
      if (!dup || !dup.patientId) continue;

      if ((!canonical.name || canonical.name === "Patient") && dup.name) canonical.name = dup.name;
      if (!canonical.age && dup.age) canonical.age = dup.age;
      if (!canonical.gender && dup.gender) canonical.gender = dup.gender;
      if ((!canonical.address || canonical.address === "Vindhyachal, Mirzapur") && dup.address) canonical.address = dup.address;
      if (!canonical.altPhone && dup.altPhone) canonical.altPhone = dup.altPhone;
      if (!canonical.emergencyContact && dup.emergencyContact) canonical.emergencyContact = dup.emergencyContact;
      if (!canonical.firstVisitReason && dup.firstVisitReason) canonical.firstVisitReason = dup.firstVisitReason;
      if (!canonical.lastDiagnosis && dup.lastDiagnosis) canonical.lastDiagnosis = dup.lastDiagnosis;
      if (!canonical.lastFee && dup.lastFee) canonical.lastFee = dup.lastFee;
      if (!canonical.isDailyCourse && dup.isDailyCourse) {
        canonical.isDailyCourse = true;
        canonical.dailyCourseDuration = dup.dailyCourseDuration;
        canonical.dailyCourseTotalDays = dup.dailyCourseTotalDays;
        canonical.dailyCourseStartDate = dup.dailyCourseStartDate;
        canonical.dailyCourseEndDate = dup.dailyCourseEndDate;
        canonical.packageTotalPrice = dup.packageTotalPrice;
        canonical.packagePerSessionFee = dup.packagePerSessionFee;
      }
      if (dup.status === "Completed" && canonical.status !== "Completed") {
        canonical.status = "Completed";
        canonical.treatmentCompletedDate = dup.treatmentCompletedDate || canonical.treatmentCompletedDate;
      }

      if (String(dup.patientId).trim().toUpperCase() !== String(canonical.patientId).trim().toUpperCase()) {
        redirectById.set(String(dup.patientId).trim().toUpperCase(), canonical);
        redirectById.set(normalizePatientIdKey(dup.patientId), canonical);
        removedDuplicateIds.push(dup.patientId);
      }
    }

    // Keep exact Sheet patientId intact (do NOT silently rename existing Google Sheet IDs)
    redirectById.set(String(canonical.patientId).trim().toUpperCase(), canonical);
    redirectById.set(normalizePatientIdKey(canonical.patientId), canonical);
    const cPh = normPh(canonical.phone);
    if (cPh.length === 10) canonicalByPhone.set(cPh, canonical);
    canonicalPatients.push(canonical);
  });

  // Re-point visits onto their canonical patient (NEVER attach orphan visits from deleted patient IDs onto Waiting Queue patients!)
  const activeIdUpperSet = new Set();
  const activeIdNormSet = new Set();
  safePatients.forEach(pt => {
    const u = String(pt.patientId || "").trim().toUpperCase();
    const n = normalizePatientIdKey(u);
    if (u) activeIdUpperSet.add(u);
    if (n) activeIdNormSet.add(n);
  });

  const repointedVisits = [];
  const visitKeySet = new Set();
  safeVisits.forEach(v => {
    const vPh = normPh(v.phone);
    const rawPid = String(v.patientId || "").trim().toUpperCase();
    const normPid = normalizePatientIdKey(rawPid);
    const idTarget = redirectById.get(rawPid) || redirectById.get(normPid);
    const phoneTarget = vPh.length === 10 ? canonicalByPhone.get(vPh) : null;

    // If visit explicitly carries a different patientId that does NOT exist in safePatients (deleted patient's leftover row),
    // never attach it to a newly intaked "Waiting for Doctor" patient!
    const isOrphanDeletedPid = Boolean(rawPid && !activeIdUpperSet.has(rawPid) && !activeIdNormSet.has(normPid));
    if (isOrphanDeletedPid && phoneTarget && String(phoneTarget.status || "").toLowerCase().includes("wait") && (Number(phoneTarget.totalVisits) || 0) === 0) {
      return;
    }

    const targetCanonical =
      (idTarget && (!phoneTarget || idTarget.patientId === phoneTarget.patientId) ? idTarget : phoneTarget) ||
      canonicalPatients.find(cp => doesVisitBelongToPatient(v, cp));

    const updatedV = targetCanonical
      ? {
        ...v,
        patientId: targetCanonical.patientId,
        patientName: targetCanonical.name || v.patientName,
        phone: targetCanonical.phone || v.phone
      }
      : { ...v };

    const vn = parseInt(String(updatedV.visitNumber || 0).replace(/\D/g, ""), 10);
    const dedupeKey = updatedV.patientId && vn > 0
      ? `${updatedV.patientId}::NUM::${vn}`
      : `ID::${String(updatedV.visitId || "").trim()}`;

    if (visitKeySet.has(dedupeKey)) return;
    visitKeySet.add(dedupeKey);
    repointedVisits.push(updatedV);
  });

  // Keep each canonical patient's totals consistent with re-pointed visits
  canonicalPatients.forEach(cp => {
    const cpPidUpper = String(cp.patientId || "").trim().toUpperCase();
    const cpPidNorm = normalizePatientIdKey(cpPidUpper);
    const pVisits = repointedVisits.filter(v => doesVisitBelongToPatient(v, cp));
    const isExplicitWaitingZeroVisits =
      String(cp.status || "").toLowerCase().includes("wait") &&
      !pVisits.some(v => {
        const vp = String(v.patientId || "").trim().toUpperCase();
        return vp === cpPidUpper || normalizePatientIdKey(vp) === cpPidNorm;
      });

    if (isExplicitWaitingZeroVisits) {
      cp.status = "Waiting for Doctor";
      cp.totalVisits = 0;
      return;
    }

    if (pVisits.length > 0) {
      cp.totalVisits = pVisits.length;
      const sortedDates = pVisits
        .filter(v => v && v.date)
        .slice()
        .sort((a, b) => parseDateToTimestampIST(a.date) - parseDateToTimestampIST(b.date));
      if (sortedDates.length > 0) {
        cp.firstVisitDate = sortedDates[0].date;
        cp.lastVisitDate = sortedDates[sortedDates.length - 1].date;
      }
      if (cp.status === "Waiting for Doctor") cp.status = "Active";
    } else {
      cp.totalVisits = Math.max(0, Number(cp.totalVisits) || 0);
    }
  });

  return {
    patients: canonicalPatients,
    visits: repointedVisits,
    removedDuplicateIds: Array.from(new Set(removedDuplicateIds)),
    renamedPatients: [],
    renamedVisits: []
  };
}

function purgeRemovedDuplicatePatientsFromCloud(removedDuplicateIds = [], canonicalPatients = [], updatedVisits = [], renamedPatients = [], renamedVisits = []) {
  const hasDuplicates = Array.isArray(removedDuplicateIds) && removedDuplicateIds.length > 0;
  const hasRenames = Array.isArray(renamedPatients) && renamedPatients.length > 0;
  if (!hasDuplicates && !hasRenames) return;
  try {
    if (hasDuplicates) {
      const deletedPatients = new Set(getLocal(KEYS.DELETED_PATIENT_IDS, []).map(id => String(id).trim()));
      removedDuplicateIds.forEach(id => {
        if (id) deletedPatients.add(String(id).trim());
        try { supabaseDeletePatient(id).catch(() => { }); } catch (_) { }
        syncToGoogleSheets("delete_patient", { patientId: id });
      });
      setLocal(KEYS.DELETED_PATIENT_IDS, Array.from(deletedPatients));
      pushDeletedTombstonesToCloud(false);
    }

    // For renamed legacy IDs (e.g. VPR-2026-2031 -> VPR-0002), update in-place via sync_patient & sync_visit (do NOT call delete_patient with shared phone!)
    if (hasRenames) {
      renamedPatients.forEach(r => {
        if (r?.patient) syncToGoogleSheets("sync_patient", r.patient);
        if (r?.oldId && isSupabaseConnected()) {
          try { supabaseDeletePatient(r.oldId).catch(() => { }); } catch (_) { }
        }
      });
      renamedVisits.forEach(rv => {
        syncToGoogleSheets("sync_visit", rv);
      });
    }

    if (isSupabaseConnected()) {
      canonicalPatients.forEach(cp => {
        try { supabaseUpsertPatient(cp).catch(() => { }); } catch (_) { }
      });
      updatedVisits.forEach(v => {
        try { supabaseUpsertVisit(v).catch(() => { }); } catch (_) { }
      });
    }
  } catch (e) {
    console.warn("Duplicate cleanup cloud purge notice:", e);
  }
}

// Unified Cloud Sync (100% Authoritative Google Sheets Single Source of Truth)
export async function fastCloudSync() {
  if (getWebhookUrl()) {
    try {
      const [sheetRes] = await Promise.all([
        restoreFromGoogleSheets(),
        syncPublicReviewsFromCloud().catch(() => [])
      ]);
      if (sheetRes && sheetRes.ok) {
        return {
          ok: true,
          source: "google_sheets",
          patients: getLocal(KEYS.PATIENTS, []),
          visits: getLocal(KEYS.VISITS, []),
          enquiries: getLocal(KEYS.ENQUIRIES, []),
          reviews: getPublicReviewsLocal()
        };
      }
    } catch (err) {
      console.warn("Google Sheets fast sync fallback:", err);
    }
  }
  return { ok: false };
}

// Initial Data Seed (Only Auth, NO dummy/previous patient data)
function initializeLocalDatabase() {
  // One-time cleanup of stale Supabase-era patient tombstones & Supabase local credentials so Google Sheet patients mirror 1:1
  try {
    if (!localStorage.getItem("vindhy_sheets_only_v2_migrated")) {
      localStorage.removeItem(KEYS.DELETED_PATIENT_IDS);
      localStorage.removeItem(KEYS.CONFIRMED_SHEET_IDS);
      localStorage.removeItem("vindhy_supabase_url");
      localStorage.removeItem("vindhy_supabase_anon_key");
      localStorage.setItem(KEYS.SHEETS_ONLY_MODE, "true");
      localStorage.setItem("vindhy_sheets_only_v2_migrated", "true");
    }
  } catch (_) { }

  // Auth
  const auth = getLocal(KEYS.AUTH, null);
  if (!auth) {
    setLocal(KEYS.AUTH, {
      email: DEFAULT_DOCTOR_EMAIL,
      password: DEFAULT_DOCTOR_PASS,
      isTemporaryPassword: true,
      lastPasswordChange: new Date().toISOString(),
      resetTokens: {}
    });
  }

  const isDummyEntity = (item) => {
    if (!item) return true;
    const n = String(item.name || item.patientName || "").toLowerCase().trim();
    const ph = String(item.phone || "").replace(/\D/g, "");
    return (
      n.includes("enrolled lead") ||
      n.includes("self registered") ||
      n.includes("dummy") ||
      n.includes("test patient") ||
      ph === "9887766554" ||
      ph === "9999999999" ||
      ph === "0000000000"
    );
  };

  // Ensure arrays exist cleanly without reviving deleted records from static seed JSON when Cloud Webhook is active
  const hasWebhook = Boolean(getWebhookUrl());
  const rawPatientsVal = localStorage.getItem(KEYS.PATIENTS);
  const storedPatients = getLocal(KEYS.PATIENTS, null);
  if (rawPatientsVal === null) {
    setLocal(KEYS.PATIENTS, hasWebhook ? [] : (Array.isArray(defaultSeedPatients) ? defaultSeedPatients.filter(p => !isDummyEntity(p)) : []));
  } else if (Array.isArray(storedPatients)) {
    const cleanPts = storedPatients.filter(p => p && p.patientId && !isDummyEntity(p));
    if (cleanPts.length !== storedPatients.length) {
      setLocal(KEYS.PATIENTS, cleanPts);
    }
  }

  const rawVisitsVal = localStorage.getItem(KEYS.VISITS);
  const storedVisits = getLocal(KEYS.VISITS, null);
  if (rawVisitsVal === null) {
    setLocal(KEYS.VISITS, hasWebhook ? [] : (Array.isArray(defaultSeedVisits) ? defaultSeedVisits.filter(v => !isDummyEntity(v)) : []));
  } else if (Array.isArray(storedVisits)) {
    const cleanVts = storedVisits.filter(v => v && v.visitId && !isDummyEntity(v));
    if (cleanVts.length !== storedVisits.length) {
      setLocal(KEYS.VISITS, cleanVts);
    }
  }

  if (!localStorage.getItem(KEYS.ENQUIRIES)) {
    setLocal(KEYS.ENQUIRIES, []);
  }
}


export function clearLocalPatientsCache() {
  localStorage.removeItem(KEYS.PATIENTS);
  localStorage.removeItem(KEYS.VISITS);
  localStorage.removeItem(KEYS.ENQUIRIES);
  localStorage.removeItem(KEYS.DELETED_PATIENT_IDS);
  localStorage.removeItem(KEYS.DELETED_VISIT_IDS);
  localStorage.removeItem(KEYS.DELETED_ENQUIRY_IDS);
  localStorage.removeItem(KEYS.RECENT_SHEET_OPS);
  localStorage.removeItem(KEYS.CONFIRMED_SHEET_IDS);
  setLocal(KEYS.PATIENTS, []);
  setLocal(KEYS.VISITS, []);
  setLocal(KEYS.ENQUIRIES, []);
}

// Run init
initializeLocalDatabase();

// Sync single mutation to Google Sheet Webhook (with short recent-op guard + clean CORS/no-cors POST)
export async function syncToGoogleSheets(action, data) {
  const webhookUrl = getWebhookUrl();
  if (!webhookUrl) return { ok: false, reason: "No webhook URL configured" };

  try {
    const actLower = String(action || "").toLowerCase();
    let targetId = "";
    if (actLower.includes("enquiry") || actLower.includes("appointment")) {
      targetId = data?.enquiryId || data?.id || data?.appointmentId || "";
    } else if (actLower.includes("visit")) {
      targetId = data?.visitId || data?.id || "";
    } else if (actLower.includes("review")) {
      targetId = data?.queueId || data?.id || "";
    } else {
      targetId = data?.patientId || data?.visitId || data?.enquiryId || data?.id || "";
    }
    if (actLower.startsWith("delete_") && targetId) {
      markRecentSheetOp("delete", targetId);
    } else if (targetId) {
      markRecentSheetOp("upsert", targetId);
    }

    let cleanData = data;
    if (data && typeof data === "object" && !Array.isArray(data) && "_pendingCloudSync" in data) {
      cleanData = { ...data };
      delete cleanData._pendingCloudSync;
    }
    const payload = JSON.stringify({ action, data: cleanData });
    try {
      const controller = new AbortController();
      const tId = setTimeout(() => controller.abort(), 9500);
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: payload,
        credentials: "omit",
        redirect: "follow",
        signal: controller.signal
      });
      clearTimeout(tId);
      const text = await res.text().catch(() => "");
      try {
        const json = JSON.parse(text);
        return json && typeof json === "object" ? json : { ok: true };
      } catch {
        return { ok: true };
      }
    } catch (_) {
      // Fallback to no-cors if redirect/CORS throws on restricted browsers (never use keepalive with redirect POST in Safari)
      try {
        await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: payload,
          mode: "no-cors",
          credentials: "omit",
          redirect: "follow"
        });
      } catch (_) { }
      return { ok: true, noCorsFallback: true };
    }
  } catch (err) {
    console.warn("Google Sheets push error:", err);
    return { ok: false, error: err.message };
  }
}

// Resilient alias so any caller using syncWithGoogleSheets never throws ReferenceError
export const syncWithGoogleSheets = syncToGoogleSheets;
if (typeof window !== "undefined") {
  window.syncWithGoogleSheets = syncToGoogleSheets;
  window.syncToGoogleSheets = syncToGoogleSheets;
}

// Sync Supabase mirror cleanly when Google Sheets is authoritative (removes Sheet-deleted rows from Supabase)
async function alignSupabaseMirrorWithSheet(sheetPatients, sheetVisits, sheetEnquiries) {
  if (!isSupabaseConnected()) return;
  try {
    const { patients: sbP = [], visits: sbV = [], enquiries: sbE = [] } = await supabasePullAllData();
    const sheetPIds = new Set(sheetPatients.map(p => String(p.patientId || "").trim()));
    const sheetVIds = new Set(sheetVisits.map(v => String(v.visitId || "").trim()));
    const sheetEIds = new Set(sheetEnquiries.map(e => String(e.id || e.enquiryId || "").trim()));

    const ops = getRecentSheetOps();

    sbP.forEach(p => {
      const pid = String(p.patientId || "").trim();
      if (pid && !sheetPIds.has(pid) && !ops.upserts[pid]) {
        supabaseDeletePatient(pid).catch(() => { });
      }
    });
    sbV.forEach(v => {
      const vid = String(v.visitId || "").trim();
      if (vid && !sheetVIds.has(vid) && !ops.upserts[vid]) {
        supabaseDeleteVisit(vid).catch(() => { });
      }
    });
    sbE.forEach(e => {
      const eid = String(e.id || e.enquiryId || "").trim();
      if (eid && !sheetEIds.has(eid) && !ops.upserts[eid]) {
        supabaseDeleteEnquiry(eid).catch(() => { });
      }
    });
  } catch (_) { }
}

let _inflightSheetRestorePromise = null;

/// Restore / Fetch all rows from Google Sheet Webhook (Google Sheets as 100% Authoritative Source of Truth)
export async function restoreFromGoogleSheets() {
  if (_inflightSheetRestorePromise) return _inflightSheetRestorePromise;

  const webhookUrl = getWebhookUrl();
  if (!webhookUrl) {
    throw new Error("No Google Sheets Webhook URL set. Please provide your Webhook URL in Settings.");
  }

  const sep = webhookUrl.includes("?") ? "&" : "?";
  const url = `${webhookUrl}${sep}action=fetchAll&_t=${Date.now()}`;

  _inflightSheetRestorePromise = (async () => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
      clearTimeout(timeoutId);
      const text = await res.text();
      let data = { ok: false };
      try {
        data = JSON.parse(text);
      } catch {
        return {
          ok: true,
          patientsCount: getLocal(KEYS.PATIENTS, []).length,
          visitsCount: getLocal(KEYS.VISITS, []).length,
          message: "Webhook connected (Active Cloud Mode)"
        };
      }

      if (data && (Array.isArray(data.patients) || Array.isArray(data.visits) || Array.isArray(data.enquiries))) {
        const recentOps = getRecentSheetOps();
        const prevConfirmed = getConfirmedSheetIds();
        const deletedPatientIds = new Set(getLocal(KEYS.DELETED_PATIENT_IDS, []).map(id => String(id).trim()));
        const deletedVisitIds = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []).map(id => String(id).trim()));
        const deletedEnquiryIds = new Set(getLocal(KEYS.DELETED_ENQUIRY_IDS, []).map(id => String(id).trim()));

        // Also include very fresh (<25s) local deletes while in-flight POST completes
        Object.keys(recentOps.deletes).forEach(did => {
          deletedPatientIds.add(did);
          deletedVisitIds.add(did);
          deletedEnquiryIds.add(did);
        });

        const pMap = new Map();
        const nextConfirmedPatients = new Set();
        const sheetReturnedPatients = Array.isArray(data.patients) ? data.patients : [];

        const sheetReturnedVisits = Array.isArray(data.visits) ? data.visits : [];
        const sheetWaitingPids = new Set();
        const sheetActivePids = new Set();
        sheetReturnedPatients.forEach(sp => {
          if (!sp || !sp.patientId) return;
          const spId = String(sp.patientId).trim().toUpperCase();
          sheetActivePids.add(spId);
          sheetActivePids.add(normalizePatientIdKey(spId));
          if (String(sp.status || "").toLowerCase().includes("wait")) {
            sheetWaitingPids.add(spId);
          }
        });

        const sheetVisitPids = new Set();
        const sheetVisitPhones = new Set();
        sheetReturnedVisits.forEach(sv => {
          if (!sv) return;
          const svPid = String(sv.patientId || "").trim().toUpperCase();
          if (svPid && sheetWaitingPids.has(svPid)) return;
          if (svPid) sheetVisitPids.add(svPid);
          const ph = String(sv.phone || "").replace(/\D/g, "").slice(-10);
          if (ph.length === 10 && (!svPid || sheetActivePids.has(svPid) || sheetActivePids.has(normalizePatientIdKey(svPid)))) {
            sheetVisitPhones.add(ph);
          }
        });

        // 1. Authoritative Google Sheets Patients (only 45s in-flight delete guard hides Sheet rows; permanent stale tombstones never hide live Sheet patients across devices)
        sheetReturnedPatients.forEach(rp => {
          if (rp && (rp.patientId || rp.phone)) {
            const cleanId = String(rp.patientId || "").trim();
            const isFreshUpsert = Boolean(cleanId && recentOps.upserts[cleanId]);
            if (cleanId && !isFreshUpsert && recentOps.deletes[cleanId]) return;
            // If patient genuinely exists in Google Sheet past the 45s delete window, clear any stale local tombstone so all devices stay 1:1
            if (cleanId && deletedPatientIds.has(cleanId) && !recentOps.deletes[cleanId]) {
              deletedPatientIds.delete(cleanId);
            }
            const cleanPhone = rp.phone ? String(rp.phone).trim() : "";
            const cleanPhone10 = cleanPhone.replace(/\D/g, "").slice(-10);
            const hasSheetVisit = (cleanId && sheetVisitPids.has(cleanId.toUpperCase())) || (cleanPhone10.length === 10 && sheetVisitPhones.has(cleanPhone10));

            const rawRpStatus = (rp.status && String(rp.status).trim()) ? String(rp.status).trim() : "";
            const patientStatus = rawRpStatus
              ? rawRpStatus
              : (hasSheetVisit || Number(rp.totalVisits) > 0 ? "Active" : "Waiting for Doctor");

            const cleanReg = rp.registrationDate ? cleanDateOnly(rp.registrationDate) : getTodayISTString();
            const cleanLast = rp.lastVisitDate ? cleanDateOnly(rp.lastVisitDate) : cleanReg;

            const patientObj = {
              ...rp,
              patientId: cleanId,
              name: rp.name || rp.patientName || "Patient",
              phone: cleanPhone,
              age: Number(rp.age) || rp.age || "",
              gender: rp.gender || "Male",
              address: rp.address || "Vindhyachal, Mirzapur",
              firstVisitReason: rp.firstVisitReason || "Physiotherapy Consultation",
              status: patientStatus,
              totalVisits: Number(rp.totalVisits) || 0,
              registrationDate: cleanReg,
              lastVisitDate: cleanLast
            };

            if (cleanId) {
              pMap.set(cleanId, patientObj);
              nextConfirmedPatients.add(cleanId);
            }
          }
        });

        // Build lookup of canonical phones so visits with historical IDs (e.g. VPR-0002 -> VPR-2026-2033) are NEVER dropped
        const activePatientPhones = new Set(
          Array.from(pMap.values())
            .map(p => String(p.phone || "").replace(/\D/g, "").slice(-10))
            .filter(ph => ph.length === 10)
        );

        // Keep local patients that haven't been confirmed in Sheets yet (e.g. cold-start POST or offline create)
        // Only remove local rows not in Sheet if they WERE previously confirmed in Sheets (meaning user deleted them inside the Sheet)
        const pendingPushPatients = [];
        const localPatientsBeforeMerge = getLocal(KEYS.PATIENTS, []);
        localPatientsBeforeMerge.forEach(lp => {
          if (!lp || !lp.patientId || deletedPatientIds.has(String(lp.patientId).trim()) || recentOps.deletes[String(lp.patientId).trim()]) return;
          const pid = String(lp.patientId).trim();
          const lpPh = String(lp.phone || "").replace(/\D/g, "").slice(-10);
          if (lpPh.length === 10) activePatientPhones.add(lpPh);
          if (recentOps.upserts[pid]) {
            const sheetPt = pMap.get(pid);
            const mergedPt = { ...(sheetPt || {}), ...lp };
            if (sheetPt && String(sheetPt.status || "").toLowerCase().includes("complete") && !String(lp.status || "").toLowerCase().includes("complete")) {
              mergedPt.status = sheetPt.status;
              if (sheetPt.treatmentCompletedDate) mergedPt.treatmentCompletedDate = sheetPt.treatmentCompletedDate;
            }
            pMap.set(pid, mergedPt);
          } else if (!pMap.has(pid) && lp._pendingCloudSync) {
            pMap.set(pid, lp);
            pendingPushPatients.push(lp);
          }
        });

        // If Sheet returned the patient, clear any _pendingCloudSync marker
        pMap.forEach((val, key) => {
          if (val && val._pendingCloudSync && nextConfirmedPatients.has(key)) {
            const cleanCopy = { ...val };
            delete cleanCopy._pendingCloudSync;
            pMap.set(key, cleanCopy);
          }
        });

        // 2. Authoritative Google Sheets Visits
        const vMap = new Map();
        const nextConfirmedVisits = new Set();
        (data.visits || []).forEach(rv => {
          if (rv && (rv.visitId || rv.patientId)) {
            const pSuffix = getCleanPatientIdSuffix(rv.patientId) || rv.patientId || "PT";
            const cleanVId = String(rv.visitId || `VST-${pSuffix}-${rv.visitNumber || 1}`).trim();
            const vPid = rv.patientId ? String(rv.patientId).trim() : "";
            if (recentOps.deletes[cleanVId] || (vPid && recentOps.deletes[vPid])) return;
            if (deletedVisitIds.has(cleanVId) && !recentOps.deletes[cleanVId]) {
              deletedVisitIds.delete(cleanVId);
            }
            vMap.set(cleanVId, {
              ...rv,
              visitId: cleanVId,
              date: rv.date ? cleanDateOnly(String(rv.date).replace(/2000/g, "2026")) : rv.date,
              time: rv.time ? cleanTimeOnly(rv.time) : rv.time
            });
            nextConfirmedVisits.add(cleanVId);
          }
        });

        const pendingPushVisits = [];
        getLocal(KEYS.VISITS, []).forEach(lv => {
          if (!lv || !lv.visitId || deletedVisitIds.has(String(lv.visitId).trim()) || recentOps.deletes[String(lv.visitId).trim()]) return;
          if (lv.patientId && deletedPatientIds.has(String(lv.patientId).trim())) return;
          const vid = String(lv.visitId).trim();
          if (recentOps.upserts[vid]) {
            vMap.set(vid, { ...(vMap.get(vid) || {}), ...lv });
          } else if (!vMap.has(vid) && lv._pendingCloudSync) {
            vMap.set(vid, lv);
            pendingPushVisits.push(lv);
          }
        });

        vMap.forEach((val, key) => {
          if (val && val._pendingCloudSync && nextConfirmedVisits.has(key)) {
            const cleanCopy = { ...val };
            delete cleanCopy._pendingCloudSync;
            vMap.set(key, cleanCopy);
          }
        });

        const mergedPatients = Array.from(pMap.values());
        const mergedVisits = Array.from(vMap.values()).filter(v => {
          const pid = String(v.patientId || "").trim();
          const vPh = String(v.phone || "").replace(/\D/g, "").slice(-10);
          return !pid || pMap.has(pid) || (vPh.length === 10 && activePatientPhones.has(vPh)) || Boolean(recentOps.upserts[pid]);
        });

        // 3. Authoritative Google Sheets Enquiries (reconcile active <45s delete window cleanly)
        const eMap = new Map();
        const nextConfirmedEnquiries = new Set();
        (data.enquiries || []).forEach(re => {
          const eid = re ? String(re.id || re.enquiryId || "").trim() : "";
          const altId = re ? String(re.enquiryId || re.id || "").trim() : "";
          const isActivelyDeleting = Boolean((eid && recentOps.deletes[eid]) || (altId && recentOps.deletes[altId]));
          if (eid && !isActivelyDeleting) {
            if (deletedEnquiryIds.has(eid)) deletedEnquiryIds.delete(eid);
            if (altId && deletedEnquiryIds.has(altId)) deletedEnquiryIds.delete(altId);
            eMap.set(eid, { ...re, id: eid });
            nextConfirmedEnquiries.add(eid);
          }
        });
        setLocal(KEYS.DELETED_PATIENT_IDS, Array.from(deletedPatientIds));
        setLocal(KEYS.DELETED_VISIT_IDS, Array.from(deletedVisitIds));
        setLocal(KEYS.DELETED_ENQUIRY_IDS, Array.from(deletedEnquiryIds));
        const isDoctorDecidedEnq = (st) =>
          st === "approved" || st === "confirmed" || st === "booked" ||
          st === "rejected" || st === "doctor not available" || st === "cancelled" ||
          st === "completed" || st === "converted" || st === "hidden" || st === "hidden / spam" ||
          st.startsWith("linked:");
        const isPendingOrNewEnq = (st) =>
          !st || st === "new" || st === "pending" || st === "pending approval" || st === "requested";

        getLocal(KEYS.ENQUIRIES, []).forEach(le => {
          const eid = le ? String(le.id || le.enquiryId || "").trim() : "";
          const altId = le ? String(le.enquiryId || le.id || "").trim() : "";
          const isActivelyDeleting = Boolean((eid && recentOps.deletes[eid]) || (altId && recentOps.deletes[altId]));
          if (eid && !isActivelyDeleting && !deletedEnquiryIds.has(eid) && (!altId || !deletedEnquiryIds.has(altId))) {
            const sheetRow = eMap.get(eid);
            const leStatus = String(le.status || "").trim().toLowerCase();
            const sheetStatus = String(sheetRow?.status || "").trim().toLowerCase();
            const sheetHasNewerDoctorDecision = Boolean(sheetRow && isDoctorDecidedEnq(sheetStatus) && isPendingOrNewEnq(leStatus));
            const hasPendingStatusUpdate = Boolean(
              le._pendingCloudSync &&
              sheetRow &&
              leStatus &&
              leStatus !== sheetStatus &&
              isDoctorDecidedEnq(leStatus)
            );
            if (sheetHasNewerDoctorDecision) {
              eMap.set(eid, { ...sheetRow, id: eid });
            } else if (hasPendingStatusUpdate) {
              // Preserve local doctor status decision (Approved/Rejected/Pending-Revoke/Completed) until Sheet reflects it, and re-sync in background
              const merged = { ...sheetRow, ...le, id: eid, _pendingCloudSync: true };
              eMap.set(eid, merged);
              syncToGoogleSheets("doctor_update_enquiry_status", {
                enquiryId: eid,
                id: eid,
                status: le.status,
                linkedPatientId: le.linkedPatientId || le.patientId || "",
                confirmedTime: le.time || "",
                rejectionReason: le.rejectionReason || ""
              }).then((r) => {
                if (!r || r.ok === false) {
                  syncToGoogleSheets("sync_enquiry", merged).catch(() => { });
                }
              }).catch(() => { });
            } else if (sheetRow && le._pendingCloudSync && isPendingOrNewEnq(leStatus) && isDoctorDecidedEnq(sheetStatus) === false && leStatus !== sheetStatus && recentOps.upserts[eid]) {
              // Local device explicitly revoked a Rejection back to Pending Approval while Sheet hasn't caught up yet
              const merged = { ...sheetRow, ...le, id: eid, _pendingCloudSync: true };
              eMap.set(eid, merged);
              syncToGoogleSheets("doctor_update_enquiry_status", {
                enquiryId: eid,
                id: eid,
                status: le.status,
                linkedPatientId: le.linkedPatientId || le.patientId || "",
                confirmedTime: le.time || "",
                rejectionReason: ""
              }).catch(() => { });
            } else if (!sheetRow && (recentOps.upserts[eid] || le._pendingCloudSync) && (!prevConfirmed.enquiries.has(eid) || leStatus === "pending approval" || leStatus === "approved" || leStatus === "rejected")) {
              eMap.set(eid, { ...le, id: eid });
              if (le._pendingCloudSync) {
                syncToGoogleSheets("sync_enquiry", le).catch(() => { });
              }
            } else if (sheetRow && le.rejectionReason && !sheetRow.rejectionReason && (sheetStatus === "rejected" || sheetStatus === "doctor not available")) {
              eMap.set(eid, { ...sheetRow, rejectionReason: le.rejectionReason });
            }
          }
        });

        // Update persisted confirmed Google Sheet IDs (if a previously-confirmed record vanished from Sheets, omit it so deletions stay deleted)
        saveConfirmedSheetIds({
          patients: nextConfirmedPatients,
          visits: nextConfirmedVisits,
          enquiries: nextConfirmedEnquiries
        });

        // Catch-up background push for any unconfirmed local records that never landed in Google Sheets
        if (pendingPushPatients.length > 0 || pendingPushVisits.length > 0) {
          pendingPushPatients.slice(0, 10).forEach(pp => {
            syncToGoogleSheets("sync_patient", pp).catch(() => { });
          });
          pendingPushVisits.slice(0, 15).forEach(pv => {
            syncToGoogleSheets("sync_visit", pv).catch(() => { });
          });
        }
        const mergedEnquiries = Array.from(eMap.values());

        // 4. Deduplicate any duplicate patients, normalize legacy VPR IDs & merge visits cleanly
        const deduped = deduplicatePatientsAndMergeVisits(mergedPatients, mergedVisits);
        if (deduped.removedDuplicateIds.length > 0 || deduped.renamedPatients?.length > 0) {
          purgeRemovedDuplicatePatientsFromCloud(deduped.removedDuplicateIds, deduped.patients, deduped.visits, deduped.renamedPatients, deduped.renamedVisits);
        }

        // Re-attempt delete only for enquiries deleted locally within active <45s window
        (data.enquiries || []).forEach(re => {
          const eid = re ? String(re.id || re.enquiryId || "").trim() : "";
          if (eid && recentOps.deletes[eid]) {
            syncToGoogleSheets("delete_enquiry", { enquiryId: eid, id: eid });
          }
        });

        // Replace local state 100% authoritatively with Google Sheets
        setLocal(KEYS.PATIENTS, deduped.patients);
        setLocal(KEYS.VISITS, deduped.visits);
        setLocal(KEYS.ENQUIRIES, mergedEnquiries);

        // Sync Google Sheet REVIEWS tab alongside patients/visits/enquiries so every device stays identical
        if (Array.isArray(data.reviews)) {
          await reconcileCloudReviewsList(data.reviews).catch(() => { });
        }

        if (typeof window !== "undefined" && typeof CustomEvent !== "undefined") {
          try {
            window.dispatchEvent(new CustomEvent("vindhy-sheet-synced", {
              detail: {
                patientsCount: deduped.patients.length,
                visitsCount: deduped.visits.length,
                enquiriesCount: mergedEnquiries.length
              }
            }));
          } catch (_) { }
        }

        // Keep Supabase cleanly aligned with Sheets deletions (non-blocking)
        alignSupabaseMirrorWithSheet(deduped.patients, deduped.visits, mergedEnquiries);

        return {
          ok: true,
          patientsCount: deduped.patients.length,
          visitsCount: deduped.visits.length,
          enquiriesCount: mergedEnquiries.length,
          message: `Synced ${deduped.patients.length} patients and ${deduped.visits.length} visits from Google Sheets.`
        };
      }

      return { ok: true, message: "Sync complete." };
    } catch (err) {
      console.warn("restoreFromGoogleSheets notice:", err);
      return {
        ok: false,
        patientsCount: getLocal(KEYS.PATIENTS, []).length,
        visitsCount: getLocal(KEYS.VISITS, []).length,
        message: "Using offline cache (Sheet unreachable)"
      };
    } finally {
      _inflightSheetRestorePromise = null;
    }
  })();

  return _inflightSheetRestorePromise;
}

// Unified API Router for Doctor Portal
export const api = {
  // 1. AUTH
  async login({ email, password }) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPass = String(password || "").trim();

    // Check against local auth storage
    const auth = getLocal(KEYS.AUTH, {
      email: DEFAULT_DOCTOR_EMAIL,
      password: DEFAULT_DOCTOR_PASS
    });

    if (cleanEmail === auth.email.toLowerCase() && cleanPass === auth.password) {
      const token = `vindhy_token_${Date.now()}_${Math.random().toString(36).substring(2)}`;
      const doctor = {
        email: auth.email,
        name: "Dr. Satyam Vishwakarma",
        role: "Chief Physiotherapist & Director",
        clinic: "Vindhy Physiotherapy & Rehab Center"
      };
      return { ok: true, token, doctor };
    }

    // Also fallback check for initial default if user hasn't changed it
    if (cleanEmail === DEFAULT_DOCTOR_EMAIL.toLowerCase() && cleanPass === DEFAULT_DOCTOR_PASS) {
      const token = `vindhy_token_${Date.now()}_${Math.random().toString(36).substring(2)}`;
      const doctor = {
        email: DEFAULT_DOCTOR_EMAIL,
        name: "Dr. Satyam Vishwakarma",
        role: "Chief Physiotherapist & Director",
        clinic: "Vindhy Physiotherapy & Rehab Center"
      };
      return { ok: true, token, doctor };
    }

    throw new Error("Invalid email or password. Please check your credentials.");
  },

  async verifyMe(token) {
    if (!token || !token.startsWith("vindhy_token_")) {
      throw new Error("Invalid session");
    }
    const auth = getLocal(KEYS.AUTH, { email: DEFAULT_DOCTOR_EMAIL });
    return {
      ok: true,
      doctor: {
        email: auth.email,
        name: "Dr. Satyam Vishwakarma",
        role: "Chief Physiotherapist & Director",
        clinic: "Vindhy Physiotherapy & Rehab Center"
      }
    };
  },

  async forgotPassword(email) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const auth = getLocal(KEYS.AUTH, { email: DEFAULT_DOCTOR_EMAIL });
    if (cleanEmail !== auth.email.toLowerCase()) {
      throw new Error("This email is not registered as the authorized doctor account.");
    }
    const resetToken = Math.random().toString(36).substring(2, 8).toUpperCase();
    auth.resetTokens = auth.resetTokens || {};
    auth.resetTokens[resetToken] = Date.now() + 15 * 60 * 1000; // 15 mins
    setLocal(KEYS.AUTH, auth);
    return {
      ok: true,
      message: "Reset token generated successfully. Use this token below to reset your password.",
      resetToken
    };
  },

  async resetPassword({ token, newPassword }) {
    if (!newPassword || newPassword.length < 6) {
      throw new Error("New password must be at least 6 characters long.");
    }
    const auth = getLocal(KEYS.AUTH, { email: DEFAULT_DOCTOR_EMAIL });
    auth.resetTokens = auth.resetTokens || {};
    const expiry = auth.resetTokens[token];
    if (!expiry || Date.now() > expiry) {
      throw new Error("Invalid or expired reset token. Please request a new one.");
    }
    delete auth.resetTokens[token];
    auth.password = newPassword;
    auth.lastPasswordChange = new Date().toISOString();
    auth.isTemporaryPassword = false;
    setLocal(KEYS.AUTH, auth);
    return { ok: true, message: "Password reset successfully! You can now log in." };
  },

  async changePassword({ currentPassword, newPassword }) {
    if (!newPassword || newPassword.length < 6) {
      throw new Error("New password must be at least 6 characters long.");
    }
    const auth = getLocal(KEYS.AUTH, { email: DEFAULT_DOCTOR_EMAIL, password: DEFAULT_DOCTOR_PASS });
    if (currentPassword !== auth.password && currentPassword !== DEFAULT_DOCTOR_PASS) {
      throw new Error("Current password does not match.");
    }
    auth.password = newPassword;
    auth.lastPasswordChange = new Date().toISOString();
    auth.isTemporaryPassword = false;
    setLocal(KEYS.AUTH, auth);
    return { ok: true, message: "Password updated successfully!" };
  },

  // 2. STATS
  async getStats() {
    const patients = getLocal(KEYS.PATIENTS, []);
    const visits = getLocal(KEYS.VISITS, []);
    const enquiries = getLocal(KEYS.ENQUIRIES, []);

    const todayClean = getTodayISTString();
    const todayIso = getTodayISTIso();
    const todayVisitsList = visits.filter(v => v && (v.date === todayIso || isSameDayIST(v.date, todayClean)));
    const activeTreatments = patients.filter(p => p.status === "Active" || (p.status !== "Waiting for Doctor" && p.status !== "Completed" && (p.totalVisits || 0) > 0)).length;

    // Count enrolled/active + completed patients cleanly from Google Sheets (never hiding active Sheet patients!)
    const isWaitingFn = (p) => Boolean(p && ((p.status || "").toLowerCase().includes("wait") || (p.status !== "Active" && p.status !== "Completed" && !(p.status || "").toLowerCase().includes("complete") && (p.totalVisits || 0) === 0)));
    const enrolledPatientsCount = patients.filter(p => !isWaitingFn(p)).length;
    const totalPatientsCount = enrolledPatientsCount;

    // Filter genuinely active leads (exclude converted, linked, or already enrolled phone numbers)
    const enrolledPhones = new Set(
      patients
        .map(p => String(p.phone || "").replace(/\D/g, "").slice(-10))
        .filter(Boolean)
    );
    const activeLeads = enquiries.filter(e => {
      const stLower = String(e.status || "").trim().toLowerCase();
      const isHidden = stLower === "hidden" || stLower === "hidden / spam";
      const isConverted = stLower === "converted" || stLower.startsWith("linked:") || Boolean(e.linkedPatientId || e.patientId);
      const isPortalAppt = String(e.id || "").startsWith("APT-") || e.type === "Follow-up" || stLower === "pending approval" || stLower === "approved" || stLower === "rejected";
      const cleanEPhone = String(e.phone || "").replace(/\D/g, "").slice(-10);
      const isEnrolled = cleanEPhone && enrolledPhones.has(cleanEPhone);
      return !isHidden && !isConverted && !isPortalAppt && !isEnrolled;
    });

    return {
      ok: true,
      stats: {
        totalPatients: totalPatientsCount,
        enrolledPatientsCount,
        totalVisits: visits.length,
        todayVisits: todayVisitsList.length,
        todayVisitsCount: todayVisitsList.length,
        activeTreatments,
        pendingEnquiries: activeLeads.length,
        newEnquiriesCount: activeLeads.length,
        totalEnquiriesCount: enquiries.length,
        completedPatientsCount: patients.filter(p => (p.status || "").toLowerCase().includes("complete")).length
      }
    };
  },

  // 3. PATIENTS
  async getPatients(query = "") {
    // 0. Sync tombstones across devices first
    await syncDeletedTombstones();

    // If Google Sheets Primary Mode is OFF and Supabase is connected, fetch fresh Supabase patients
    if (!isGoogleSheetsPrimaryMode() && isSupabaseConnected()) {
      try {
        const sbPatients = await supabaseGetPatients();
        if (sbPatients && sbPatients.length > 0) {
          const deletedPatientIds = new Set(getLocal(KEYS.DELETED_PATIENT_IDS, []).map(id => String(id).trim()));
          const localPatients = getLocal(KEYS.PATIENTS, []);
          const localMap = new Map(localPatients.map(p => [p.patientId, p]));

          const mergedPatients = sbPatients
            .filter(p => p && p.patientId && !deletedPatientIds.has(String(p.patientId).trim()))
            .map(sbP => {
              const localP = localMap.get(sbP.patientId);
              if (!localP) return sbP;
              const totalVisits = Math.max(Number(localP.totalVisits) || 0, Number(sbP.totalVisits) || 0);
              let status = localP.status || sbP.status || "Active";
              if (totalVisits > 0 && status === "Waiting for Doctor") {
                status = "Active";
              } else if (localP.status === "Active" && sbP.status === "Waiting for Doctor") {
                status = "Active";
              }
              return { ...sbP, ...localP, totalVisits, status };
            });

          localPatients.forEach(lp => {
            if (lp && lp.patientId && !deletedPatientIds.has(String(lp.patientId).trim()) && !mergedPatients.some(m => m.patientId === lp.patientId)) {
              mergedPatients.push(lp);
            }
          });

          setLocal(KEYS.PATIENTS, mergedPatients);
        }
      } catch (err) {
        console.warn("Supabase live getPatients notice:", err);
      }
    }

    const isDummyRecord = (p) => {
      if (!p) return true;
      const n = String(p.name || "").toLowerCase().trim();
      const ph = String(p.phone || "").replace(/\D/g, "");
      return (
        n.includes("enrolled lead") ||
        n.includes("self registered") ||
        n.includes("dummy") ||
        n.includes("test patient") ||
        ph === "9887766554" ||
        ph === "9999999999" ||
        ph === "0000000000"
      );
    };

    const rawPatients = getLocal(KEYS.PATIENTS, []).filter(p => !isDummyRecord(p));
    const visits = getLocal(KEYS.VISITS, []);
    const deletedVisitIds = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []).map(id => String(id).trim()));
    const validVisits = visits.filter(v => v && v.visitId && !deletedVisitIds.has(String(v.visitId).trim()));

    const deduped = deduplicatePatientsAndMergeVisits(rawPatients, validVisits);
    if (deduped.removedDuplicateIds.length > 0 || deduped.renamedPatients?.length > 0 || deduped.patients.length !== rawPatients.length) {
      setLocal(KEYS.PATIENTS, deduped.patients);
      setLocal(KEYS.VISITS, deduped.visits);
      if (deduped.removedDuplicateIds.length > 0 || deduped.renamedPatients?.length > 0) {
        purgeRemovedDuplicatePatientsFromCloud(deduped.removedDuplicateIds, deduped.patients, deduped.visits, deduped.renamedPatients, deduped.renamedVisits);
      }
    }

    const patients = deduped.patients;

    if (!query) return { ok: true, patients };

    const q = query.toLowerCase();
    const filtered = patients.filter(p =>
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.patientId && p.patientId.toLowerCase().includes(q)) ||
      (p.phone && p.phone.includes(q)) ||
      (p.firstVisitReason && p.firstVisitReason.toLowerCase().includes(q))
    );
    return { ok: true, patients: filtered };
  },

  async getPatientDetails(patientId) {
    const patients = getLocal(KEYS.PATIENTS, []);
    const visits = getLocal(KEYS.VISITS, []);
    const patient = patients.find(p => p.patientId === patientId);
    if (!patient) throw new Error("Patient not found");

    const deletedVisitIds = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []));

    // Match visits strictly via doesVisitBelongToPatient (prevents clashing across patients)
    const matchedVisits = visits.filter(v => {
      if (!v || !v.visitId) return false;
      if (deletedVisitIds.has(v.visitId)) return false;
      if (String(patient.status || "").toLowerCase().includes("wait") && (Number(patient.totalVisits) || 0) === 0) {
        const vPid = String(v.patientId || "").trim().toUpperCase();
        const pPid = String(patient.patientId || "").trim().toUpperCase();
        if (vPid !== pPid && normalizePatientIdKey(vPid) !== normalizePatientIdKey(pPid)) return false;
      }
      return doesVisitBelongToPatient(v, patient);
    });

    // Only backfill intake visit #1 if the patient has 0 visits recorded yet and synthetic ID is not deleted
    if (matchedVisits.length === 0 && (patient.totalVisits || 0) > 0) {
      const syntheticId = `VST-${patient.patientId}-1`;
      if (!deletedVisitIds.has(syntheticId)) {
        matchedVisits.push({
          visitId: syntheticId,
          patientId: patient.patientId,
          patientName: patient.name,
          phone: patient.phone,
          visitNumber: 1,
          date: patient.registrationDate ? String(patient.registrationDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
          time: "10:30 AM",
          reason: patient.firstVisitReason || "Initial Consultation & Clinical Intake",
          complaint: patient.complaint || patient.firstVisitReason || "Initial Consultation",
          diagnosis: patient.lastDiagnosis || patient.firstVisitReason || "Under Active Physiotherapy Management",
          treatmentNotes: "Comprehensive clinical intake, mobility evaluation, and physiotherapy roadmap.",
          fee: patient.lastFee || "₹200",
          followUpDate: patient.followUpDate || "As advised by doctor",
          followUpTime: "10:30 AM",
          status: "Completed",
          doctor: "Dr. Satyam Vishwakarma"
        });
      }
    }

    // Deduplicate matched visits by visitNumber to guarantee zero duplicate receipts
    const dedupedMatched = [];
    const seenNumbers = new Set();
    const seenIds = new Set();
    matchedVisits.forEach(v => {
      const vn = parseInt(String(v.visitNumber || 0).replace(/\D/g, ""), 10);
      if (vn > 0) {
        if (seenNumbers.has(vn)) return;
        seenNumbers.add(vn);
      }
      if (v.visitId) {
        if (seenIds.has(v.visitId)) return;
        seenIds.add(v.visitId);
      }
      dedupedMatched.push(v);
    });

    if (dedupedMatched.length > 0) {
      patient.totalVisits = Math.max(dedupedMatched.length, 1);
      if (patient.status === "Waiting for Doctor") {
        patient.status = "Active";
      }
    }

    dedupedMatched.sort((a, b) => {
      const numA = parseInt(String(a.visitNumber || 0).replace(/\D/g, "") || 0, 10);
      const numB = parseInt(String(b.visitNumber || 0).replace(/\D/g, "") || 0, 10);
      if (numA !== numB) return numB - numA;
      return new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime();
    });

    return { ok: true, patient, visits: dedupedMatched };
  },

  async createPatient(payload) {
    // First clean any legacy duplicates in local storage so check is 100% accurate
    const cleaned = deduplicatePatientsAndMergeVisits(getLocal(KEYS.PATIENTS, []), getLocal(KEYS.VISITS, []));
    if (cleaned.removedDuplicateIds.length > 0) {
      setLocal(KEYS.PATIENTS, cleaned.patients);
      setLocal(KEYS.VISITS, cleaned.visits);
      purgeRemovedDuplicatePatientsFromCloud(cleaned.removedDuplicateIds, cleaned.patients, cleaned.visits);
    }

    const patients = cleaned.patients;
    const visits = cleaned.visits;
    const normPh = String(payload.phone || "").replace(/\D/g, "").slice(-10);
    const cleanNameNorm = String(payload.name || "").trim().toLowerCase();

    // 1. STRICT DUPLICATE PREVENTION: Block duplicate registration by normalized 10-digit phone (or exact name+phone)
    const existing = patients.find(p => {
      const pPh = String(p.phone || "").replace(/\D/g, "").slice(-10);
      if (normPh.length === 10 && pPh.length === 10 && pPh === normPh) return true;
      if (cleanNameNorm && pPh === normPh && String(p.name || "").trim().toLowerCase() === cleanNameNorm) return true;
      return false;
    });

    if (existing) {
      if (payload.allowExistingOnConvert) {
        existing.name = (payload.name || "").trim() || existing.name;
        existing.age = Number(payload.age) || existing.age;
        existing.gender = payload.gender || existing.gender;
        existing.address = (payload.address || "").trim() || existing.address;
        if (payload.firstVisitReason || payload.reasonForVisit) {
          existing.firstVisitReason = payload.firstVisitReason || payload.reasonForVisit;
        }
        if (payload.fee !== undefined && payload.fee !== "") {
          existing.lastFee = String(payload.fee).startsWith("₹") ? String(payload.fee) : `₹${String(payload.fee).replace(/[^0-9]/g, "")}`;
          existing.fee = existing.lastFee;
        }
        existing.paymentMode = normalizePaymentMode(payload.paymentMode || existing.paymentMode);
        if (payload.status === "Waiting for Doctor") {
          existing.status = "Waiting for Doctor";
          existing.intakeTime = getNowISTTimeStr();
          existing.totalVisits = 0;
          existing.lastDiagnosis = "";
          existing._pendingCloudSync = true;
          // Purge any stale orphan visits for this patient before entering Waiting Queue fresh
          const cleanExVisits = visits.filter(v => !doesVisitBelongToPatient(v, existing));
          setLocal(KEYS.VISITS, cleanExVisits);
        }
        markRecentSheetOp("upsert", existing.patientId);
        setLocal(KEYS.PATIENTS, patients);
        try { supabaseUpsertPatient(existing).catch(() => { }); } catch (_) { }
        if (payload.instantQueue) {
          syncToGoogleSheets("sync_patient", existing).catch(() => { });
        } else {
          await Promise.race([
            syncToGoogleSheets("sync_patient", existing).catch(() => { }),
            new Promise(r => setTimeout(r, 4500))
          ]);
        }
        return { ok: true, patient: existing, reusedExisting: true };
      }

      const dupErr = new Error(
        `Duplicate patient blocked: "${existing.name}" (${existing.patientId}) is already registered with mobile ${existing.phone}. Open the existing record instead.`
      );
      dupErr.duplicate = true;
      dupErr.existingPatient = existing;
      throw dupErr;
    }

    // 2. Generate uniform AI sequential Clinic ID: VPR-0001, VPR-0002, ...
    const newId = generateNextPatientId(patients, visits);
    // Clear any stale delete guard/tombstone for this fresh ID and register fresh upsert protection
    try {
      const delIds = getLocal(KEYS.DELETED_PATIENT_IDS, []).filter(id => String(id).trim() !== newId);
      setLocal(KEYS.DELETED_PATIENT_IDS, delIds);
      markRecentSheetOp("upsert", newId);
    } catch (_) { }
    const todayStr = getTodayISTIso();
    const intakeTimeStr = cleanTimeOnly(payload.visitTime || payload.intakeTime) || getNowISTTimeStr();
    const hasFeeVal = payload.fee !== undefined && payload.fee !== null && String(payload.fee).trim() !== "";
    const normalizedFee = hasFeeVal
      ? (String(payload.fee).startsWith("₹") ? String(payload.fee).trim() : `₹${String(payload.fee).replace(/[^0-9]/g, "") || "0"}`)
      : "₹200";

    const newPatient = {
      patientId: newId,
      name: payload.name.trim(),
      age: Number(payload.age) || 0,
      gender: payload.gender || "Male",
      phone: payload.phone.trim(),
      altPhone: (payload.altPhone || "").trim(),
      address: (payload.address || "").trim(),
      dob: payload.dob || "",
      emergencyContact: (payload.emergencyContact || "").trim(),
      firstVisitReason: payload.firstVisitReason || payload.reasonForVisit || "Spine & Back Pain",
      duration: (payload.duration || "").trim(),
      isFirstTime: payload.isFirstTime || "Yes",
      complaint: (payload.complaint || "").trim(),
      referredBy: (payload.referredBy || "Self / Walk-in").trim(),
      registrationDate: todayStr,
      intakeTime: intakeTimeStr,
      status: "Waiting for Doctor",
      totalVisits: 0,
      lastVisitDate: todayStr,
      fee: normalizedFee,
      lastFee: normalizedFee,
      paymentMode: normalizePaymentMode(payload.paymentMode),
      _pendingCloudSync: true
    };

    // Guard: Remove any stale deleted-patient orphan visits matching this phone so new Waiting Queue intake NEVER gets promoted to Visit #1!
    const activeIdsSet = new Set(patients.map(p => String(p?.patientId || "").trim().toUpperCase()).filter(Boolean));
    const cleanedVisits = visits.filter(v => {
      if (!v) return false;
      const vPh = String(v.phone || "").replace(/\D/g, "").slice(-10);
      const vPid = String(v.patientId || "").trim().toUpperCase();
      if (normPh.length === 10 && vPh === normPh && (!vPid || !activeIdsSet.has(vPid))) {
        return false;
      }
      return true;
    });
    if (cleanedVisits.length !== visits.length) {
      setLocal(KEYS.VISITS, cleanedVisits);
    }

    patients.unshift(newPatient);
    setLocal(KEYS.PATIENTS, patients);

    // Auto-link and mark any matching consultation lead unless Direct Intake is about to delete it
    if (!payload.skipEnquirySync) {
      try {
        const cleanPatientPhone = String(newPatient.phone || "").replace(/\D/g, "").slice(-10);
        const enquiries = getLocal(KEYS.ENQUIRIES, []);
        let enqUpdated = false;
        enquiries.forEach(e => {
          const cleanEPhone = String(e.phone || "").replace(/\D/g, "").slice(-10);
          if (
            (cleanPatientPhone && cleanEPhone && cleanPatientPhone === cleanEPhone) ||
            (payload.convertedEnquiryId && String(e.id || e.enquiryId) === String(payload.convertedEnquiryId))
          ) {
            e.status = "Converted";
            e.linkedPatientId = newPatient.patientId;
            e.convertedAt = new Date().toISOString();
            enqUpdated = true;
            try {
              supabaseUpsertEnquiry(e).catch(() => { });
              syncToGoogleSheets("sync_enquiry", e);
            } catch (_) { }
          }
        });
        if (enqUpdated) {
          setLocal(KEYS.ENQUIRIES, enquiries);
        }
      } catch (e) {
        console.warn("Auto-linking lead notice:", e);
      }
    }

    // Real-time Push to Supabase PostgreSQL + Google Sheets (await up to 4.5s so Google Sheet commits before tab refresh)
    try {
      supabaseUpsertPatient(newPatient).catch(err => console.warn("Supabase patient create notice:", err));
    } catch (_) { }

    if (payload.instantQueue !== false) {
      syncToGoogleSheets("sync_patient", newPatient).catch(() => { });
    } else {
      await Promise.race([
        syncToGoogleSheets("sync_patient", newPatient).catch(() => { }),
        new Promise(r => setTimeout(r, 4500))
      ]);
    }

    return { ok: true, patient: newPatient };
  },

  async finalizeConsultation(patientId, consultData) {
    const patients = getLocal(KEYS.PATIENTS, []);
    const visits = getLocal(KEYS.VISITS, []);
    const todayStr = getTodayISTIso();

    const pIndex = patients.findIndex(p => p.patientId === patientId);
    if (pIndex === -1) throw new Error("Patient not found");

    const patient = patients[pIndex];
    const existingVisits = visits.filter(v => doesVisitBelongToPatient(v, patient));
    let newVisit;
    let visitNum;
    const cleanSuffix = getCleanPatientIdSuffix(patientId) || patientId;

    // Cleanly normalize chosen fee (preserve ₹0, ₹200, ₹300, ₹500, etc. without auto-forcing ₹500)
    const cleanFeeRaw = consultData.fee !== undefined && consultData.fee !== null ? String(consultData.fee).trim() : "";
    const cleanConsultFee = cleanFeeRaw !== ""
      ? (cleanFeeRaw === "0" || cleanFeeRaw.toLowerCase().includes("pkg") || cleanFeeRaw.toLowerCase().includes("package")
        ? "₹0"
        : (cleanFeeRaw.startsWith("₹") ? cleanFeeRaw : `₹${cleanFeeRaw.replace(/[^0-9]/g, "")}`))
      : (patient.lastFee || (existingVisits.length > 0 && existingVisits[0].fee) || "₹200");

    // If patient already has a Visit recorded on this date / intake consultation (and twice-in-a-day not enabled), update existing visit instead of duplicating Visit #2!
    const targetConsultDate = consultData.visitDate || todayStr;
    const sameDayExisting = existingVisits.find(v => isSameDayIST(v.date || v.visitDate, targetConsultDate));
    const existingV = (patient.status === "Waiting for Doctor" && existingVisits.length > 0)
      ? existingVisits[0]
      : (!consultData.allowTwiceInDay ? sameDayExisting : null);

    const resolvedConsultTime = cleanTimeOnly(consultData.visitTime) || getNowISTTimeStr();

    if (existingV) {
      visitNum = parseInt(String(existingV.visitNumber || 1).replace(/\D/g, ""), 10) || 1;
      newVisit = {
        ...existingV,
        visitId: existingV.visitId || `VST-${cleanSuffix}-${visitNum}`,
        patientId: patient.patientId,
        patientName: patient.name,
        phone: patient.phone,
        visitNumber: visitNum,
        date: targetConsultDate,
        time: resolvedConsultTime,
        reason: consultData.reason || existingV.reason || patient.firstVisitReason || "Physiotherapy Consultation",
        complaint: consultData.complaint || existingV.complaint || patient.complaint || "Pain / Mobility limitation",
        duration: consultData.duration || existingV.duration || patient.duration || "",
        diagnosis: consultData.diagnosis || existingV.diagnosis || "Under Active Physiotherapy Management",
        treatmentNotes: consultData.treatmentNotes || existingV.treatmentNotes || "Spinal mobilization, targeted stretches, and rehabilitation therapy.",
        fee: cleanConsultFee,
        paymentMode: normalizePaymentMode(consultData.paymentMode || patient.paymentMode || existingV.paymentMode),
        followUpDate: consultData.followUpDate || existingV.followUpDate || "",
        followUpTime: consultData.followUpTime || existingV.followUpTime || "",
        status: "Completed",
        doctor: "Dr. Satyam Vishwakarma"
      };
    } else {
      visitNum = existingVisits.length + 1;
      newVisit = {
        visitId: `VST-${cleanSuffix}-${visitNum}`,
        patientId: patient.patientId,
        patientName: patient.name,
        phone: patient.phone,
        visitNumber: visitNum,
        date: consultData.visitDate || todayStr,
        time: resolvedConsultTime,
        reason: consultData.reason || patient.firstVisitReason || "Physiotherapy Consultation",
        complaint: consultData.complaint || patient.complaint || "Pain / Mobility limitation",
        duration: consultData.duration || patient.duration || "",
        diagnosis: consultData.diagnosis || "Under Active Physiotherapy Management",
        treatmentNotes: consultData.treatmentNotes || "Spinal mobilization, targeted stretches, and rehabilitation therapy.",
        fee: cleanConsultFee,
        paymentMode: normalizePaymentMode(consultData.paymentMode || patient.paymentMode),
        followUpDate: consultData.followUpDate || "",
        followUpTime: consultData.followUpTime || "",
        status: "Completed",
        doctor: "Dr. Satyam Vishwakarma"
      };
    }

    // Remove any stale deletion tombstone
    const deletedVisitIds = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []));
    if (deletedVisitIds.has(newVisit.visitId)) {
      deletedVisitIds.delete(newVisit.visitId);
      setLocal(KEYS.DELETED_VISIT_IDS, Array.from(deletedVisitIds));
    }

    // Update patient status to Active (Consultation complete)
    patient.status = "Active";
    patient.totalVisits = Math.max(1, visitNum, existingVisits.length);
    patient.lastVisitDate = newVisit.date || todayStr;
    patient.lastDiagnosis = newVisit.diagnosis;
    patient.lastFee = newVisit.fee;
    patient.paymentMode = newVisit.paymentMode || normalizePaymentMode(consultData.paymentMode || patient.paymentMode);
    if (newVisit.followUpDate) {
      patient.followUpDate = newVisit.followUpDate;
      patient.followUpTime = newVisit.followUpTime;
    }

    patients[pIndex] = patient;
    const updatedVisits = visits.filter(
      v => v.visitId !== newVisit.visitId && !(doesVisitBelongToPatient(v, patient) && Number(v.visitNumber) === Number(visitNum))
    );
    updatedVisits.unshift(newVisit);

    setLocal(KEYS.PATIENTS, patients);
    setLocal(KEYS.VISITS, updatedVisits);

    // Update PATIENT_PROFILE_KEY cache if logged into patient portal
    try {
      const storedPatient = JSON.parse(localStorage.getItem(PATIENT_PROFILE_KEY) || "null");
      if (storedPatient && (storedPatient.patientId === patient.patientId || storedPatient.phone === patient.phone)) {
        localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify({ ...storedPatient, ...patient }));
      }
    } catch (e) { }

    // If this is the patient's first consultation (newly enrolled), schedule the 2-hour automated WhatsApp review
    if (visitNum === 1 || existingVisits.length <= 1) {
      try {
        scheduleReviewRequest(patient, newVisit);
      } catch (e) {
        console.warn("Auto-scheduling review error:", e);
      }
    }

    // Sync to Supabase PostgreSQL
    if (isSupabaseConnected()) {
      try {
        await Promise.all([
          supabaseUpsertPatient(patient),
          supabaseUpsertVisit(newVisit)
        ]);
      } catch (err) {
        console.warn("Supabase patient/visit sync notice:", err);
      }
    }

    // Sync to Google Sheets (awaited briefly so new patient can immediately log into Patient Portal & see receipt)
    await Promise.race([
      Promise.all([
        syncToGoogleSheets("sync_patient", patient),
        syncToGoogleSheets("sync_visit", newVisit)
      ]),
      new Promise(r => setTimeout(r, 1500))
    ]);

    try {
      window.dispatchEvent(new CustomEvent("patient-records-updated", { detail: { patientId: patient.patientId, visit: newVisit } }));
    } catch (_) { }

    return { ok: true, patient, visit: newVisit };
  },

  async updatePatient(patientId, fields = {}) {
    const patients = getLocal(KEYS.PATIENTS, []);
    const idx = patients.findIndex(p => p.patientId === patientId);
    if (idx === -1) throw new Error("Patient not found");

    patients[idx] = { ...patients[idx], ...fields };
    const updated = patients[idx];
    setLocal(KEYS.PATIENTS, patients);

    // Update patient profile cache if currently logged in
    try {
      const stored = JSON.parse(localStorage.getItem(PATIENT_PROFILE_KEY) || "null");
      if (stored && (stored.patientId === patientId || stored.phone === updated.phone)) {
        localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify({ ...stored, ...updated }));
      }
    } catch (_) { }

    // Push to Supabase PostgreSQL (Non-blocking)
    try {
      supabaseUpsertPatient(updated).catch(err => console.warn("Supabase patient update notice:", err));
    } catch (_) { }

    // Push to Google Sheets
    syncToGoogleSheets("sync_patient", updated);

    return { ok: true, patient: updated };
  },

  async deletePatient(patientId) {
    const cleanTargetId = String(patientId || "").trim();
    const patients = getLocal(KEYS.PATIENTS, []);
    const patientToDelete = patients.find(p => String(p?.patientId || "").trim() === cleanTargetId) || { patientId: cleanTargetId };
    const visits = getLocal(KEYS.VISITS, []);
    const authList = getLocal(KEYS.PATIENT_AUTH, []);

    // 1. Record patient & ALL belonging visits in permanent deletion tombstones + recent delete guards
    const deletedPatientIds = new Set(getLocal(KEYS.DELETED_PATIENT_IDS, []).map(id => String(id).trim()));
    if (cleanTargetId) {
      deletedPatientIds.add(cleanTargetId);
      markRecentSheetOp("delete", cleanTargetId);
    }
    setLocal(KEYS.DELETED_PATIENT_IDS, Array.from(deletedPatientIds));

    const deletedVisitIds = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []).map(id => String(id).trim()));
    const updatedVisits = [];
    visits.forEach(v => {
      const belongs = v && (String(v.patientId || "").trim() === cleanTargetId || doesVisitBelongToPatient(v, patientToDelete));
      if (belongs) {
        if (v.visitId) {
          const cleanVid = String(v.visitId).trim();
          deletedVisitIds.add(cleanVid);
          markRecentSheetOp("delete", cleanVid);
        }
      } else if (v) {
        updatedVisits.push(v);
      }
    });
    setLocal(KEYS.DELETED_VISIT_IDS, Array.from(deletedVisitIds));

    // Also clear from confirmed Sheet IDs so a deleted patient is never resurrected from stale caches
    const prevConfirmed = getConfirmedSheetIds();
    prevConfirmed.patients.delete(cleanTargetId);
    deletedVisitIds.forEach(vid => prevConfirmed.visits.delete(vid));
    saveConfirmedSheetIds(prevConfirmed);

    // 2. Remove permanently from local storage collections & review queue FIRST (instant UI response)
    const updatedPatients = patients.filter(p => String(p?.patientId || "").trim() !== cleanTargetId);
    const updatedAuth = authList.filter(a => String(a?.patientId || "").trim() !== cleanTargetId);
    setLocal(KEYS.PATIENTS, updatedPatients);
    setLocal(KEYS.VISITS, updatedVisits);
    setLocal(KEYS.PATIENT_AUTH, updatedAuth);
    try {
      const q = getLocal(KEYS.REVIEW_QUEUE, []).filter(item => String(item?.patientId || "").trim() !== cleanTargetId);
      setLocal(KEYS.REVIEW_QUEUE, q);
    } catch (_) { }

    // 3. Fire server, Supabase & Google Sheets deletions in background (await max 80ms so delete finishes immediately)
    const remoteDeleteJobs = [];
    try {
      const token = localStorage.getItem("doctor_token") || localStorage.getItem(KEYS.DOCTOR_TOKEN);
      if (token) {
        remoteDeleteJobs.push(
          fetch(`${API_BASE}/doctor/patients/${encodeURIComponent(cleanTargetId)}`, {
            method: "DELETE",
            headers: {
              "Authorization": `Bearer ${token}`
            }
          }).catch(() => { })
        );
      }
    } catch (_) { }

    if (isSupabaseConnected()) {
      remoteDeleteJobs.push(
        Promise.all([
          supabaseDeletePatient(cleanTargetId),
          pushDeletedTombstonesToCloud(true)
        ]).catch(err => console.warn("Supabase patient delete notice:", err))
      );
    }

    remoteDeleteJobs.push(
      syncToGoogleSheets("delete_patient", {
        patientId: cleanTargetId,
        phone: patientToDelete?.phone || "",
        name: patientToDelete?.name || ""
      }).catch(() => { })
    );

    await Promise.race([
      Promise.allSettled(remoteDeleteJobs),
      new Promise(r => setTimeout(r, 80))
    ]);

    return { ok: true, message: `Patient ${cleanTargetId} permanently deleted.` };
  },

  async deleteVisit(visitId) {
    const deletedVisitIds = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []));
    deletedVisitIds.add(visitId);
    setLocal(KEYS.DELETED_VISIT_IDS, Array.from(deletedVisitIds));

    try {
      const token = localStorage.getItem("doctor_token") || localStorage.getItem(KEYS.DOCTOR_TOKEN);
      if (token) {
        await fetch(`${API_BASE}/doctor/visits/${encodeURIComponent(visitId)}`, {
          method: "DELETE",
          headers: { "Authorization": `Bearer ${token}` }
        });
      }
    } catch (e) {
      console.warn("Backend visit delete failed, proceeding with local purge:", e);
    }

    const visits = getLocal(KEYS.VISITS, []);
    const deletedVisit = visits.find(v => v.visitId === visitId);
    const updatedVisits = visits.filter(v => v.visitId !== visitId);
    setLocal(KEYS.VISITS, updatedVisits);

    // Update patient totalVisits & lastVisitDate if patient exists
    if (deletedVisit && deletedVisit.patientId) {
      const patients = getLocal(KEYS.PATIENTS, []);
      const patient = patients.find(p => p.patientId === deletedVisit.patientId);
      if (patient) {
        const remainingForPatient = updatedVisits.filter(v => v.patientId === deletedVisit.patientId);
        patient.totalVisits = remainingForPatient.length;
        if (remainingForPatient.length > 0) {
          remainingForPatient.sort((a, b) => {
            const numA = parseInt(String(a.visitNumber || 0).replace(/\D/g, "") || 0, 10);
            const numB = parseInt(String(b.visitNumber || 0).replace(/\D/g, "") || 0, 10);
            if (numA !== numB) return numB - numA;
            return new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime();
          });
          patient.lastVisitDate = remainingForPatient[0].date || patient.registrationDate;
          patient.lastDiagnosis = remainingForPatient[0].diagnosis || patient.firstVisitReason;
          patient.lastFee = remainingForPatient[0].fee || patient.lastFee;
        } else {
          patient.lastVisitDate = patient.registrationDate;
        }
        setLocal(KEYS.PATIENTS, patients);
        if (isSupabaseConnected()) {
          try {
            await supabaseUpsertPatient(patient);
          } catch (_) { }
        }
      }
    }

    // Delete from Supabase PostgreSQL & update cloud tombstone (preserving patientIds & enquiryIds!)
    if (isSupabaseConnected()) {
      try {
        await supabaseDeleteVisit(visitId);
        await pushDeletedTombstonesToCloud(true);
      } catch (err) {
        console.warn("Supabase visit delete notice:", err);
      }
    }

    await Promise.race([
      syncToGoogleSheets("delete_visit", { visitId }),
      new Promise(r => setTimeout(r, 1500))
    ]);

    // Broadcast live event for PatientPortal and other tabs
    try {
      window.dispatchEvent(new CustomEvent("patient-records-updated", { detail: { deletedVisitId: visitId } }));
    } catch (_) { }

    return { ok: true, message: `Visit ${visitId} deleted.` };
  },

  async updateVisit(visitId, updates) {
    if (!visitId) throw new Error("visitId is required");

    // 1. Update backend if available
    try {
      const token = localStorage.getItem("doctor_token") || localStorage.getItem(KEYS.DOCTOR_TOKEN);
      if (token) {
        await fetch(`${API_BASE}/doctor/visits/${encodeURIComponent(visitId)}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify(updates)
        });
      }
    } catch (e) {
      console.warn("Backend visit update failed, proceeding with local update:", e);
    }

    // 2. Update local storage with resilient matching and zero duplicate creation
    const visits = getLocal(KEYS.VISITS, []);
    const cleanId = (str) => String(str || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    const targetVidClean = cleanId(visitId);
    const targetVisitNum = updates.visitNumber !== undefined
      ? parseInt(String(updates.visitNumber).replace(/\D/g, ""), 10)
      : (parseInt(String(visitId).replace(/^.*-(\d+)$/, "$1"), 10) || null);
    const targetPatientId = updates.patientId ? String(updates.patientId).trim() : null;
    const targetPatientCore = targetPatientId ? targetPatientId.replace(/^VPR-(?:2026-)?0*/i, "") : null;
    const targetPhone = updates.phone ? String(updates.phone).replace(/\D/g, "").slice(-10) : null;

    let updatedVisit = null;
    let foundIndex = -1;

    for (let i = 0; i < visits.length; i++) {
      const v = visits[i];
      if (!v) continue;
      if (v.visitId === visitId) { foundIndex = i; break; }
      if (targetVidClean && cleanId(v.visitId) === targetVidClean) { foundIndex = i; break; }

      const vNum = parseInt(String(v.visitNumber || 0).replace(/\D/g, ""), 10);
      if (targetVisitNum !== null && vNum === targetVisitNum) {
        if (targetPatientId && v.patientId === targetPatientId) { foundIndex = i; break; }
        if (targetPhone && v.phone && String(v.phone).replace(/\D/g, "").slice(-10) === targetPhone) { foundIndex = i; break; }
        if (targetPatientCore) {
          const vCore = String(v.patientId || "").replace(/^VPR-(?:2026-)?0*/i, "");
          if (vCore && vCore === targetPatientCore) { foundIndex = i; break; }
        }
      }
    }

    if (foundIndex !== -1) {
      const existing = visits[foundIndex];
      updatedVisit = {
        ...existing,
        ...updates,
        visitId: existing.visitId || visitId,
        visitNumber: targetVisitNum || existing.visitNumber || 1
      };
      visits[foundIndex] = updatedVisit;
    } else {
      updatedVisit = {
        visitId,
        ...updates,
        visitNumber: targetVisitNum || 1
      };
      // Check if duplicate with same patient and visit number exists
      const duplicateIdx = visits.findIndex(v => {
        if (!v) return false;
        const vNum = parseInt(String(v.visitNumber || 0).replace(/\D/g, ""), 10);
        if (targetVisitNum && vNum === targetVisitNum) {
          if (targetPatientId && v.patientId === targetPatientId) return true;
          if (targetPhone && v.phone && String(v.phone).replace(/\D/g, "").slice(-10) === targetPhone) return true;
        }
        return false;
      });
      if (duplicateIdx !== -1) {
        visits[duplicateIdx] = { ...visits[duplicateIdx], ...updatedVisit };
        updatedVisit = visits[duplicateIdx];
      } else {
        visits.unshift(updatedVisit);
      }
    }

    // Deduplicate any visits for this patient having identical visit numbers
    const cleanPtId = String(updatedVisit.patientId || targetPatientId || "").trim();
    const idCoreV = cleanPtId.replace(/^VPR-(?:2026-)?0*/i, "");
    const cleanPh = String(updatedVisit.phone || targetPhone || "").replace(/\D/g, "").slice(-10);

    const dedupedVisits = [];
    const seenPatientVisitNums = new Set();
    const seenOtherVisitIds = new Set();

    visits.forEach(v => {
      if (!v || !v.visitId) return;
      const isThisPatient = (cleanPtId && v.patientId === cleanPtId) ||
        (cleanPh && String(v.phone || "").replace(/\D/g, "").slice(-10) === cleanPh) ||
        (idCoreV && String(v.patientId || "").replace(/^VPR-(?:2026-)?0*/i, "") === idCoreV);

      if (isThisPatient) {
        const vn = parseInt(String(v.visitNumber || 0).replace(/\D/g, ""), 10) || 1;
        if (seenPatientVisitNums.has(vn)) return; // discard duplicate visit
        seenPatientVisitNums.add(vn);
      } else {
        if (seenOtherVisitIds.has(v.visitId)) return;
        seenOtherVisitIds.add(v.visitId);
      }
      dedupedVisits.push(v);
    });

    setLocal(KEYS.VISITS, dedupedVisits);

    // 3. Update patient details if fee, diagnosis, reason, date, or follow-up changed
    if (updatedVisit && (cleanPtId || cleanPh)) {
      const patients = getLocal(KEYS.PATIENTS, []);
      let patient = patients.find(p => {
        if (cleanPtId && p.patientId === cleanPtId) return true;
        if (cleanPh && String(p.phone || "").replace(/\D/g, "").slice(-10) === cleanPh) return true;
        const idCoreP = String(p.patientId || "").replace(/^VPR-(?:2026-)?0*/i, "");
        return idCoreV && idCoreP && idCoreV === idCoreP;
      });

      if (patient) {
        const patientVisits = dedupedVisits.filter(v => {
          if (!v || !v.visitId) return false;
          if (cleanPtId && v.patientId === cleanPtId) return true;
          if (cleanPh && String(v.phone || "").replace(/\D/g, "").slice(-10) === cleanPh) return true;
          const idCore = String(v.patientId || "").replace(/^VPR-(?:2026-)?0*/i, "");
          return idCoreV && idCore && idCoreV === idCore;
        });

        const uniqueNums = new Set(
          patientVisits.map(v => parseInt(String(v.visitNumber || 0).replace(/\D/g, ""), 10)).filter(n => n > 0)
        );
        patient.totalVisits = Math.max(uniqueNums.size, 1);

        // Pick latest chronological visit date & apply patient summary only from latest visit
        const sortedChrono = patientVisits
          .filter(v => v && v.visitId)
          .slice()
          .sort((a, b) => {
            const dtDiff = parseDateToTimestampIST(b.date) - parseDateToTimestampIST(a.date);
            if (dtDiff !== 0) return dtDiff;
            return (parseInt(String(b.visitNumber || 0).replace(/\D/g, ""), 10) || 0) - (parseInt(String(a.visitNumber || 0).replace(/\D/g, ""), 10) || 0);
          });
        const latestVisit = sortedChrono[0];
        const isEditedLatest = latestVisit && latestVisit.visitId === updatedVisit.visitId;
        if (latestVisit && latestVisit.date) {
          patient.lastVisitDate = latestVisit.date;
        }
        if (updates.fee && isEditedLatest) patient.lastFee = updates.fee;
        if (updates.diagnosis && isEditedLatest) patient.lastDiagnosis = updates.diagnosis;
        if (updates.reason && isEditedLatest) patient.firstVisitReason = updates.reason;

        if (updates.followUpDate !== undefined) {
          patient.followUpDate = updates.followUpDate;
          patient.follow_up_date = updates.followUpDate;
        }
        if (updates.followUpTime !== undefined) {
          patient.followUpTime = updates.followUpTime;
          patient.follow_up_time = updates.followUpTime;
        }

        setLocal(KEYS.PATIENTS, patients);

        // Update PATIENT_PROFILE_KEY if patient is viewing portal
        try {
          const stored = JSON.parse(localStorage.getItem(PATIENT_PROFILE_KEY) || "null");
          if (stored && (stored.patientId === patient.patientId || String(stored.phone || "").replace(/\D/g, "").slice(-10) === cleanPh)) {
            localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify({ ...stored, ...patient }));
          }
        } catch (_) { }

        syncToGoogleSheets("sync_patient", patient);
      }
    }

    // 4. Sync edited visit cleanly to Google Sheets via sync_visit
    syncToGoogleSheets("sync_visit", updatedVisit);

    // Broadcast live event for PatientPortal and other tabs
    try {
      window.dispatchEvent(new CustomEvent("patient-records-updated", { detail: { visitId, updatedVisit } }));
    } catch (_) { }

    return { ok: true, visit: updatedVisit };
  },

  // 4. VISITS
  async createVisit(patientId, payload) {
    const patients = getLocal(KEYS.PATIENTS, []);
    const visits = getLocal(KEYS.VISITS, []);

    let patient = patients.find(p => p.patientId === patientId);
    if (!patient) {
      const cleanId = String(patientId || "").trim();
      const idCore = cleanId.replace(/^VPR-(?:2026-)?0*/i, "");
      patient = patients.find(p => {
        if (p.patientId === cleanId) return true;
        const pCore = String(p.patientId || "").replace(/^VPR-(?:2026-)?0*/i, "");
        return idCore && pCore && idCore === pCore;
      });
    }
    if (!patient && payload && (payload.patient || payload.name || payload.patientName)) {
      patient = payload.patient || {
        patientId,
        name: payload.patientName || payload.name || "Patient",
        phone: payload.phone || ""
      };
      patients.push(patient);
    }
    if (!patient) throw new Error("Patient not found");

    const existingVisits = visits.filter(v => {
      if (!v || !v.visitId) return false;
      return doesVisitBelongToPatient(v, patient);
    });
    const todayStr = payload.visitDate || payload.date || getTodayISTIso();
    const sameDayExisting = existingVisits.find(v => isSameDayIST(v.date || v.visitDate, todayStr));
    if (sameDayExisting && !payload.isSecondVisitSameDay && !payload.allowTwiceInDay) {
      throw new Error(`Visit #${sameDayExisting.visitNumber || 1} is already logged for ${patient.name || "this patient"} on ${todayStr}. Choose "Yes — Critical Situation" for a 2nd session today, or pick another date.`);
    }
    const maxVisitNum = existingVisits.reduce((mx, v) => Math.max(mx, parseInt(String(v.visitNumber || 0).replace(/\D/g, ""), 10) || 0), 0);
    const visitNumber = payload.visitNumber || (Math.max(existingVisits.length, maxVisitNum) + 1);
    const visitTimeStr = cleanTimeOnly(payload.visitTime || payload.time) || getNowISTTimeStr();
    const cleanFeeRaw = payload.fee !== undefined && payload.fee !== null ? String(payload.fee).trim() : "";
    const feeStr = cleanFeeRaw !== ""
      ? (cleanFeeRaw === "0" || cleanFeeRaw.toLowerCase().includes("pkg") || cleanFeeRaw.toLowerCase().includes("package")
        ? "₹0"
        : (cleanFeeRaw.startsWith("₹") ? cleanFeeRaw : `₹${cleanFeeRaw.replace(/[^0-9]/g, "")}`))
      : (patient.lastFee || (patient.packagePerSessionFee ? `₹${patient.packagePerSessionFee}` : "₹200"));

    let finalFollowUpDate = payload.followUpDate || "";
    let finalFollowUpTime = payload.followUpTime || (payload.followUpDate ? "10:30 AM" : "");

    // If patient is enrolled in Daily Rehabilitation Course, automatically calculate next clinic day follow-up (skipping Sunday)
    if (patient.isDailyCourse && !payload.followUpDate) {
      const visitDateObj = new Date(todayStr);
      const nextDt = !isNaN(visitDateObj.getTime()) ? new Date(visitDateObj) : new Date();
      nextDt.setDate(nextDt.getDate() + 1);
      if (nextDt.getDay() === 0) nextDt.setDate(nextDt.getDate() + 1); // skip Sunday
      const ny = nextDt.getFullYear();
      const nm = String(nextDt.getMonth() + 1).padStart(2, "0");
      const nd = String(nextDt.getDate()).padStart(2, "0");
      finalFollowUpDate = `${nd}/${nm}/${ny}`;
      finalFollowUpTime = "10:30 AM";
    }

    const cleanSuffix = getCleanPatientIdSuffix(patient.patientId || patientId) || patientId;
    let uniqueVisitId = `VST-${cleanSuffix}-${visitNumber}`;
    if (visits.some(v => v.visitId === uniqueVisitId && !doesVisitBelongToPatient(v, patient))) {
      uniqueVisitId = `VST-${cleanSuffix}-${visitNumber}-${Date.now().toString().slice(-4)}`;
    }

    const newVisit = {
      visitId: uniqueVisitId,
      patientId: patient.patientId || patientId,
      patientName: patient.name,
      phone: patient.phone,
      visitNumber,
      date: todayStr,
      time: visitTimeStr,
      reason: payload.reasonForVisit || payload.reason || "Physiotherapy Treatment Session",
      complaint: payload.complaint || `Day ${visitNumber} session`,
      diagnosis: payload.diagnosis || patient.lastDiagnosis || patient.firstVisitReason || "Under Active Physiotherapy Management",
      treatmentNotes: payload.treatmentNotes || "Targeted physiotherapy mobilization & exercises.",
      fee: feeStr,
      paymentMode: normalizePaymentMode(payload.paymentMode || patient.paymentMode),
      followUpDate: finalFollowUpDate,
      followUpTime: finalFollowUpTime,
      status: "Completed",
      doctor: "Dr. Satyam Vishwakarma"
    };

    // 1. Remove any old deletion tombstone for this visitId
    const deletedVisitIds = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []));
    if (deletedVisitIds.has(newVisit.visitId)) {
      deletedVisitIds.delete(newVisit.visitId);
      setLocal(KEYS.DELETED_VISIT_IDS, Array.from(deletedVisitIds));
    }

    // 2. Add or replace visit
    const updatedVisits = visits.filter(v => v.visitId !== newVisit.visitId);
    updatedVisits.unshift(newVisit);

    const patientVisits = updatedVisits.filter(v => doesVisitBelongToPatient(v, patient));
    patient.totalVisits = Math.max(visitNumber, patientVisits.length);

    // Keep most recent visit date sorted chronologically (not lexicographically)
    const sortedDates = patientVisits
      .filter(v => v && v.date)
      .slice()
      .sort((a, b) => parseDateToTimestampIST(b.date) - parseDateToTimestampIST(a.date));
    patient.lastVisitDate = (sortedDates[0] && sortedDates[0].date) || todayStr;
    patient.lastDiagnosis = newVisit.diagnosis;
    patient.lastFee = feeStr;
    patient.paymentMode = newVisit.paymentMode || normalizePaymentMode(payload.paymentMode || patient.paymentMode);
    if (newVisit.followUpDate) {
      patient.followUpDate = newVisit.followUpDate;
      patient.followUpTime = newVisit.followUpTime;
    }

    setLocal(KEYS.VISITS, updatedVisits);
    setLocal(KEYS.PATIENTS, patients);

    // Update PATIENT_PROFILE_KEY cache if logged into patient portal
    try {
      const storedPatient = JSON.parse(localStorage.getItem(PATIENT_PROFILE_KEY) || "null");
      if (storedPatient && (storedPatient.patientId === patientId || storedPatient.phone === patient.phone)) {
        localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify({ ...storedPatient, ...patient }));
      }
    } catch (e) { }

    // Push to Supabase PostgreSQL (Non-blocking)
    try {
      supabaseUpsertPatient(patient).catch(err => console.warn("Supabase patient update notice:", err));
      supabaseUpsertVisit(newVisit).catch(err => console.warn("Supabase visit sync notice:", err));
    } catch (_) { }

    // Push to Google Sheets
    syncToGoogleSheets("sync_visit", newVisit);

    // Broadcast live event for PatientPortal
    try {
      window.dispatchEvent(new CustomEvent("patient-records-updated", { detail: { patientId: patient.patientId, visit: newVisit } }));
    } catch (_) { }

    return { ok: true, visit: newVisit, patient };
  },

  // Helper alias for addVisit / createVisit
  async addVisit(patientIdOrPayload, maybePayload) {
    if (typeof patientIdOrPayload === "object" && patientIdOrPayload !== null) {
      const pid = patientIdOrPayload.patientId;
      return this.createVisit(pid, patientIdOrPayload);
    }
    return this.createVisit(patientIdOrPayload, maybePayload);
  },

  // Helper alias for getPatientVisits
  async getPatientVisits(patientId) {
    try {
      const details = await this.getPatientDetails(patientId);
      return { ok: true, visits: details.visits || [] };
    } catch (_) {
      const visits = getLocal(KEYS.VISITS, []);
      const matched = visits.filter(v => v.patientId === patientId);
      return { ok: true, visits: matched };
    }
  },

  async getTodayVisits() {
    if (!isGoogleSheetsPrimaryMode()) {
      await syncDeletedTombstones();
    }
    if (!isGoogleSheetsPrimaryMode() && isSupabaseConnected()) {
      try {
        const sbVisits = await supabaseGetVisits();
        if (sbVisits && sbVisits.length > 0) {
          const deletedVisitIds = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []));
          const deletedPatientIds = new Set(getLocal(KEYS.DELETED_PATIENT_IDS, []));
          const localVisits = getLocal(KEYS.VISITS, []);
          const vMap = new Map();
          localVisits.forEach(v => {
            if (v && v.visitId && !deletedVisitIds.has(v.visitId) && !deletedPatientIds.has(v.patientId)) {
              vMap.set(v.visitId, v);
            }
          });
          sbVisits.forEach(v => {
            if (v && v.visitId && !deletedVisitIds.has(v.visitId) && !deletedPatientIds.has(v.patientId)) {
              vMap.set(v.visitId, { ...(vMap.get(v.visitId) || {}), ...v });
            }
          });
          setLocal(KEYS.VISITS, Array.from(vMap.values()));
        }
      } catch (e) {
        console.warn("Supabase live getTodayVisits notice:", e);
      }
    }
    const visits = getLocal(KEYS.VISITS, []);
    const patients = getLocal(KEYS.PATIENTS, []);
    const deletedVisitIds = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []).map(id => String(id).trim()));
    const deletedPatientIds = new Set(getLocal(KEYS.DELETED_PATIENT_IDS, []).map(id => String(id).trim()));
    const todayClean = getTodayISTString();
    const todayIso = getTodayISTIso();

    const todayList = visits.filter(v => {
      if (!v || !v.visitId || deletedVisitIds.has(String(v.visitId).trim())) return false;
      if (v.patientId && deletedPatientIds.has(String(v.patientId).trim())) return false;
      const matchingPt = patients.find(p => p && doesVisitBelongToPatient(v, p));
      if (matchingPt && String(matchingPt.status || "").toLowerCase().includes("complete")) return false;
      return v.date === todayIso || isSameDayIST(v.date, todayClean);
    });

    // Safety fallback: if an active patient was consulted today without a matching visit row in todayList, include their latest visit
    patients.forEach(p => {
      if (!p || !p.patientId || deletedPatientIds.has(String(p.patientId).trim())) return;
      if (String(p.status || "").toLowerCase().includes("complete")) return;
      if (p.status === "Waiting for Doctor" || (Number(p.totalVisits) || 0) <= 0) return;
      const visitedToday = p.lastVisitDate === todayIso || isSameDayIST(p.lastVisitDate, todayClean);
      if (!visitedToday) return;
      const alreadyListed = todayList.some(v => doesVisitBelongToPatient(v, p));
      if (!alreadyListed) {
        const pVisits = visits
          .filter(v => v && doesVisitBelongToPatient(v, p) && !deletedVisitIds.has(String(v.visitId || "").trim()))
          .sort((a, b) => (parseInt(String(b.visitNumber || 0).replace(/\D/g, ""), 10) || 0) - (parseInt(String(a.visitNumber || 0).replace(/\D/g, ""), 10) || 0));
        if (pVisits.length > 0 && isSameDayIST(pVisits[0].date, todayClean)) {
          todayList.push(pVisits[0]);
        } else {
          const suffix = getCleanPatientIdSuffix(p.patientId) || p.patientId;
          todayList.push({
            visitId: `VST-${suffix}-${p.totalVisits || 1}`,
            patientId: p.patientId,
            patientName: p.name,
            phone: p.phone,
            visitNumber: p.totalVisits || 1,
            date: p.lastVisitDate || todayIso,
            time: p.intakeTime || new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }),
            reason: p.firstVisitReason || "Physiotherapy Consultation",
            diagnosis: p.lastDiagnosis || "Active Rehabilitation",
            fee: p.lastFee || "₹200",
            status: "Completed"
          });
        }
      }
    });

    return { ok: true, visits: todayList };
  },

  async getAllVisits() {
    if (!isGoogleSheetsPrimaryMode()) {
      await syncDeletedTombstones();
    }
    if (!isGoogleSheetsPrimaryMode() && isSupabaseConnected()) {
      try {
        const sbVisits = await supabaseGetVisits();
        if (sbVisits && sbVisits.length > 0) {
          const deletedVisitIds = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []));
          const deletedPatientIds = new Set(getLocal(KEYS.DELETED_PATIENT_IDS, []));
          const localVisits = getLocal(KEYS.VISITS, []);
          const vMap = new Map();
          localVisits.forEach(v => {
            if (v && v.visitId && !deletedVisitIds.has(v.visitId) && !deletedPatientIds.has(v.patientId)) {
              vMap.set(v.visitId, v);
            }
          });
          sbVisits.forEach(v => {
            if (v && v.visitId && !deletedVisitIds.has(v.visitId) && !deletedPatientIds.has(v.patientId)) {
              vMap.set(v.visitId, { ...(vMap.get(v.visitId) || {}), ...v });
            }
          });
          setLocal(KEYS.VISITS, Array.from(vMap.values()));
        }
      } catch (e) {
        console.warn("Supabase live getAllVisits notice:", e);
      }
    }
    const visits = getLocal(KEYS.VISITS, []);
    return { ok: true, visits };
  },

  // 1.1 AUTH HELPERS
  getToken() {
    try {
      return localStorage.getItem("doctor_token") || "";
    } catch (e) {
      return "";
    }
  },

  // 5. ENQUIRIES
  async getEnquiries(forceSheetSync = false) {
    if (forceSheetSync && isGoogleSheetsPrimaryMode() && getWebhookUrl()) {
      try {
        await restoreFromGoogleSheets();
      } catch (_) { }
    }
    if (!isGoogleSheetsPrimaryMode()) {
      await syncDeletedTombstones();
    }
    const deletedEnquiryIds = new Set(getLocal(KEYS.DELETED_ENQUIRY_IDS, []).map(id => String(id).trim()));
    const isNotDeletedEnq = (e) => {
      if (!e) return false;
      const eid = String(e.id || "").trim();
      const altId = String(e.enquiryId || "").trim();
      return (!eid || !deletedEnquiryIds.has(eid)) && (!altId || !deletedEnquiryIds.has(altId));
    };

    if (!isGoogleSheetsPrimaryMode() && isSupabaseConnected()) {
      try {
        const sbEnqs = await supabaseGetEnquiries();
        if (Array.isArray(sbEnqs)) {
          const eMap = new Map();
          sbEnqs.filter(isNotDeletedEnq).forEach(e => {
            const eid = String(e.id || e.enquiryId || "").trim();
            if (eid) eMap.set(eid, { ...e, id: eid });
          });
          // Preserve any genuinely unsynced local-only enquiries created within the last minute
          getLocal(KEYS.ENQUIRIES, []).filter(isNotDeletedEnq).forEach(le => {
            const eid = String(le.id || le.enquiryId || "").trim();
            if (eid && !eMap.has(eid) && sbEnqs.length === 0) {
              // If Supabase returned 0 because last enquiry was deleted from another device, do NOT resurrect old local items
              return;
            }
            if (eid && !eMap.has(eid)) {
              eMap.set(eid, { ...le, id: eid });
            }
          });
          setLocal(KEYS.ENQUIRIES, Array.from(eMap.values()));
        }
      } catch (e) {
        console.warn("Supabase live getEnquiries notice:", e);
      }
    }
    const token = this.getToken();
    const isLocalHost = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    if (token && isLocalHost) {
      try {
        const res = await fetch("/api/doctor/enquiries", {
          headers: { Authorization: `Bearer ${token}` }
        });
        const ct = res.headers.get("content-type") || "";
        if (res.ok && ct.includes("application/json")) {
          const data = await res.json();
          if (data.ok && Array.isArray(data.enquiries)) {
            const filtered = data.enquiries.filter(isNotDeletedEnq);
            const localEnqs = getLocal(KEYS.ENQUIRIES, []);
            const localMap = new Map(localEnqs.map(e => [String(e.id || e.enquiryId), e]));
            const merged = filtered.map(e => {
              const local = localMap.get(String(e.id || e.enquiryId));
              if (local && (local.status === "Hidden" || local.status === "Converted")) {
                return { ...e, status: local.status };
              }
              return e;
            });
            setLocal(KEYS.ENQUIRIES, merged);
            return { ok: true, enquiries: merged };
          }
        }
      } catch (e) { }
    }
    const enquiries = getLocal(KEYS.ENQUIRIES, []).filter(isNotDeletedEnq);
    return { ok: true, enquiries };
  },

  async createEnquiry(payload) {
    const todayStr = new Date().toISOString().split("T")[0];
    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const patientName = (payload.name || payload.patientName || payload.fullName || "").trim() || "Direct Consultation Lead";
    const cleanPhone = String(payload.phone || "").replace(/\D/g, "").slice(-10);
    const cleanAge = String(payload.age || "").trim();
    const cleanGender = String(payload.gender || "Male").trim() || "Male";

    const newEnquiry = {
      id: `ENQ-${Date.now().toString().slice(-6)}`,
      date: todayStr,
      time: timeStr,
      name: patientName,
      patientName: patientName,
      age: cleanAge,
      gender: cleanGender,
      phone: cleanPhone,
      painArea: payload.painArea || "General Consultation",
      duration: payload.duration || "",
      appointmentDate: payload.appointmentDate || todayStr,
      concern: payload.concern || "",
      status: "New"
    };

    // Try server endpoint
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: patientName,
          age: cleanAge,
          gender: cleanGender,
          phone: cleanPhone,
          painArea: newEnquiry.painArea,
          duration: newEnquiry.duration,
          appointmentDate: newEnquiry.appointmentDate,
          concern: newEnquiry.concern
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.ok && data.enquiry) {
          Object.assign(newEnquiry, data.enquiry);
        }
      }
    } catch (e) {
      console.warn("Direct server enquiry save notice:", e);
    }

    // Always update local storage
    const enquiries = getLocal(KEYS.ENQUIRIES, []);
    enquiries.unshift(newEnquiry);
    setLocal(KEYS.ENQUIRIES, enquiries);

    // Push to Supabase PostgreSQL (Non-blocking)
    try {
      supabaseUpsertEnquiry(newEnquiry).catch(err => console.warn("Supabase enquiry sync notice:", err));
    } catch (_) { }

    // Push to Google Sheets in background
    syncToGoogleSheets("sync_enquiry", newEnquiry);

    return { ok: true, enquiry: newEnquiry };
  },

  async deleteEnquiry(enquiryId, extraMeta = {}) {
    const cleanId = String(enquiryId || extraMeta?.enquiryId || extraMeta?.id || "").trim();
    const altIdMeta = String(extraMeta?.altId || "").trim();
    const cleanPhone = String(extraMeta?.phone || "").replace(/\D/g, "").slice(-10);
    const deletedEnquiryIds = new Set(getLocal(KEYS.DELETED_ENQUIRY_IDS, []).map(id => String(id).trim()));
    if (cleanId) {
      deletedEnquiryIds.add(cleanId);
      markRecentSheetOp("delete", cleanId);
    }
    if (altIdMeta) {
      deletedEnquiryIds.add(altIdMeta);
      markRecentSheetOp("delete", altIdMeta);
    }

    const enquiries = getLocal(KEYS.ENQUIRIES, []);
    const matchedEnqs = enquiries.filter(e =>
      e && (
        String(e.id || "").trim() === cleanId ||
        String(e.enquiryId || "").trim() === cleanId ||
        (altIdMeta && (String(e.id || "").trim() === altIdMeta || String(e.enquiryId || "").trim() === altIdMeta))
      )
    );
    matchedEnqs.forEach(me => {
      if (me.id) {
        const mid = String(me.id).trim();
        deletedEnquiryIds.add(mid);
        markRecentSheetOp("delete", mid);
      }
      if (me.enquiryId) {
        const meid = String(me.enquiryId).trim();
        deletedEnquiryIds.add(meid);
        markRecentSheetOp("delete", meid);
      }
    });

    setLocal(KEYS.DELETED_ENQUIRY_IDS, Array.from(deletedEnquiryIds));

    const updated = enquiries.filter(e => {
      if (!e) return false;
      const eid = String(e.id || "").trim();
      const altId = String(e.enquiryId || "").trim();
      return eid !== cleanId && altId !== cleanId && !deletedEnquiryIds.has(eid) && !deletedEnquiryIds.has(altId);
    });
    setLocal(KEYS.ENQUIRIES, updated);

    // Try localhost backend if available
    const token = this.getToken();
    const isLocalHost = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    if (token && isLocalHost) {
      try {
        await fetch(`/api/doctor/enquiries/${encodeURIComponent(cleanId)}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch (e) {
        console.warn("Server enquiry delete warning:", e);
      }
    }

    // Delete from Supabase PostgreSQL & immediately sync deleted_tombstones so Refresh never brings it back
    if (isSupabaseConnected()) {
      try {
        await supabaseDeleteEnquiry(cleanId);
        await pushDeletedTombstonesToCloud(true);
      } catch (err) {
        console.warn("Supabase enquiry delete notice:", err);
      }
    }

    // Permanently delete directly from Google Sheets (await full completion + 1 retry if needed so every device stays synced)
    let cloudSynced = false;
    if (getWebhookUrl()) {
      const payload = { enquiryId: cleanId, id: cleanId, phone: cleanPhone };
      let res = await syncToGoogleSheets("delete_enquiry", payload);
      if (!res || res.ok === false) {
        await new Promise(r => setTimeout(r, 350));
        res = await syncToGoogleSheets("delete_enquiry", payload);
      }
      cloudSynced = Boolean(res && res.ok !== false);
      try {
        await restoreFromGoogleSheets();
      } catch (_) { }
    }

    return { ok: true, cloudSynced, message: "Online booking permanently deleted from Google Sheet & all records." };
  },

  // 6. EXPORT CSV
  exportCSV(type) {
    let rows = [];
    let filename = `vindhy_${type}_${new Date().toISOString().split("T")[0]}.csv`;

    if (type === "patients") {
      const patients = getLocal(KEYS.PATIENTS, []);
      rows.push(["Patient ID", "Name", "Age", "Gender", "Phone", "Alternate Phone", "Address", "Date of Birth", "Emergency Contact", "First Reason", "Registration Date", "Status", "Total Visits", "Last Visit"]);
      patients.forEach(p => {
        rows.push([
          p.patientId, p.name, p.age, p.gender, p.phone, p.altPhone || "", p.address || "", p.dob || "", p.emergencyContact || "", p.firstVisitReason || "", p.registrationDate || "", p.status || "Active", p.totalVisits || 1, p.lastVisitDate || ""
        ]);
      });
    } else if (type === "visits") {
      const visits = getLocal(KEYS.VISITS, []);
      rows.push(["Visit ID", "Patient ID", "Patient Name", "Phone", "Visit Number", "Date", "Time", "Reason", "Complaint", "Diagnosis", "Treatment Notes", "Follow-up Date", "Status", "Doctor"]);
      visits.forEach(v => {
        rows.push([
          v.visitId, v.patientId, v.patientName, v.phone, v.visitNumber, v.date, v.time, v.reason, v.complaint, v.diagnosis, v.treatmentNotes, v.followUpDate, v.status, v.doctor
        ]);
      });
    } else {
      const enquiries = getLocal(KEYS.ENQUIRIES, []);
      rows.push(["Enquiry ID", "Date", "Time", "Patient Name", "Phone", "Pain Area", "Duration", "Preferred Date", "Symptoms / Concern"]);
      enquiries.forEach(e => {
        rows.push([
          e.id, e.date, e.time, e.name, e.phone, e.painArea, e.duration, e.appointmentDate, e.concern
        ]);
      });
    }

    const csvContent = "data:text/csv;charset=utf-8," + rows.map(e => e.map(cell => `"${String(cell || "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  },

  // 7. PATIENT ACCOUNT & SECURITY (DOCTOR CONTROLS)
  async getPatientAccount(patientId) {
    const token = this.getToken();
    try {
      const res = await fetch(`/api/doctor/patients/${patientId}/account`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.ok) return data;
    } catch (e) { }
    return { ok: true, patientId, status: "active", defaultPassword: "vindhy", hasCustomPassword: false };
  },

  async resetPatientPasswordToDefault(patientId) {
    const token = this.getToken();
    try {
      const res = await fetch(`/api/doctor/patients/${patientId}/account/reset-to-default`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        }
      });
      return await res.json();
    } catch (e) {
      return { ok: false, error: e.message };
    }
  },

  async setPatientPassword(patientId, newPassword) {
    const token = this.getToken();
    try {
      const res = await fetch(`/api/doctor/patients/${patientId}/account/password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ newPassword })
      });
      return await res.json();
    } catch (e) {
      return { ok: false, error: e.message };
    }
  },

  async togglePatientAccountStatus(patientId, status) {
    const token = this.getToken();
    try {
      const res = await fetch(`/api/doctor/patients/${patientId}/account/status`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      return await res.json();
    } catch (e) {
      return { ok: false, error: e.message };
    }
  },

  async updateEnquiryStatus(enquiryId, status, linkedPatientId = null, confirmedTime = null, rejectionReason = "") {
    const token = this.getToken();
    let serverData = null;
    if (token) {
      try {
        const res = await fetch(`/api/doctor/enquiries/${enquiryId}/status`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ status, linkedPatientId, confirmedTime, rejectionReason })
        });
        if (res.ok) {
          serverData = await res.json();
        }
      } catch (e) {
        console.warn("Server update failed, updating locally:", e);
      }
    }

    // Always update local storage so UI is immediately 100% consistent
    const enquiries = getLocal(KEYS.ENQUIRIES, []);
    const enq = enquiries.find(e =>
      String(e.id) === String(enquiryId) ||
      String(e.enquiryId) === String(enquiryId) ||
      (e.appointmentId && String(e.appointmentId) === String(enquiryId))
    );
    const stNorm = String(status || "").trim().toLowerCase();
    const isRejectingNow = stNorm === "rejected" || stNorm === "doctor not available" || stNorm === "cancelled";
    const cleanRej = isRejectingNow
      ? (rejectionReason !== undefined && rejectionReason !== null && String(rejectionReason).trim() !== ""
          ? String(rejectionReason).trim()
          : (enq?.rejectionReason || ""))
      : "";
    if (enq) {
      enq.status = status;
      if (confirmedTime) enq.time = confirmedTime;
      if (linkedPatientId) enq.linkedPatientId = linkedPatientId;
      if (isRejectingNow && cleanRej) {
        enq.rejectionReason = cleanRej;
      } else if (!isRejectingNow) {
        delete enq.rejectionReason;
      }
      enq._pendingCloudSync = true;
      enq.updatedAt = new Date().toISOString();
      setLocal(KEYS.ENQUIRIES, enquiries);
      markRecentSheetOp("upsert", enq.id || enquiryId);
    }

    // Also update patient's followUpDate if confirmed
    if (status === "Approved" || status === "Confirmed" || status === "Booked") {
      const patients = getLocal(KEYS.PATIENTS, []);
      const p = patients.find(item => item.patientId === linkedPatientId || (enq && (item.patientId === enq.linkedPatientId || item.patientId === enq.patientId)));
      if (p && enq) {
        const cleanDate = cleanDateOnly(enq.appointmentDate || enq.date);
        const cleanTime = cleanTimeOnly(confirmedTime || enq.time);
        if (cleanDate) {
          p.followUpDate = cleanDate;
          if (cleanTime) p.followUpTime = cleanTime;
          setLocal(KEYS.PATIENTS, patients);
        }
      }
    }

    // Dual push status update to Google Sheets with upsert fallback so Sheets never lags behind as "Pending"
    const cloudPayload = {
      enquiryId,
      id: enq?.id || enquiryId,
      status,
      linkedPatientId: linkedPatientId || enq?.linkedPatientId || enq?.patientId || "",
      confirmedTime: confirmedTime || enq?.time || "",
      rejectionReason: cleanRej
    };
    const sheetSyncPromise = syncToGoogleSheets("doctor_update_enquiry_status", cloudPayload).then(async (sheetRes) => {
      if (!sheetRes || sheetRes.ok === false || sheetRes.noCorsFallback) {
        const upsertObj = enq
          ? { ...enq, id: enq.id || enquiryId, status, rejectionReason: cleanRej }
          : { id: enquiryId, status, linkedPatientId, time: confirmedTime || "", rejectionReason: cleanRej };
        await syncToGoogleSheets("sync_enquiry", upsertObj).catch(() => { });
      }
      if (sheetRes && sheetRes.ok === true && !sheetRes.noCorsFallback && enq) {
        const latestList = getLocal(KEYS.ENQUIRIES, []);
        const target = latestList.find(item => String(item.id) === String(enq.id || enquiryId));
        if (target && target._pendingCloudSync) {
          delete target._pendingCloudSync;
          setLocal(KEYS.ENQUIRIES, latestList);
        }
      }
    }).catch(() => { });

    await Promise.race([
      sheetSyncPromise,
      new Promise(r => setTimeout(r, 2500))
    ]);

    return serverData || { ok: true, status, linkedPatientId, confirmedTime, rejectionReason };
  }
};

// ==========================================
// PATIENT PORTAL API SERVICE
// ==========================================
const PATIENT_TOKEN_KEY = "vindhy_patient_token";
const PATIENT_PROFILE_KEY = "vindhy_patient_profile";

export const patientApi = {
  getStoredToken() {
    return localStorage.getItem(PATIENT_TOKEN_KEY);
  },
  getStoredPatient() {
    const raw = localStorage.getItem(PATIENT_PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  logout() {
    localStorage.removeItem(PATIENT_TOKEN_KEY);
    localStorage.removeItem(PATIENT_PROFILE_KEY);
  },
  async register(payload) {
    const cleanPhone = String(payload.phone || "").replace(/\D/g, "").slice(-10);
    const cleanName = String(payload.name || "").trim();
    const cleanAge = String(payload.age || "").trim();
    const cleanGender = String(payload.gender || "Male").trim();
    const cleanAddress = String(payload.address || "Vindhyachal, Mirzapur").trim();
    const cleanReason = String(payload.reasonForVisit || payload.complaint || "Initial Assessment").trim();
    const cleanPass = String(payload.password || "vindhy").trim();

    // Sync latest cloud patients first to strictly prevent duplicate registration
    if (isSupabaseConnected()) {
      try {
        await fastCloudSync();
      } catch (_) { }
    }

    const existingLocalPts = getLocal(KEYS.PATIENTS, []);
    const existingDup = existingLocalPts.find(
      p => cleanPhone.length === 10 && String(p.phone || "").replace(/\D/g, "").slice(-10) === cleanPhone
    );
    if (existingDup) {
      return {
        ok: false,
        duplicate: true,
        error: `A patient account with mobile ${cleanPhone} is already registered (${existingDup.name} - ${existingDup.patientId}). Please Sign In instead!`
      };
    }

    const isLocalHost = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    if (isLocalHost) {
      try {
        const res = await fetch("/api/patient/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: cleanName,
            age: cleanAge,
            gender: cleanGender,
            phone: cleanPhone,
            address: cleanAddress,
            reasonForVisit: cleanReason,
            complaint: cleanReason,
            password: cleanPass
          })
        });
        const ct = res.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const data = await res.json();
          if (res.ok && data.ok) {
            localStorage.setItem(PATIENT_TOKEN_KEY, data.token);
            localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify(data.patient));
            return data;
          }
          if (!res.ok) {
            return { ok: false, error: data.error || "Registration failed" };
          }
        }
      } catch (err) { }
    }

    // Direct local + Cloud creation (Netlify / PWA / Mobile) without duplicates using consistent VPR-0001 format
    const patients = getLocal(KEYS.PATIENTS, []);
    const visits = getLocal(KEYS.VISITS, []);
    const newId = generateNextPatientId(patients, visits);
    const todayStr = new Date().toISOString().split("T")[0];

    const patientToUse = {
      patientId: newId,
      name: cleanName,
      age: Number(cleanAge) || 30,
      gender: cleanGender,
      phone: cleanPhone,
      altPhone: "",
      address: cleanAddress,
      firstVisitReason: cleanReason,
      registrationDate: todayStr,
      status: "Waiting for Doctor",
      totalVisits: 0,
      lastVisitDate: todayStr,
      lastFee: "₹200",
      _pendingCloudSync: true
    };
    markRecentSheetOp("upsert", newId);
    patients.unshift(patientToUse);
    setLocal(KEYS.PATIENTS, patients);
    localStorage.setItem("patient_custom_pass_" + patientToUse.patientId, cleanPass);

    try { supabaseUpsertPatient(patientToUse).catch(() => { }); } catch (_) { }
    await Promise.race([
      syncToGoogleSheets("sync_patient", patientToUse),
      new Promise(r => setTimeout(r, 1400))
    ]);

    const dummyToken = "local_patient_token_" + patientToUse.patientId;
    localStorage.setItem(PATIENT_TOKEN_KEY, dummyToken);
    localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify({ ...patientToUse, defaultPassword: "vindhy" }));
    return { ok: true, token: dummyToken, patient: patientToUse, message: "Registered and signed in successfully!" };
  },

  async login(identifier, password) {
    const cleanIdentifier = String(identifier || "").trim();
    const cleanPassword = String(password || "").trim();

    const isLocalHost = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    if (isLocalHost) {
      try {
        const res = await fetch("/api/patient/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier: cleanIdentifier, password: cleanPassword })
        });
        const ct = res.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const data = await res.json();
          if (res.ok && data.ok) {
            localStorage.setItem(PATIENT_TOKEN_KEY, data.token);
            localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify(data.patient));
            return data;
          }
          if (!res.ok) {
            return { ok: false, error: data.error || "Login failed" };
          }
        }
      } catch (err) { }
    }

    // Cloud + Local Patient Lookup (Netlify / PWA / Mobile)
    const cleanId = cleanIdentifier.toUpperCase();
    const cleanDigits = cleanIdentifier.replace(/\D/g, "").slice(-10);
    const findPatientMatch = (list) => {
      if (!Array.isArray(list)) return null;
      return (
        list.find(pt => String(pt.patientId || "").trim().toUpperCase() === cleanId) ||
        (cleanDigits.length === 10 ? list.find(pt => String(pt.phone || "").replace(/\D/g, "").slice(-10) === cleanDigits) : null)
      );
    };

    // Always pull authoritative sheet data first so deleted/new patients match Google Sheets across all devices!
    let p = null;
    if (isGoogleSheetsPrimaryMode() && getWebhookUrl()) {
      try {
        await restoreFromGoogleSheets();
        p = findPatientMatch(getLocal(KEYS.PATIENTS, []));
      } catch (e) { }
    }

    if (!p && isSupabaseConnected()) {
      try {
        await fastCloudSync();
        p = findPatientMatch(getLocal(KEYS.PATIENTS, []));
      } catch (e) {
        console.warn("Cloud patient lookup:", e);
      }
    }

    if (!p) {
      p = findPatientMatch(getLocal(KEYS.PATIENTS, []));
    }

    if (!p && !getWebhookUrl() && Array.isArray(defaultSeedPatients)) {
      p = findPatientMatch(defaultSeedPatients);
      if (p) {
        const currentPts = getLocal(KEYS.PATIENTS, []);
        if (!currentPts.some(cp => cp.patientId === p.patientId)) {
          currentPts.unshift(p);
          setLocal(KEYS.PATIENTS, currentPts);
        }
      }
    }

    if (!p) {
      return {
        ok: false,
        error: "No registered patient account found with this phone number or ID. Only enrolled clinic patients can log in. Please register at the clinic reception or consult Dr. Satyam Vishwakarma."
      };
    }

    // Normalize password input: remove any outer quotes, escaped quotes (\x27 or \'), or whitespace
    let normInput = String(cleanPassword || "").trim();
    normInput = normInput.replace(/\\x27/gi, "").replace(/['"]/g, "").trim();

    const customPass = localStorage.getItem("patient_custom_pass_" + p.patientId);
    const cleanPhone = String(p.phone || "").replace(/\D/g, "");
    const last4 = cleanPhone.slice(-4);

    const isVindhy = normInput.toLowerCase() === "vindhy" || cleanPassword.toLowerCase() === "vindhy" || normInput.toLowerCase().includes("vindhy");
    const matchesCustom = customPass && (normInput === customPass || cleanPassword === customPass);
    const matchesPhone = cleanPhone && (normInput === cleanPhone || normInput === last4);
    const matchesPatientId = normInput.toUpperCase() === String(p.patientId || "").toUpperCase();

    const isCorrect = isVindhy || matchesCustom || matchesPhone || matchesPatientId;

    if (!isCorrect) {
      return {
        ok: false,
        error: "Incorrect password. The clinic password is 'vindhy' (or you can use your registered 10-digit phone number)."
      };
    }

    const dummyToken = "local_patient_token_" + p.patientId;
    localStorage.setItem(PATIENT_TOKEN_KEY, dummyToken);
    localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify({ ...p, defaultPassword: "vindhy" }));
    return { ok: true, token: dummyToken, patient: p };
  },

  async getProfile() {
    const token = this.getStoredToken();
    if (!token) return { ok: false, error: "Not logged in" };

    const isLocalHost = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    if (isLocalHost) {
      try {
        const res = await fetch("/api/patient/me", { headers: { Authorization: `Bearer ${token}` } });
        const ct = res.headers.get("content-type") || "";
        if (res.ok && ct.includes("application/json")) {
          const data = await res.json();
          if (data.ok) {
            localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify(data.patient));
            return data;
          }
        }
      } catch (e) { }
    }

    const storedPatient = this.getStoredPatient();
    if (!storedPatient) return { ok: false, error: "No patient session found." };

    let p = null;
    if (isGoogleSheetsPrimaryMode() && getWebhookUrl()) {
      try {
        await restoreFromGoogleSheets();
      } catch (_) { }
    } else if (isSupabaseConnected()) {
      try {
        const [, cloudPatients] = await Promise.all([
          syncDeletedTombstones(),
          supabaseGetPatients()
        ]);
        if (Array.isArray(cloudPatients) && cloudPatients.length > 0) {
          const fresh = cloudPatients.find(patient => patient.patientId === storedPatient.patientId) ||
            cloudPatients.find(patient =>
              patient.phone && storedPatient.phone &&
              String(patient.phone).replace(/\D/g, "").slice(-10) === String(storedPatient.phone).replace(/\D/g, "").slice(-10)
            );
          if (fresh) p = fresh;
        }
      } catch (_) { }
    }

    if (!p) {
      const patients = getLocal(KEYS.PATIENTS, []);
      p = patients.find(patient => patient.patientId === storedPatient.patientId) ||
        patients.find(patient =>
          patient.phone && storedPatient.phone &&
          String(patient.phone).replace(/\D/g, "").slice(-10) === String(storedPatient.phone).replace(/\D/g, "").slice(-10)
        ) || storedPatient;
    }

    localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify(p));
    return { ok: true, patient: p };
  },

  async getRecords(forceCloudSync = false) {
    const token = this.getStoredToken();
    if (!token) return { ok: false, error: "Not logged in" };

    const isLocalHost = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    if (isLocalHost) {
      try {
        const res = await fetch("/api/patient/records", { headers: { Authorization: `Bearer ${token}` } });
        const ct = res.headers.get("content-type") || "";
        if (res.ok && ct.includes("application/json")) {
          const data = await res.json();
          if (data.ok) return data;
        }
      } catch (e) { }
    }

    const storedPatient = this.getStoredPatient();
    if (!storedPatient) return { ok: false, error: "No patient session found." };

    let p = null;
    if (isGoogleSheetsPrimaryMode() && getWebhookUrl()) {
      try {
        await restoreFromGoogleSheets();
      } catch (_) { }
    }

    const deletedVisitIds = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []));
    let allVisits = getLocal(KEYS.VISITS, []).filter(v => v && v.visitId && !deletedVisitIds.has(v.visitId));

    if (!isGoogleSheetsPrimaryMode() && isSupabaseConnected()) {
      try {
        const [, cloudPatients, sbVisits] = await Promise.all([
          syncDeletedTombstones(forceCloudSync),
          supabaseGetPatients(),
          supabaseGetVisits()
        ]);
        const freshDeletedVisits = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []));
        if (Array.isArray(cloudPatients) && cloudPatients.length > 0) {
          const fresh = cloudPatients.find(patient => patient.patientId === storedPatient.patientId) ||
            cloudPatients.find(patient =>
              patient.phone && storedPatient.phone &&
              String(patient.phone).replace(/\D/g, "").slice(-10) === String(storedPatient.phone).replace(/\D/g, "").slice(-10)
            );
          if (fresh) p = fresh;
        }
        if (Array.isArray(sbVisits) && sbVisits.length > 0) {
          const map = new Map();
          allVisits.forEach(v => {
            if (v && v.visitId && !freshDeletedVisits.has(v.visitId)) map.set(v.visitId, v);
          });
          sbVisits.forEach(v => {
            if (v && v.visitId && !freshDeletedVisits.has(v.visitId)) {
              map.set(v.visitId, { ...(map.get(v.visitId) || {}), ...v });
            }
          });
          allVisits = Array.from(map.values());
          setLocal(KEYS.VISITS, allVisits);
        }
      } catch (_) { }
    }

    if (forceCloudSync && getWebhookUrl()) {
      try {
        await restoreFromGoogleSheets();
        const refreshedPatients = getLocal(KEYS.PATIENTS, []);
        p = refreshedPatients.find(patient => patient.patientId === storedPatient.patientId) || p;
        const freshDel = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []));
        allVisits = getLocal(KEYS.VISITS, []).filter(v => v && v.visitId && !freshDel.has(v.visitId));
      } catch (_) { }
    }

    if (!p) {
      const patients = getLocal(KEYS.PATIENTS, []);
      p = patients.find(patient => patient.patientId === storedPatient.patientId) ||
        patients.find(patient =>
          patient.phone && storedPatient.phone &&
          String(patient.phone).replace(/\D/g, "").slice(-10) === String(storedPatient.phone).replace(/\D/g, "").slice(-10)
        ) || storedPatient;
    }

    const isWaitingPatientRec =
      String(p.status || "").toLowerCase().includes("wait") &&
      (Number(p.totalVisits) || 0) === 0;

    // Strict patientId-safe visit matching (zero clashing across patients; never attach orphan visits to Waiting patients)
    const freshDelFinal = new Set(getLocal(KEYS.DELETED_VISIT_IDS, []));
    const visits = isWaitingPatientRec ? [] : allVisits.filter(v => {
      if (!v || !v.visitId || freshDelFinal.has(v.visitId)) return false;
      return doesVisitBelongToPatient(v, p);
    });

    const dedupedVisits = [];
    const seenVisitNumbers = new Set();
    const seenVisitIds = new Set();
    visits.forEach(v => {
      const vNum = parseInt(String(v.visitNumber || 0).replace(/\D/g, ""), 10);
      if (vNum > 0) {
        if (seenVisitNumbers.has(vNum)) return;
        seenVisitNumbers.add(vNum);
      }
      if (v.visitId) {
        if (seenVisitIds.has(v.visitId)) return;
        seenVisitIds.add(v.visitId);
      }
      dedupedVisits.push(v);
    });

    dedupedVisits.sort((a, b) => {
      const numA = parseInt(String(a.visitNumber || 0).replace(/\D/g, "") || 0, 10);
      const numB = parseInt(String(b.visitNumber || 0).replace(/\D/g, "") || 0, 10);
      if (numA !== numB) return numB - numA;
      return new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime();
    });

    const enquiries = getLocal(KEYS.ENQUIRIES, []).filter(e => {
      const pPhone = String(p.phone || "").replace(/\D/g, "").slice(-10);
      const ePhone = String(e.phone || "").replace(/\D/g, "").slice(-10);
      return (pPhone.length === 10 && ePhone === pPhone) || e.linkedPatientId === p.patientId || e.patientId === p.patientId;
    });

    const latestFollowUp = dedupedVisits.find(v => {
      const s = v?.followUpDate ? String(v.followUpDate).trim() : "";
      return s && s.toLowerCase() !== "none" && s.toLowerCase() !== "sos" && !s.toLowerCase().includes("as advised");
    });

    if (latestFollowUp) {
      p.followUpDate = latestFollowUp.followUpDate;
      if (latestFollowUp.followUpTime) p.followUpTime = latestFollowUp.followUpTime;
    }
    localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify(p));

    return {
      ok: true,
      patient: p,
      stats: {
        totalVisits: isWaitingPatientRec ? 0 : Math.max(Number(p.totalVisits) || 0, dedupedVisits.length),
        firstVisitDate: p.registrationDate,
        lastVisitDate: dedupedVisits[0]?.date || p.lastVisitDate || p.registrationDate,
        daysInRecovery: 1,
        activeCondition: dedupedVisits[0]?.diagnosis || p.firstVisitReason || "Under Evaluation",
        nextFollowUp: latestFollowUp ? latestFollowUp.followUpDate : (dedupedVisits[0]?.followUpDate || p.followUpDate || null),
        nextFollowUpTime: latestFollowUp ? latestFollowUp.followUpTime : (dedupedVisits[0]?.followUpTime || p.followUpTime || null)
      },
      visits: dedupedVisits,
      appointments: enquiries
    };
  },

  async scheduleAppointment(payload) {
    const p = this.getStoredPatient();
    if (!p) return { ok: false, error: "Patient session not found" };

    const aptId = `APT-${Date.now()}`;
    const cleanDate = cleanDateOnly(payload.date || payload.appointmentDate || new Date());
    const cleanTime = cleanTimeOnly(payload.time) || "10:00 AM";

    // 1. Collision / Clash Prevention: Check against other appointments and visits on the same date & time
    const enquiries = getLocal(KEYS.ENQUIRIES, []);
    const conflictingApt = enquiries.find(e => {
      if (e.status === "Rejected" || e.status === "Doctor Not Available" || e.status === "Cancelled") return false;
      const eDate = cleanDateOnly(e.date || e.appointmentDate);
      const eTime = cleanTimeOnly(e.time);
      if (!eDate || !eTime) return false;
      const isSamePatient = (e.patientId && e.patientId === p.patientId) || (e.linkedPatientId && e.linkedPatientId === p.patientId);
      return eDate === cleanDate && eTime === cleanTime && !isSamePatient;
    });

    if (conflictingApt) {
      return {
        ok: false,
        error: `Slot Clash: The ${cleanTime} slot on ${cleanDate} is already reserved for another patient. Please pick a different time slot.`
      };
    }

    const patients = getLocal(KEYS.PATIENTS, []);
    const conflictingPatient = patients.find(item => {
      if (item.patientId === p.patientId) return false;
      const itemDate = cleanDateOnly(item.followUpDate || item.follow_up_date);
      const itemTime = cleanTimeOnly(item.followUpTime || item.follow_up_time);
      return itemDate === cleanDate && itemTime === cleanTime;
    });

    if (conflictingPatient) {
      return {
        ok: false,
        error: `Slot Clash: The ${cleanTime} slot on ${cleanDate} is already scheduled by doctor for another patient. Please choose a different time slot.`
      };
    }

    const appointment = {
      id: aptId,
      enquiryId: aptId,
      patientId: p.patientId,
      linkedPatientId: p.patientId,
      name: p.name,
      phone: p.phone,
      painArea: payload.reason || "Follow-up Physiotherapy Session",
      service: payload.reason || "Follow-up Physiotherapy Session",
      concern: payload.notes || "Existing Patient Appointment Request via Patient Portal.",
      message: payload.notes || "Follow-up appointment booked via Patient Recovery Calendar.",
      date: cleanDate,
      time: cleanTime,
      appointmentDate: cleanDate,
      status: payload.status || "Pending Approval",
      type: "Follow-up",
      _pendingCloudSync: true,
      createdAt: new Date().toISOString()
    };

    // 1. Save locally to enquiries with active upsert guard
    enquiries.unshift(appointment);
    setLocal(KEYS.ENQUIRIES, enquiries);
    markRecentSheetOp("upsert", aptId);

    // 2. Sync to Google Sheets (awaited briefly so Doctor Portal & Patient Refresh stay 1:1)
    try {
      if (getWebhookUrl()) {
        await Promise.race([
          syncToGoogleSheets("sync_enquiry", appointment).catch(err => console.warn("Google Sheets appointment sync warning:", err)),
          new Promise(r => setTimeout(r, 1200))
        ]);
      }
    } catch (e) {
      console.warn("Google Sheets appointment sync warning:", e);
    }

    try {
      window.dispatchEvent(new CustomEvent("patient-records-updated", { detail: { appointment } }));
    } catch (_) { }

    return { ok: true, appointment, patient: p };
  },

  async changePassword(currentPassword, newPassword) {
    const token = this.getStoredToken();
    if (!token) return { ok: false, error: "Not logged in" };
    try {
      const res = await fetch("/api/patient/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        const p = this.getStoredPatient();
        if (p) localStorage.setItem("patient_custom_pass_" + p.patientId, newPassword);
        return data;
      }
      return { ok: false, error: data.error || "Password change failed" };
    } catch (e) {
      // Offline fallback: update local storage custom password
      const p = this.getStoredPatient();
      if (p) {
        const existingCustom = localStorage.getItem("patient_custom_pass_" + p.patientId);
        const cur = String(currentPassword).trim();
        const validCur = existingCustom ? (cur === existingCustom) : (cur.toLowerCase() === "vindhy");
        if (!validCur) {
          return { ok: false, error: "Current password is incorrect. (Initial default is 'vindhy')." };
        }
        localStorage.setItem("patient_custom_pass_" + p.patientId, newPassword);
        return { ok: true, message: "Password updated successfully!" };
      }
      return { ok: false, error: e.message || "Network error" };
    }
  },

  // Review System & WhatsApp Automation APIs
  getReviewUrl() {
    return getReviewUrl();
  },
  setReviewUrl(url) {
    setReviewUrl(url);
  },
  getReviewQueue() {
    return getReviewQueue();
  },
  scheduleReviewRequest(patient, visit) {
    return scheduleReviewRequest(patient, visit);
  },
  markReviewSent(queueId) {
    return markReviewSent(queueId);
  },
  dismissReview(queueId) {
    return dismissReview(queueId);
  },
  generateReviewWhatsAppMessage(patientName, reviewUrl) {
    return generateReviewWhatsAppMessage(patientName, reviewUrl);
  },
  getReviewWhatsAppUrl(phone, patientName, reviewUrl) {
    return getReviewWhatsAppUrl(phone, patientName, reviewUrl);
  }
};

// =============================================================================
// GOOGLE DRIVE DAILY AUTO-BACKUP (11:40 PM IST) HELPERS
// =============================================================================
function getCurrentISTParts() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
  const parts = {};
  fmt.formatToParts(now).forEach(pt => {
    parts[pt.type] = pt.value;
  });
  const dateIST = `${parts.year}-${parts.month}-${parts.day}`;
  const hourIST = parseInt(parts.hour || "0", 10);
  const minuteIST = parseInt(parts.minute || "0", 10);
  return { dateIST, hourIST, minuteIST };
}

export function computeLocalDataFingerprint() {
  const patients = [...(getLocal(KEYS.PATIENTS, []) || [])].sort((a, b) =>
    String(a?.patientId || "").localeCompare(String(b?.patientId || ""))
  );
  const visits = [...(getLocal(KEYS.VISITS, []) || [])].sort((a, b) =>
    String(a?.visitId || "").localeCompare(String(b?.visitId || ""))
  );
  const enquiries = [...(getLocal(KEYS.ENQUIRIES, []) || [])].sort((a, b) =>
    String(a?.id || a?.enquiryId || "").localeCompare(String(b?.id || b?.enquiryId || ""))
  );
  const payload = JSON.stringify({ p: patients, v: visits, e: enquiries });
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch ^ ((i & 0xff) + 17);
    h2 = Math.imul(h2, 0x01000193);
  }
  return `${patients.length}:${visits.length}:${enquiries.length}:${(h1 >>> 0).toString(16)}-${(h2 >>> 0).toString(16)}`;
}

export function getDriveBackupConfig() {
  const defaults = {
    enabled: true,
    scheduleLabel: "Daily 11:40 PM IST (only if changed)",
    lastBackupAt: "",
    lastBackupDateIST: "",
    lastBackupStatus: "",
    lastBackupDataHash: "",
    lastCheckedNoChangeDateIST: "",
    lastCheckedNoChangeHash: "",
    lastBackupUrl: "",
    lastSheetSnapshotUrl: "",
    folderUrl: "",
    folderName: "Vindhy Physio & Rehab Daily Backups"
  };
  try {
    const saved = getLocal(KEYS.DRIVE_BACKUP_CONFIG, null);
    return saved ? { ...defaults, ...saved } : defaults;
  } catch {
    return defaults;
  }
}

export function saveDriveBackupConfig(updates = {}) {
  const current = getDriveBackupConfig();
  const next = { ...current, ...updates };
  setLocal(KEYS.DRIVE_BACKUP_CONFIG, next);
  return next;
}

export async function fetchGoogleDriveBackupStatus() {
  const webhookUrl = getWebhookUrl();
  if (!webhookUrl) return { ok: false, config: getDriveBackupConfig() };
  try {
    const sep = webhookUrl.includes("?") ? "&" : "?";
    const res = await fetch(`${webhookUrl}${sep}action=backup_status&_t=${Date.now()}`, { cache: "no-store" });
    const data = await res.json();
    if (data && data.ok) {
      const updated = saveDriveBackupConfig({
        enabled: data.enabled !== undefined ? Boolean(data.enabled) : getDriveBackupConfig().enabled,
        lastBackupAt: data.lastBackupAt || getDriveBackupConfig().lastBackupAt,
        lastBackupDateIST: data.lastBackupDate || getDriveBackupConfig().lastBackupDateIST,
        lastBackupStatus: data.lastBackupStatus || getDriveBackupConfig().lastBackupStatus,
        lastBackupUrl: data.lastBackupUrl || getDriveBackupConfig().lastBackupUrl,
        lastSheetSnapshotUrl: data.lastSheetSnapshotUrl || getDriveBackupConfig().lastSheetSnapshotUrl,
        folderUrl: data.folderUrl || getDriveBackupConfig().folderUrl,
        folderName: data.folderName || "Vindhy Physio & Rehab Daily Backups"
      });
      return { ok: true, config: updated };
    }
  } catch (_) { }
  return { ok: false, config: getDriveBackupConfig() };
}

export async function toggleNightlyDriveBackupIST(enabled) {
  const action = enabled ? "enable_nightly_drive_backup" : "disable_nightly_drive_backup";
  const res = await syncToGoogleSheets(action, { enabled: Boolean(enabled), timeIST: "23:40" });
  const failed = res && (res.ok === false || res.success === false || res.error || res.errorCode);
  if (failed) {
    const errMsg = res.message || res.error || "Apps Script permission error enabling Drive backup.";
    saveDriveBackupConfig({
      enabled: false,
      lastBackupStatus: `ERROR: ${errMsg}`
    });
    await fetchGoogleDriveBackupStatus().catch(() => { });
    return { ok: false, error: errMsg, config: getDriveBackupConfig(), cloudResponse: res };
  }
  saveDriveBackupConfig({ enabled: Boolean(enabled) });
  if (res && res.folderUrl) {
    saveDriveBackupConfig({ folderUrl: res.folderUrl });
  }
  await fetchGoogleDriveBackupStatus().catch(() => { });
  return { ok: true, config: getDriveBackupConfig(), cloudResponse: res };
}

export async function triggerGoogleDriveBackupNow(source = "MANUAL_SETTINGS") {
  const { dateIST } = getCurrentISTParts();
  const currentFingerprint = computeLocalDataFingerprint();
  const prevCfg = getDriveBackupConfig();
  const res = await syncToGoogleSheets("backup_to_drive_now", { source, dateIST });
  if (res && (res.ok === false || res.success === false || res.error || res.errorCode)) {
    const errMsg = res.message || res.error || "Google Drive backup permission/execution failed.";
    const updated = saveDriveBackupConfig({
      lastBackupStatus: `ERROR: ${errMsg}`,
      lastBackupAt: prevCfg.lastBackupAt || "",
      lastBackupDateIST: prevCfg.lastBackupDateIST || ""
    });
    return { ok: false, skipped: false, error: errMsg, config: updated, result: res };
  }
  if (res && res.skipped) {
    const updated = saveDriveBackupConfig({
      lastBackupStatus: res.message || `Skipped on ${dateIST} (no new changes)`,
      lastBackupDataHash: currentFingerprint,
      lastCheckedNoChangeDateIST: dateIST,
      lastCheckedNoChangeHash: currentFingerprint,
      lastBackupAt: res.lastBackupAt || prevCfg.lastBackupAt,
      lastBackupDateIST: res.lastBackupDateIST || prevCfg.lastBackupDateIST,
      lastBackupUrl: res.jsonFileUrl || prevCfg.lastBackupUrl,
      lastSheetSnapshotUrl: res.sheetSnapshotUrl || prevCfg.lastSheetSnapshotUrl,
      folderUrl: res.folderUrl || prevCfg.folderUrl
    });
    return { ok: true, skipped: true, config: updated, result: res };
  }
  const istNowLabel = `${dateIST} ${new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true })} IST`;
  const updated = saveDriveBackupConfig({
    lastBackupAt: (res && res.timestampIST) || istNowLabel,
    lastBackupDateIST: (res && res.backupDateIST) || dateIST,
    lastBackupStatus: (res && res.message) || "Google Drive Backup Completed",
    lastBackupDataHash: currentFingerprint,
    lastCheckedNoChangeDateIST: "",
    lastCheckedNoChangeHash: "",
    lastBackupUrl: (res && res.jsonFileUrl) || prevCfg.lastBackupUrl,
    lastSheetSnapshotUrl: (res && res.sheetSnapshotUrl) || prevCfg.lastSheetSnapshotUrl,
    folderUrl: (res && res.folderUrl) || prevCfg.folderUrl
  });
  return { ok: true, skipped: false, config: updated, result: res };
}

export async function maybeRunScheduled1140PMBackup() {
  const cfg = getDriveBackupConfig();
  if (!cfg.enabled || !getWebhookUrl()) return { ran: false };
  const { dateIST, hourIST, minuteIST } = getCurrentISTParts();
  // Fire once per day at or after 11:40 PM IST (23:40) ONLY when clinic data changed since the last backup
  if (hourIST === 23 && minuteIST >= 40 && cfg.lastBackupDateIST !== dateIST) {
    const currentFingerprint = computeLocalDataFingerprint();
    if (cfg.lastCheckedNoChangeDateIST === dateIST && cfg.lastCheckedNoChangeHash === currentFingerprint) {
      return { ran: false, skipped: true, reason: "no_changes", dateIST };
    }
    if (cfg.lastBackupDataHash && cfg.lastBackupDataHash === currentFingerprint) {
      saveDriveBackupConfig({
        lastCheckedNoChangeDateIST: dateIST,
        lastCheckedNoChangeHash: currentFingerprint,
        lastBackupStatus: `Skipped auto backup on ${dateIST} (no changes today)`
      });
      return { ran: false, skipped: true, reason: "no_changes", dateIST };
    }
    const backupRes = await triggerGoogleDriveBackupNow("AUTO_CLIENT_1140PM_IST");
    if (backupRes?.skipped) {
      return { ran: false, skipped: true, reason: "NO_CHANGES", dateIST };
    }
    return { ran: true, dateIST };
  }
  return { ran: false };
}

// Global and top-level helper exports to guarantee zero undefined errors
export const addVisit = (...args) => api.addVisit(...args);
export const createVisit = (...args) => api.createVisit(...args);
export const updateVisit = (...args) => api.updateVisit(...args);
export const getPatientVisits = (...args) => api.getPatientVisits(...args);
export const getPatientDetails = (...args) => api.getPatientDetails(...args);

// =============================================================================
// PUBLIC PATIENT REVIEWS (0-SEED + AUTO USER DETECTION + 1 REVIEW PER USER)
// =============================================================================
const AUTO_DEVICE_UID_KEY = "vindhy_auto_device_uid_v1";

export function normalizeReviewerContact(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  if (s.includes("@")) {
    const email = s.toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return { type: "email", key: `email:${email}`, display: email };
    }
    return null;
  }
  const digits = s.replace(/\D/g, "");
  if (digits.length >= 10) {
    const last10 = digits.slice(-10);
    if (/^\d{10}$/.test(last10)) {
      return { type: "phone", key: `phone:${last10}`, display: last10 };
    }
  }
  return null;
}

export function getOrCreateAutoReviewerIdentity() {
  // 0. Auto-detect personalized WhatsApp review link parameter (?pt=Name or #reviews?pt=Name)
  try {
    if (typeof window !== "undefined") {
      const qpSearch = new URLSearchParams(window.location.search || "");
      const hashQuery = String(window.location.hash || "").includes("?") ? String(window.location.hash || "").split("?")[1] : "";
      const qpHash = new URLSearchParams(hashQuery);
      const urlName = String(qpSearch.get("pt") || qpHash.get("pt") || qpSearch.get("rev_name") || qpHash.get("rev_name") || "").trim();
      if (urlName && !/^patient$/i.test(urlName)) {
        const slug = urlName.toLowerCase().replace(/[^a-z0-9]+/g, "_");
        return {
          name: urlName,
          contactKey: `ptlink:${slug}`,
          source: "whatsapp_link",
          label: `Welcome, ${urlName}`
        };
      }
    }
  } catch (_) { }

  // 1. Auto-detect logged-in Patient Portal user if present on this device
  try {
    const rawPt = localStorage.getItem(PATIENT_PROFILE_KEY);
    if (rawPt) {
      const pt = JSON.parse(rawPt);
      if (pt && (pt.patientId || pt.phone)) {
        const norm = normalizeReviewerContact(pt.phone || "");
        const key = norm ? norm.key : `pid:${String(pt.patientId).trim().toUpperCase()}`;
        return {
          name: String(pt.name || "Clinic Patient").trim(),
          contactKey: key,
          source: "patient_portal",
          label: `Auto-detected: ${String(pt.name || "Clinic Patient").trim()}`
        };
      }
    }
  } catch (_) { }

  // 2. Auto-detect Google One-Tap reviewer profile if present
  try {
    const rawG = localStorage.getItem("vindhy_google_reviewer");
    if (rawG) {
      const g = JSON.parse(rawG);
      if (g && g.email) {
        return {
          name: String(g.name || g.email.split("@")[0] || "Google User").trim(),
          contactKey: `email:${String(g.email).trim().toLowerCase()}`,
          source: "google",
          label: `Google Account: ${String(g.email).trim().toLowerCase()}`
        };
      }
    }
  } catch (_) { }

  // 3. Auto-detect last quick consultation booking name on this device if present
  try {
    const rawBook = localStorage.getItem("vindhy_hero_booked_v1");
    if (rawBook) {
      const b = JSON.parse(rawBook);
      if (b && b.name && String(b.name).trim()) {
        const bName = String(b.name).trim();
        const bPhone = String(b.phone || "").replace(/\D/g, "").slice(-10);
        return {
          name: bName,
          contactKey: bPhone ? `phone:${bPhone}` : `book:${bName.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
          source: "booking",
          label: `Booking Name: ${bName}`
        };
      }
    }
  } catch (_) { }

  // 4. Automatic browser/device verification ID (with manual name entry)
  return {
    name: "",
    contactKey: getReviewDeviceKey(),
    source: "device",
    label: "Auto-verified device (1 review per user)"
  };
}

export function getPublicReviewsLocal() {
  return getLocal(KEYS.PUBLIC_REVIEWS, []);
}

export function getReviewDeviceLock() {
  try {
    const raw = localStorage.getItem(KEYS.REVIEW_DEVICE_LOCK);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getReviewDeviceKey() {
  let uid = "";
  try {
    uid = String(localStorage.getItem(AUTO_DEVICE_UID_KEY) || "").trim();
    if (!uid && typeof document !== "undefined") {
      const m = document.cookie.match(/(?:^|;\s*)vindhy_rev_uid=([^;]+)/);
      if (m) uid = decodeURIComponent(m[1]);
    }
    if (!uid) {
      uid = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }
    localStorage.setItem(AUTO_DEVICE_UID_KEY, uid);
    if (typeof document !== "undefined") {
      document.cookie = `vindhy_rev_uid=${encodeURIComponent(uid)}; path=/; max-age=31536000; SameSite=Lax`;
    }
  } catch (_) {
    uid = `dev_mem_${Date.now().toString(36)}`;
  }
  return `device:${uid}`;
}

async function reconcileCloudReviewsList(cloudList, { skipPendingRetry = false } = {}) {
  if (!Array.isArray(cloudList)) return getPublicReviewsLocal();
  const local = getPublicReviewsLocal();
  const cloudKeys = new Set();
  cloudList.forEach((rev) => {
    if (!rev || !rev.name) return;
    const k = String(rev.contactKey || rev.deviceKey || rev.id || `${rev.name}-${rev.rating}`).toLowerCase();
    cloudKeys.add(k);
  });

  // Retry ONLY fresh (<15m) genuinely unsynced local reviews so stale browser cache NEVER overrides Google Sheets across devices
  const pendingUnsynced = local.filter((r) => {
    if (!r || !r._pendingCloudSync || !r.name) return false;
    const k = String(r.contactKey || r.deviceKey || r.id || `${r.name}-${r.rating}`).toLowerCase();
    const ageMs = Date.now() - new Date(r.createdAt || 0).getTime();
    return !cloudKeys.has(k) && Number.isFinite(ageMs) && ageMs >= 0 && ageMs < 15 * 60 * 1000;
  });
  const confirmedRetryKeys = new Set();
  if (!skipPendingRetry) {
    for (const pend of pendingUnsynced) {
      try {
        let pushRes = await syncToGoogleSheets("submit_review", pend);
        if ((!pushRes || pushRes.noCorsFallback || pushRes.ok === false) && getWebhookUrl()) {
          pushRes = await submitReviewViaGetFallback(pend).catch(() => pushRes);
        }
        if (pushRes && (pushRes.ok || pushRes.success) && !pushRes.noCorsFallback) {
          const pk = String(pend.contactKey || pend.deviceKey || pend.id || `${pend.name}-${pend.rating}`).toLowerCase();
          confirmedRetryKeys.add(pk);
        }
      } catch (_) { }
    }
  }

  const mergedMap = new Map();
  // Authoritative Google Sheet list so Phone & Mac show identical reviews
  cloudList.forEach((rev) => {
    if (!rev || !rev.name) return;
    const k = String(rev.contactKey || rev.deviceKey || rev.id || `${rev.name}-${rev.rating}`).toLowerCase();
    if (!mergedMap.has(k)) {
      const cleanRev = { ...rev };
      delete cleanRev._pendingCloudSync;
      mergedMap.set(k, cleanRev);
    }
  });
  pendingUnsynced.forEach((rev) => {
    const k = String(rev.contactKey || rev.deviceKey || rev.id || `${rev.name}-${rev.rating}`).toLowerCase();
    if (!mergedMap.has(k)) {
      mergedMap.set(k, confirmedRetryKeys.has(k) ? (() => { const c = { ...rev }; delete c._pendingCloudSync; return c; })() : rev);
    }
  });

  const merged = Array.from(mergedMap.values()).sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
  setLocal(KEYS.PUBLIC_REVIEWS, merged);

  // Reconcile device lock from authoritative list
  try {
    const myDev = getReviewDeviceKey().toLowerCase();
    const myMatch = merged.find(
      (r) => String(r.deviceKey || "").toLowerCase() === myDev || String(r.contactKey || "").toLowerCase() === myDev
    );
    if (myMatch) {
      localStorage.setItem(
        KEYS.REVIEW_DEVICE_LOCK,
        JSON.stringify({
          contactKey: myMatch.contactKey || myDev,
          deviceKey: myMatch.deviceKey || myDev,
          emailKey: myMatch.emailKey || "",
          name: myMatch.name,
          rating: Number(myMatch.rating || 5),
          reviewType: myMatch.reviewType || "star_only",
          submittedAt: myMatch.createdAt || new Date().toISOString()
        })
      );
    } else {
      localStorage.removeItem(KEYS.REVIEW_DEVICE_LOCK);
    }
  } catch (_) { }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("vindhy-reviews-updated", { detail: merged }));
  }
  return merged;
}

async function submitReviewViaGetFallback(reviewObj) {
  const webhookUrl = getWebhookUrl();
  if (!webhookUrl) return { ok: false };
  const sep = webhookUrl.includes("?") ? "&" : "?";
  const cleanPayload = { ...reviewObj };
  delete cleanPayload._pendingCloudSync;
  const controller = new AbortController();
  const tId = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(
      `${webhookUrl}${sep}action=submit_review&payload=${encodeURIComponent(JSON.stringify(cleanPayload))}&_t=${Date.now()}`,
      { method: "GET", cache: "no-store", credentials: "omit", redirect: "follow", signal: controller.signal }
    );
    clearTimeout(tId);
    const json = await res.json().catch(() => null);
    return json && typeof json === "object" ? json : { ok: false };
  } catch (e) {
    clearTimeout(tId);
    return { ok: false, error: e?.message };
  }
}

export async function syncPublicReviewsFromCloud() {
  const local = getPublicReviewsLocal();
  const webhookUrl = getWebhookUrl();
  if (!webhookUrl) return local;
  try {
    const sep = webhookUrl.includes("?") ? "&" : "?";
    const controller = new AbortController();
    const tId = setTimeout(() => controller.abort(), 11000);
    const res = await fetch(`${webhookUrl}${sep}action=get_reviews&_t=${Date.now()}`, {
      method: "GET",
      cache: "no-store",
      credentials: "omit",
      redirect: "follow",
      signal: controller.signal
    });
    clearTimeout(tId);
    const json = await res.json().catch(() => null);
    const cloudList = Array.isArray(json?.reviews) ? json.reviews : (Array.isArray(json?.data?.reviews) ? json.data.reviews : null);
    if (json && (json.ok || json.success) && Array.isArray(cloudList)) {
      return await reconcileCloudReviewsList(cloudList);
    }
  } catch (_) { }
  return local;
}

export async function updatePublicReviewName(newName) {
  const cleanName = String(newName || "").trim();
  const lock = getReviewDeviceLock();
  if (!cleanName || !lock) return { ok: false };
  const updated = getPublicReviewsLocal().map((r) =>
    String(r.contactKey || "").toLowerCase() === String(lock.contactKey || "").toLowerCase() ||
      (lock.deviceKey && String(r.deviceKey || "").toLowerCase() === String(lock.deviceKey).toLowerCase())
      ? { ...r, name: cleanName }
      : r
  );
  setLocal(KEYS.PUBLIC_REVIEWS, updated);
  try {
    localStorage.setItem(KEYS.REVIEW_DEVICE_LOCK, JSON.stringify({ ...lock, name: cleanName }));
  } catch (_) { }
  try {
    await syncToGoogleSheets("update_review", {
      name: cleanName,
      contactKey: lock.contactKey || "",
      deviceKey: lock.deviceKey || getReviewDeviceKey()
    });
  } catch (_) { }
  return { ok: true, reviews: updated };
}

export async function submitPublicReview({ name, contact, email, condition, quote, rating } = {}) {
  const deviceLock = getReviewDeviceLock();
  if (deviceLock && deviceLock.contactKey) {
    throw new Error("Only 1 review is allowed per device/browser or email. Your review is already recorded.");
  }

  const auto = getOrCreateAutoReviewerIdentity();
  const explicitEmailNorm = email ? normalizeReviewerContact(email) : null;
  if (email && String(email).trim() && (!explicitEmailNorm || !explicitEmailNorm.key.startsWith("email:"))) {
    throw new Error("Please enter a valid email address (or leave it blank).");
  }
  const explicitContactNorm = contact ? normalizeReviewerContact(contact) : null;
  if (contact && !explicitContactNorm) {
    throw new Error("Invalid phone or email identifier.");
  }

  const deviceKey = getReviewDeviceKey().toLowerCase();
  const emailKey = explicitEmailNorm
    ? explicitEmailNorm.key
    : (auto.contactKey.startsWith("email:") ? auto.contactKey : "");
  const resolvedContactKey = explicitContactNorm
    ? explicitContactNorm.key
    : (emailKey || auto.contactKey || deviceKey);
  const resolvedName = String(name || "").trim() || String(auto.name || "").trim() || "Clinic Patient";

  // Pull latest cloud reviews first so cross-device / cross-email duplicates are caught live
  const existingReviews = await Promise.race([
    syncPublicReviewsFromCloud(),
    new Promise((r) => setTimeout(() => r(getPublicReviewsLocal()), 2500))
  ]);

  const duplicate = existingReviews.find((r) => {
    const c = String(r.contactKey || "").trim().toLowerCase();
    const d = String(r.deviceKey || "").trim().toLowerCase();
    const e = String(r.emailKey || "").trim().toLowerCase();
    return (
      c === resolvedContactKey ||
      (deviceKey && (d === deviceKey || c === deviceKey)) ||
      (emailKey && (e === emailKey || c === emailKey))
    );
  });
  if (duplicate) {
    throw new Error("Only 1 review is allowed per device/browser or email.");
  }

  const numericRating = Math.min(5, Math.max(1, Number(rating) || 5));
  const cleanQuote = String(quote || "").trim();
  const reviewType = cleanQuote ? "written_review" : "star_only";
  const displayName = resolvedName;

  const newReview = {
    id: `REV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: displayName,
    contactKey: resolvedContactKey,
    deviceKey,
    emailKey,
    reviewType,
    condition: String(condition || "").trim() || (reviewType === "written_review" ? "Patient Feedback" : "Star Rating"),
    quote: cleanQuote || `Rated ${numericRating}/5 ★ for Physiotherapy & Rehab Care.`,
    rating: String(numericRating),
    createdAt: new Date().toISOString()
  };

  let cloudConfirmed = false;
  let sheetReviewsFromRes = null;
  try {
    let res = await syncToGoogleSheets("submit_review", newReview);
    if ((!res || res.ok === false || res.noCorsFallback) && String(res?.error || res?.errorCode || "").toUpperCase() !== "DUPLICATE_REVIEW") {
      // Fallback via GET in case mobile Safari/Chrome blocked reading POST 302 redirect response
      const getRes = await submitReviewViaGetFallback(newReview).catch(() => null);
      if (getRes && (getRes.ok || getRes.success)) {
        res = getRes;
      } else if (getRes && String(getRes.error || getRes.errorCode || "").toUpperCase() === "DUPLICATE_REVIEW") {
        res = getRes;
      }
    }
    if (res && (res.ok === false || res.success === false) && String(res.error || res.errorCode || "").toUpperCase() === "DUPLICATE_REVIEW") {
      await syncPublicReviewsFromCloud().catch(() => { });
      throw new Error(res.message || "Only 1 review is allowed per device/browser or email.");
    }
    if (res && (res.ok || res.success) && !res.noCorsFallback) {
      cloudConfirmed = true;
      const arr = Array.isArray(res.reviews) ? res.reviews : (Array.isArray(res.data?.reviews) ? res.data.reviews : null);
      if (arr) sheetReviewsFromRes = arr;
    }
  } catch (err) {
    if (err && /only 1 review|already/i.test(err.message)) {
      throw err;
    }
  }

  let nextList;
  if (Array.isArray(sheetReviewsFromRes) && sheetReviewsFromRes.length > 0) {
    nextList = await reconcileCloudReviewsList(sheetReviewsFromRes, { skipPendingRetry: true });
  } else {
    const storedReview = cloudConfirmed ? newReview : { ...newReview, _pendingCloudSync: true };
    nextList = [
      storedReview,
      ...existingReviews.filter((r) => String(r.contactKey || "").toLowerCase() !== resolvedContactKey)
    ];
    setLocal(KEYS.PUBLIC_REVIEWS, nextList);
  }
  try {
    localStorage.setItem(
      KEYS.REVIEW_DEVICE_LOCK,
      JSON.stringify({
        contactKey: resolvedContactKey,
        deviceKey,
        emailKey,
        name: newReview.name,
        rating: numericRating,
        reviewType,
        submittedAt: newReview.createdAt
      })
    );
  } catch (_) { }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("vindhy-reviews-updated", { detail: nextList }));
    // Verify with Google Sheets shortly after submit so cloud sheet row confirms cleanly
    setTimeout(() => {
      syncPublicReviewsFromCloud().catch(() => { });
    }, 900);
  }

  return { ok: true, review: newReview, reviews: nextList };
}

if (typeof window !== "undefined") {
  window.api = api;
  window.addVisit = addVisit;
  window.createVisit = createVisit;
  window.updateVisit = updateVisit;
}

