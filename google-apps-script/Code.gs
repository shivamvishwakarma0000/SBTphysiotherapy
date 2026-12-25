// =============================================================================
// VINDHYA PHYSIO & REHAB CENTER — MASTER CLOUD DATABASE & SECURE API ENGINE
// Clinic: Vindhya Physio & Rehab Center (Dr. Satyam Vishwakarma)
// Location: Amravati Chauraha, Vindhyachal, Mirzapur, Uttar Pradesh
// Authorized Doctor Account: shivamupsc8@gmail.com
// Version: 3.2.0 — Unified Patient Portal + Doctor Portal + Google Sheets Engine
// Source of Truth: Google Sheets (Version 1 Primary Database)
// =============================================================================

var AUTHORIZED_DOCTOR_EMAIL = "shivamupsc8@gmail.com";
var SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30-Day persistent session
var SPREADSHEET_URL = "https://docs.google.com/spreadsheets/d/1O4yyKjpYOtHj2vusrBtwWDdR17hLXB7cbC7SGbc45_M/edit"; // Master Database Sheet URL

/**
 * 1. UNIVERSAL SPREADSHEET RESOLVER
 */
function getDatabaseSpreadsheet() {
  // Prioritize explicit Master Database Sheet URL first so standalone/multiple scripts never create a duplicate Sheet
  if (SPREADSHEET_URL && SPREADSHEET_URL.trim() !== "") {
    var trimmed = SPREADSHEET_URL.trim();
    if (trimmed.indexOf("http") === 0) {
      return SpreadsheetApp.openByUrl(trimmed);
    }
    return SpreadsheetApp.openById(trimmed);
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;

  try {
    var files = DriveApp.getFilesByName("Vindhya Physio & Rehab Database");
    if (files.hasNext()) {
      return SpreadsheetApp.open(files.next());
    }
  } catch (e) {}

  return SpreadsheetApp.create("Vindhya Physio & Rehab Database");
}

/**
 * 2. DATABASE INITIALIZER & SCHEMA FORMATTER
 */
function setupDatabase() {
  var ss = getDatabaseSpreadsheet();

  // Tab 1: PATIENTS
  var patientSheet = ss.getSheetByName("PATIENTS") || ss.insertSheet("PATIENTS");
  var patientHeaders = [
    "Patient ID", "Registration Date", "Patient Name", "Age", "Gender", 
    "Phone", "Alternate Phone", "Address", "Date of Birth", "Emergency Contact", 
    "Reason for Visit", "Status", "Created At", "Updated At"
  ];
  ensureSheetHeaders(patientSheet, patientHeaders, "#071927", "#10b981");

  // Tab 2: VISITS
  var visitSheet = ss.getSheetByName("VISITS") || ss.insertSheet("VISITS");
  var visitHeaders = [
    "Visit ID", "Patient ID", "Patient Name", "Phone", "Visit Number", 
    "Date", "Time", "Reason for Visit", "Complaint", "Diagnosis", 
    "Treatment / Notes", "Follow-up Date", "Status", "Doctor",
    "Appointment ID", "Amount", "Patient Visible", "Created At", "Updated At"
  ];
  ensureSheetHeaders(visitSheet, visitHeaders, "#071927", "#f59e0b");

  // Tab 3: ENQUIRIES
  var enquirySheet = ss.getSheetByName("ENQUIRIES") || ss.insertSheet("ENQUIRIES");
  var enquiryHeaders = [
    "Enquiry ID", "Date", "Time", "Patient Name", "Phone Number", 
    "Condition / Pain Area", "Duration", "Preferred Date", "Symptoms & Message",
    "Status", "Converted Patient ID", "Internal Notes", "Created At", "Updated At"
  ];
  ensureSheetHeaders(enquirySheet, enquiryHeaders, "#071927", "#38bdf8");

  // Tab 4: PATIENT_AUTH
  var authSheet = ss.getSheetByName("PATIENT_AUTH") || ss.insertSheet("PATIENT_AUTH");
  var authHeaders = [
    "Patient ID", "Login Identifier", "Password Hash", "Password Salt", 
    "Recovery PIN", "Account Status", "Last Login", "Created At", "Updated At"
  ];
  ensureSheetHeaders(authSheet, authHeaders, "#071927", "#a855f7");

  // Tab 5: APPOINTMENTS
  var apptSheet = ss.getSheetByName("APPOINTMENTS") || ss.insertSheet("APPOINTMENTS");
  var apptHeaders = [
    "Appointment ID", "Patient ID", "Date", "Time", "Type", 
    "Status", "Notes", "Created At", "Updated At"
  ];
  ensureSheetHeaders(apptSheet, apptHeaders, "#071927", "#06b6d4");

  // Tab 6: RECEIPTS
  var receiptSheet = ss.getSheetByName("RECEIPTS") || ss.insertSheet("RECEIPTS");
  var receiptHeaders = [
    "Receipt ID", "Patient ID", "Visit ID", "Date", "Amount", 
    "Payment Method", "Payment Status", "Receipt URL", "Created At"
  ];
  ensureSheetHeaders(receiptSheet, receiptHeaders, "#071927", "#10b981");

  // Tab 7: TREATMENT_PLANS
  var planSheet = ss.getSheetByName("TREATMENT_PLANS") || ss.insertSheet("TREATMENT_PLANS");
  var planHeaders = [
    "Plan ID", "Patient ID", "Treatment Plan", "Start Date", 
    "Status", "Patient Visible", "Created At", "Updated At"
  ];
  ensureSheetHeaders(planSheet, planHeaders, "#071927", "#3b82f6");

  // Tab 8: AUDIT_LOG
  var auditSheet = ss.getSheetByName("AUDIT_LOG") || ss.insertSheet("AUDIT_LOG");
  var auditHeaders = [
    "Timestamp", "User Type", "User ID", "Action", "Patient ID", "Result", "Metadata"
  ];
  ensureSheetHeaders(auditSheet, auditHeaders, "#071927", "#94a3b8");

  // Tab 9: REVIEWS (Cross-Device Verified Reviews: 1 per device/Chrome + email)
  var reviewSheet = ss.getSheetByName("REVIEWS") || ss.insertSheet("REVIEWS");
  var reviewHeaders = [
    "reviewId", "name", "contactKey", "condition", "quote",
    "rating", "createdAt", "deviceKey", "emailKey", "reviewType"
  ];
  ensureSheetHeaders(reviewSheet, reviewHeaders, "#1E3A5F", "#fde68a");

  var defaultSheet = ss.getSheetByName("Sheet1");
  if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
    try { ss.deleteSheet(defaultSheet); } catch (e) {}
  }

  Logger.log("✅ Database initialized successfully: " + ss.getUrl());
}

function ensureSheetHeaders(sheet, expectedHeaders, bgColor, fontColor) {
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();

  if (lastRow === 0) {
    sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
  } else {
    var existingHeaders = sheet.getRange(1, 1, 1, Math.max(1, lastCol)).getValues()[0];
    for (var i = 0; i < expectedHeaders.length; i++) {
      if (existingHeaders.indexOf(expectedHeaders[i]) === -1) {
        sheet.getRange(1, lastCol + 1).setValue(expectedHeaders[i]);
        lastCol++;
      }
    }
  }

  sheet.getRange(1, 1, 1, sheet.getLastColumn())
    .setBackground(bgColor)
    .setFontColor(fontColor)
    .setFontWeight("bold")
    .setFontSize(10);
  sheet.setFrozenRows(1);
}

// =============================================================================
// 3. SECURITY & CRYPTOGRAPHY UTILITIES
// =============================================================================

function normalizePhone(phone) {
  var digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.indexOf("91") === 0) return digits.substring(2);
  if (digits.length === 11 && digits.indexOf("0") === 0) return digits.substring(1);
  if (digits.length === 10) return digits;
  return digits.slice(-10);
}

function generateRecoveryPin() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function generateSalt() {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(Math.random() + Date.now()))).substring(0, 16);
}

function hashPassword(password, salt) {
  var combined = password + ":" + salt;
  var rawHash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, combined, Utilities.Charset.UTF_8);
  var hex = "";
  for (var i = 0; i < rawHash.length; i++) {
    var b = (rawHash[i] < 0 ? rawHash[i] + 256 : rawHash[i]).toString(16);
    hex += (b.length === 1 ? "0" + b : b);
  }
  return hex;
}

function createSessionToken(patientId) {
  var payload = {
    patientId: patientId,
    role: "patient",
    expiresAt: Date.now() + SESSION_DURATION_MS,
    nonce: Utilities.getUuid()
  };
  var jsonStr = JSON.stringify(payload);
  var signature = Utilities.base64Encode(Utilities.computeHmacSha256Signature(jsonStr, AUTHORIZED_DOCTOR_EMAIL));
  return Utilities.base64EncodeWebSafe(jsonStr) + "." + Utilities.base64EncodeWebSafe(signature);
}

function verifySessionToken(token) {
  if (!token || token.indexOf(".") === -1) return null;
  try {
    var parts = token.split(".");
    var jsonStr = Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString();
    var sig = parts[1];
    var expectedSig = Utilities.base64EncodeWebSafe(Utilities.base64Encode(Utilities.computeHmacSha256Signature(jsonStr, AUTHORIZED_DOCTOR_EMAIL)));
    if (sig !== expectedSig) return null;

    var payload = JSON.parse(jsonStr);
    if (!payload.expiresAt || Date.now() > payload.expiresAt) return null;
    return payload;
  } catch (err) {
    return null;
  }
}

function logAudit(userType, userId, action, patientId, result, meta) {
  try {
    var ss = getDatabaseSpreadsheet();
    var sheet = ss.getSheetByName("AUDIT_LOG");
    if (sheet) {
      sheet.appendRow([
        new Date().toISOString(),
        userType || "UNKNOWN",
        userId || "N/A",
        action || "N/A",
        patientId || "N/A",
        result || "SUCCESS",
        meta ? JSON.stringify(meta) : ""
      ]);
    }
  } catch (e) {}
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function errorResponse(code, message) {
  return jsonResponse({
    success: false,
    ok: false,
    errorCode: code,
    message: message,
    error: message
  });
}

function successResponse(data, message) {
  var res = {
    success: true,
    ok: true,
    message: message || "Operation completed successfully"
  };
  if (data !== undefined && data !== null) {
    res.data = data;
    if (typeof data === "object" && !Array.isArray(data)) {
      for (var k in data) {
        if (data.hasOwnProperty(k) && !res.hasOwnProperty(k)) {
          res[k] = data[k];
        }
      }
    }
  }
  return jsonResponse(res);
}

// =============================================================================
// 4. HTTP GET DISPATCHER
// =============================================================================

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = params.action || "ping";
    var ss = getDatabaseSpreadsheet();

    if (action === "ping" || action === "health") {
      return successResponse({
        service: "vindhya-sheets-api",
        leadDoctor: "Dr. Satyam Vishwakarma",
        timestamp: new Date().toISOString()
      }, "Google Sheets Cloud Engine is Online!");
    }

    if (action === "fetchAll") {
      return handleDoctorFetchAll(ss);
    }

    if (action === "get_reviews") {
      return handleGetPublicReviews(ss);
    }

    if (action === "submit_review" && params.payload) {
      var revLock = LockService.getScriptLock();
      try {
        revLock.waitLock(12000);
        return handleSubmitPublicReview(ss, JSON.parse(params.payload));
      } finally {
        try { revLock.releaseLock(); } catch (rlErr) {}
      }
    }

    if (action === "backup_status" || action === "get_backup_status") {
      return handleDoctorGetBackupStatus(ss);
    }

    if (action === "backup_to_drive_now") {
      return runNightlyDriveBackupIST("MANUAL_GET");
    }

    if (action === "doctor_patient_search") {
      return handleDoctorPatientSearch(ss, params.query);
    }

    if (action === "doctor_get_patient") {
      return handleDoctorGetPatientDetails(ss, params.patientId);
    }

    if (action.indexOf("patient_") === 0) {
      var token = params.sessionToken || params.token;
      var session = verifySessionToken(token);
      if (!session) {
        return errorResponse("AUTH_REQUIRED", "Active patient session token required.");
      }
      return handlePatientGetAction(ss, session.patientId, action, params);
    }

    return errorResponse("UNKNOWN_ACTION", "Requested action not recognized.");
  } catch (err) {
    return errorResponse("SERVER_ERROR", err.toString());
  }
}

// =============================================================================
// 5. HTTP POST DISPATCHER (CONCURRENCY PROTECTED)
// =============================================================================

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    var rawContent = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var payload = JSON.parse(rawContent);
    var action = payload.action;
    var data = payload.data || {};
    var ss = getDatabaseSpreadsheet();

    if (action === "sync_enquiry" || action === "submit_enquiry") {
      return handlePublicEnquiry(ss, data);
    }

    if (action === "doctor_update_enquiry_status") {
      return handleDoctorUpdateEnquiryStatus(ss, data);
    }

    if (action === "submit_review") {
      return handleSubmitPublicReview(ss, data);
    }

    if (action === "update_review") {
      return handleUpdatePublicReview(ss, data);
    }

    if (action === "patient_login") {
      return handlePatientLogin(ss, payload.identifier || data.identifier, payload.password || data.password);
    }

    if (action === "verify_recovery_pin") {
      return handleVerifyRecoveryPin(ss, payload.identifier || data.identifier, payload.recoveryPin || data.recoveryPin);
    }

    if (action === "patient_reset_password" || action === "forgot_password") {
      return handlePatientResetPasswordWithPin(ss, payload.identifier || data.identifier, payload.recoveryPin || data.recoveryPin, payload.newPassword || data.newPassword);
    }

    if (action.indexOf("patient_") === 0) {
      var token = payload.sessionToken || payload.token;
      var session = verifySessionToken(token);
      if (!session) {
        return errorResponse("AUTH_REQUIRED", "Active patient session token required.");
      }
      return handlePatientPostAction(ss, session.patientId, action, payload);
    }

    if (action === "sync_patient") return handleDoctorSyncPatient(ss, data);
    if (action === "sync_visit" || action === "update_visit") return handleDoctorSyncVisit(ss, data);
    if (action === "sync_review_status") return successResponse(data, "Review status recorded.");
    if (action === "sync_patient_auth") return handleDoctorSyncPatientAuth(ss, data);
    if (action === "delete_patient") return handleDoctorDeletePatient(ss, data);
    if (action === "delete_visit") return handleDoctorDeleteVisit(ss, data);
    if (action === "delete_enquiry") return handleDoctorDeleteEnquiry(ss, data);
    if (action === "doctor_convert_enquiry") return handleDoctorConvertEnquiry(ss, data);
    if (action === "doctor_link_enquiry") return handleDoctorLinkEnquiry(ss, data);
    if (action === "doctor_hide_enquiry" || action === "hide_enquiry") return handleDoctorHideEnquiry(ss, data);
    if (action === "doctor_set_password") return handleDoctorSetPatientPassword(ss, data);
    if (action === "doctor_toggle_status") return handleDoctorTogglePatientStatus(ss, data);
    if (action === "doctor_sync_appointment") return handleDoctorSyncAppointment(ss, data);
    if (action === "doctor_sync_receipt") return handleDoctorSyncReceipt(ss, data);
    if (action === "doctor_sync_treatment_plan") return handleDoctorSyncTreatmentPlan(ss, data);
    if (action === "backup_to_drive_now") return runNightlyDriveBackupIST((data && data.source) || "MANUAL_PORTAL");
    if (action === "enable_nightly_drive_backup") return enableNightlyDriveBackupTrigger();
    if (action === "disable_nightly_drive_backup") return disableNightlyDriveBackupTrigger();
    if (action === "get_backup_status" || action === "backup_status") return handleDoctorGetBackupStatus(ss);

    return errorResponse("INVALID_ACTION", "Action '" + action + "' not supported.");
  } catch (err) {
    return errorResponse("SERVER_ERROR", err.toString());
  } finally {
    try { lock.releaseLock(); } catch (lerr) {}
  }
}

// =============================================================================
// 6. PATIENT AUTHENTICATION CONTROLLERS
// =============================================================================

function handlePatientLogin(ss, identifier, password) {
  if (!identifier || !password) {
    return errorResponse("MISSING_FIELDS", "Patient ID/Mobile and password are required.");
  }

  var cleanId = String(identifier).trim().toUpperCase();
  var cleanPhone = normalizePhone(identifier);

  var patientSheet = ss.getSheetByName("PATIENTS");
  if (!patientSheet || patientSheet.getLastRow() < 2) {
    return errorResponse("PATIENT_NOT_FOUND", "No patient records on file.");
  }

  var patientRows = patientSheet.getRange(2, 1, patientSheet.getLastRow() - 1, 8).getValues();
  var matchedPatient = null;

  for (var i = 0; i < patientRows.length; i++) {
    var pId = String(patientRows[i][0]).trim().toUpperCase();
    var pPhone = normalizePhone(patientRows[i][5]);
    if (pId === cleanId || (cleanPhone.length === 10 && pPhone === cleanPhone)) {
      matchedPatient = {
        patientId: pId,
        registrationDate: String(patientRows[i][1]),
        name: String(patientRows[i][2]),
        age: String(patientRows[i][3]),
        gender: String(patientRows[i][4]),
        phone: String(patientRows[i][5]),
        address: String(patientRows[i][7])
      };
      break;
    }
  }

  if (!matchedPatient) {
    return errorResponse("PATIENT_NOT_FOUND", "No patient record matching that ID or Mobile number.");
  }

  var authSheet = ss.getSheetByName("PATIENT_AUTH") || ss.insertSheet("PATIENT_AUTH");
  var authData = authSheet.getLastRow() > 1 ? authSheet.getRange(2, 1, authSheet.getLastRow() - 1, 9).getValues() : [];
  var authRowIndex = -1;
  var authRecord = null;

  for (var j = 0; j < authData.length; j++) {
    if (String(authData[j][0]).trim().toUpperCase() === matchedPatient.patientId) {
      authRowIndex = j + 2;
      authRecord = {
        patientId: String(authData[j][0]),
        loginIdentifier: String(authData[j][1]),
        passwordHash: String(authData[j][2]),
        passwordSalt: String(authData[j][3]),
        recoveryPin: String(authData[j][4]),
        accountStatus: String(authData[j][5]) || "active"
      };
      break;
    }
  }

  if (!authRecord) {
    var initialPin = generateRecoveryPin();
    var salt = generateSalt();
    var defaultHash = hashPassword(initialPin, salt);
    authRecord = {
      patientId: matchedPatient.patientId,
      loginIdentifier: matchedPatient.phone,
      passwordHash: defaultHash,
      passwordSalt: salt,
      recoveryPin: initialPin,
      accountStatus: "active"
    };
    authSheet.appendRow([
      authRecord.patientId,
      authRecord.loginIdentifier,
      authRecord.passwordHash,
      authRecord.passwordSalt,
      authRecord.recoveryPin,
      authRecord.accountStatus,
      new Date().toISOString(),
      new Date().toISOString(),
      new Date().toISOString()
    ]);
  }

  if (authRecord.accountStatus === "disabled") {
    logAudit("PATIENT", matchedPatient.patientId, "LOGIN_FAILED", matchedPatient.patientId, "ACCOUNT_DISABLED");
    return errorResponse("ACCOUNT_DISABLED", "Your patient portal account has been deactivated. Please contact clinic reception.");
  }

  var cleanPass = String(password).trim();
  var isMatch = false;
  if (authRecord.passwordHash && authRecord.passwordSalt) {
    var computed = hashPassword(cleanPass, authRecord.passwordSalt);
    if (computed === authRecord.passwordHash) isMatch = true;
  }
  if (!isMatch && authRecord.recoveryPin && cleanPass === String(authRecord.recoveryPin).trim()) {
    isMatch = true;
  }

  if (!isMatch) {
    logAudit("PATIENT", matchedPatient.patientId, "LOGIN_FAILED", matchedPatient.patientId, "BAD_PASSWORD");
    return errorResponse("AUTH_FAILED", "Incorrect password. You can also use your 4-digit Recovery PIN.");
  }

  if (authRowIndex > 0) {
    authSheet.getRange(authRowIndex, 7).setValue(new Date().toISOString());
  }

  var token = createSessionToken(matchedPatient.patientId);
  logAudit("PATIENT", matchedPatient.patientId, "LOGIN_SUCCESS", matchedPatient.patientId, "OK");

  return successResponse({
    token: token,
    patient: matchedPatient
  }, "Sign in successful!");
}

function handleVerifyRecoveryPin(ss, identifier, recoveryPin) {
  if (!identifier || !recoveryPin) {
    return errorResponse("MISSING_FIELDS", "Patient ID/Mobile and Recovery PIN are required.");
  }
  var cleanId = String(identifier).trim().toUpperCase();
  var cleanPhone = normalizePhone(identifier);

  var patientSheet = ss.getSheetByName("PATIENTS");
  var pRows = patientSheet.getRange(2, 1, patientSheet.getLastRow() - 1, 6).getValues();
  var patientId = null;
  for (var i = 0; i < pRows.length; i++) {
    if (String(pRows[i][0]).trim().toUpperCase() === cleanId || normalizePhone(pRows[i][5]) === cleanPhone) {
      patientId = String(pRows[i][0]).trim().toUpperCase();
      break;
    }
  }
  if (!patientId) return errorResponse("PATIENT_NOT_FOUND", "No patient record found.");

  var authSheet = ss.getSheetByName("PATIENT_AUTH");
  var authData = authSheet.getRange(2, 1, authSheet.getLastRow() - 1, 6).getValues();
  for (var j = 0; j < authData.length; j++) {
    if (String(authData[j][0]).trim().toUpperCase() === patientId) {
      var storedPin = String(authData[j][4]).trim();
      var status = String(authData[j][5]) || "active";
      if (status === "disabled") return errorResponse("ACCOUNT_DISABLED", "Account is deactivated.");
      if (storedPin === String(recoveryPin).trim()) {
        return successResponse({ verified: true, patientId: patientId }, "Recovery PIN verified.");
      }
      return errorResponse("INVALID_PIN", "Incorrect Recovery PIN.");
    }
  }
  return errorResponse("NOT_FOUND", "Credentials record not found.");
}

function handlePatientResetPasswordWithPin(ss, identifier, recoveryPin, newPassword) {
  if (!identifier || !recoveryPin || !newPassword || newPassword.length < 4) {
    return errorResponse("INVALID_INPUT", "Patient ID/Phone, 4-digit PIN, and new password (min 4 chars) required.");
  }

  var cleanId = String(identifier).trim().toUpperCase();
  var cleanPhone = normalizePhone(identifier);

  var patientSheet = ss.getSheetByName("PATIENTS");
  var pRows = patientSheet.getRange(2, 1, patientSheet.getLastRow() - 1, 6).getValues();
  var patientId = null;
  for (var i = 0; i < pRows.length; i++) {
    if (String(pRows[i][0]).trim().toUpperCase() === cleanId || normalizePhone(pRows[i][5]) === cleanPhone) {
      patientId = String(pRows[i][0]).trim().toUpperCase();
      break;
    }
  }

  if (!patientId) {
    return errorResponse("PATIENT_NOT_FOUND", "No patient record matching that ID or Mobile number.");
  }

  var authSheet = ss.getSheetByName("PATIENT_AUTH");
  var authData = authSheet.getRange(2, 1, authSheet.getLastRow() - 1, 9).getValues();
  var targetRow = -1;
  var existingPin = null;

  for (var j = 0; j < authData.length; j++) {
    if (String(authData[j][0]).trim().toUpperCase() === patientId) {
      targetRow = j + 2;
      existingPin = String(authData[j][4]).trim();
      break;
    }
  }

  if (targetRow === -1 || existingPin !== String(recoveryPin).trim()) {
    logAudit("PATIENT", patientId, "RESET_PASSWORD_FAILED", patientId, "INVALID_PIN");
    return errorResponse("INVALID_PIN", "Invalid 4-digit Recovery PIN. Please verify your PIN or contact clinic reception.");
  }

  var salt = generateSalt();
  var newHash = hashPassword(newPassword, salt);
  authSheet.getRange(targetRow, 3, 1, 2).setValues([[newHash, salt]]);
  authSheet.getRange(targetRow, 9).setValue(new Date().toISOString());

  logAudit("PATIENT", patientId, "RESET_PASSWORD_SUCCESS", patientId, "OK");
  return successResponse(null, "Password reset successfully! You can now log in.");
}

// =============================================================================
// 7. PATIENT DATA APIS (AUTOMATIC DATA ISOLATION)
// =============================================================================

function handlePatientGetAction(ss, patientId, action, params) {
  if (action === "patient_session" || action === "patient_validate_session") {
    return successResponse({ valid: true, patientId: patientId, role: "patient" });
  }

  if (action === "patient_dashboard") {
    return handlePatientDashboard(ss, patientId);
  }

  if (action === "patient_visits" || action === "patient_get_visits") {
    return handlePatientVisits(ss, patientId);
  }

  if (action === "patient_appointments" || action === "patient_get_appointments") {
    return handlePatientAppointments(ss, patientId);
  }

  if (action === "patient_receipts" || action === "patient_get_receipts") {
    return handlePatientReceipts(ss, patientId);
  }

  if (action === "patient_treatment" || action === "patient_plans") {
    return handlePatientTreatmentPlans(ss, patientId);
  }

  if (action === "patient_profile" || action === "patient_get_profile") {
    return handlePatientProfile(ss, patientId);
  }

  return errorResponse("UNKNOWN_ACTION", "Action not supported.");
}

function handlePatientDashboard(ss, patientId) {
  var visitsRes = handlePatientVisits(ss, patientId);
  var apptsRes = handlePatientAppointments(ss, patientId);
  var receiptsRes = handlePatientReceipts(ss, patientId);
  var plansRes = handlePatientTreatmentPlans(ss, patientId);
  var profileRes = handlePatientProfile(ss, patientId);

  var visits = visitsRes.data ? visitsRes.data.visits : [];
  var appointments = apptsRes.data ? apptsRes.data.appointments : [];
  var receipts = receiptsRes.data ? receiptsRes.data.receipts : [];
  var plans = plansRes.data ? plansRes.data.plans : [];
  var patient = profileRes.data ? profileRes.data.patient : null;

  var upcoming = appointments.find(function(a) { return a.status === "Upcoming" || a.status === "Confirmed"; }) || null;

  return successResponse({
    patient: patient,
    stats: {
      totalVisits: visits.length,
      upcomingAppointments: appointments.filter(function(a) { return a.status === "Upcoming" || a.status === "Confirmed"; }).length,
      activePlansCount: plans.filter(function(p) { return p.status === "Active"; }).length,
      totalReceipts: receipts.length
    },
    upcomingAppointment: upcoming,
    recentVisits: visits.slice(0, 5),
    activePlans: plans,
    recentReceipts: receipts.slice(0, 5)
  });
}

function handlePatientVisits(ss, patientId) {
  var visitSheet = ss.getSheetByName("VISITS");
  var visits = [];
  if (visitSheet && visitSheet.getLastRow() > 1) {
    var vData = visitSheet.getRange(2, 1, visitSheet.getLastRow() - 1, 19).getValues();
    vData.forEach(function(r) {
      if (String(r[1]).trim().toUpperCase() === patientId) {
        var isVisible = (r[16] === "" || r[16] === true || String(r[16]).toLowerCase() === "true");
        if (isVisible) {
          visits.push({
            visitId: String(r[0]),
            patientId: String(r[1]),
            patientName: String(r[2]),
            phone: String(r[3]),
            visitNumber: Number(r[4]) || 1,
            date: String(r[5]),
            time: String(r[6]),
            reason: String(r[7]),
            complaint: String(r[8]),
            diagnosis: String(r[9]),
            treatmentNotes: String(r[10]),
            followUpDate: String(r[11]),
            status: String(r[12]) || "Completed",
            doctor: String(r[13]) || "Dr. Satyam Vishwakarma",
            amount: r[15] || 200
          });
        }
      }
    });
  }
  return successResponse({ visits: visits });
}

function handlePatientAppointments(ss, patientId) {
  var sheet = ss.getSheetByName("APPOINTMENTS");
  var appts = [];
  if (sheet && sheet.getLastRow() > 1) {
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getValues();
    rows.forEach(function(r) {
      if (String(r[1]).trim().toUpperCase() === patientId) {
        appts.push({
          appointmentId: String(r[0]),
          patientId: String(r[1]),
          date: String(r[2]),
          time: String(r[3]),
          type: String(r[4]),
          status: String(r[5]) || "Upcoming",
          notes: String(r[6])
        });
      }
    });
  }
  return successResponse({ appointments: appts });
}

function handlePatientReceipts(ss, patientId) {
  var sheet = ss.getSheetByName("RECEIPTS");
  var receipts = [];
  if (sheet && sheet.getLastRow() > 1) {
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getValues();
    rows.forEach(function(r) {
      if (String(r[1]).trim().toUpperCase() === patientId) {
        receipts.push({
          receiptId: String(r[0]),
          patientId: String(r[1]),
          visitId: String(r[2]),
          date: String(r[3]),
          amount: Number(r[4]) || 200,
          paymentMethod: String(r[5]) || "Cash",
          paymentStatus: String(r[6]) || "Paid",
          receiptUrl: String(r[7])
        });
      }
    });
  }
  return successResponse({ receipts: receipts });
}

function handlePatientTreatmentPlans(ss, patientId) {
  var sheet = ss.getSheetByName("TREATMENT_PLANS");
  var plans = [];
  if (sheet && sheet.getLastRow() > 1) {
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getValues();
    rows.forEach(function(r) {
      if (String(r[1]).trim().toUpperCase() === patientId) {
        var isVisible = (r[5] === "" || r[5] === true || String(r[5]).toLowerCase() === "true");
        if (isVisible) {
          plans.push({
            planId: String(r[0]),
            patientId: String(r[1]),
            treatmentPlan: String(r[2]),
            startDate: String(r[3]),
            status: String(r[4]) || "Active"
          });
        }
      }
    });
  }
  return successResponse({ plans: plans });
}

function handlePatientProfile(ss, patientId) {
  var pSheet = ss.getSheetByName("PATIENTS");
  var aSheet = ss.getSheetByName("PATIENT_AUTH");
  var pRows = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 12).getValues();
  var patient = null;

  for (var i = 0; i < pRows.length; i++) {
    if (String(pRows[i][0]).trim().toUpperCase() === patientId) {
      patient = {
        patientId: String(pRows[i][0]),
        registrationDate: String(pRows[i][1]),
        name: String(pRows[i][2]),
        age: String(pRows[i][3]),
        gender: String(pRows[i][4]),
        phone: String(pRows[i][5]),
        altPhone: String(pRows[i][6]),
        address: String(pRows[i][7]),
        dob: String(pRows[i][8]),
        emergencyContact: String(pRows[i][9]),
        firstVisitReason: String(pRows[i][10]),
        status: String(pRows[i][11])
      };
      break;
    }
  }

  var pin = null;
  if (aSheet && aSheet.getLastRow() > 1) {
    var aRows = aSheet.getRange(2, 1, aSheet.getLastRow() - 1, 6).getValues();
    for (var j = 0; j < aRows.length; j++) {
      if (String(aRows[j][0]).trim().toUpperCase() === patientId) {
        pin = String(aRows[j][4]);
        break;
      }
    }
  }

  if (!patient) return errorResponse("NOT_FOUND", "Profile not found.");
  patient.recoveryPin = pin;
  return successResponse({ patient: patient });
}

function handlePatientPostAction(ss, patientId, action, payload) {
  if (action === "patient_change_password") {
    var currentPassword = payload.currentPassword;
    var newPassword = payload.newPassword;
    if (!currentPassword || !newPassword || newPassword.length < 4) {
      return errorResponse("INVALID_INPUT", "New password must be at least 4 characters long.");
    }

    var authSheet = ss.getSheetByName("PATIENT_AUTH");
    var aRows = authSheet.getRange(2, 1, authSheet.getLastRow() - 1, 9).getValues();
    var targetRow = -1;
    var storedHash = null;
    var storedSalt = null;
    var storedPin = null;

    for (var i = 0; i < aRows.length; i++) {
      if (String(aRows[i][0]).trim().toUpperCase() === patientId) {
        targetRow = i + 2;
        storedHash = String(aRows[i][2]);
        storedSalt = String(aRows[i][3]);
        storedPin = String(aRows[i][4]);
        break;
      }
    }

    if (targetRow === -1) return errorResponse("NOT_FOUND", "Security credentials not found.");

    var isCurrentValid = (hashPassword(currentPassword, storedSalt) === storedHash) || (currentPassword === storedPin);
    if (!isCurrentValid) {
      return errorResponse("AUTH_FAILED", "Current password or PIN is incorrect.");
    }

    var newSalt = generateSalt();
    var newHash = hashPassword(newPassword, newSalt);
    authSheet.getRange(targetRow, 3, 1, 2).setValues([[newHash, newSalt]]);
    authSheet.getRange(targetRow, 9).setValue(new Date().toISOString());

    logAudit("PATIENT", patientId, "CHANGE_PASSWORD", patientId, "SUCCESS");
    return successResponse(null, "Password changed successfully!");
  }

  if (action === "patient_logout") {
    logAudit("PATIENT", patientId, "LOGOUT", patientId, "OK");
    return successResponse(null, "Session ended successfully.");
  }

  return errorResponse("UNKNOWN_ACTION", "Action not supported.");
}

// =============================================================================
// 8. PUBLIC ENQUIRIES CONTROLLER
// =============================================================================

function handlePublicEnquiry(ss, data) {
  var enquirySheet = ss.getSheetByName("ENQUIRIES") || ss.insertSheet("ENQUIRIES");
  var headers = [
    "id", "date", "time", "name", "phone", "painArea",
    "duration", "appointmentDate", "concern", "status",
    "linkedPatientId", "metaNote", "createdAt", "updatedAt"
  ];
  ensureSheetHeaders(enquirySheet, headers, "#1E3A5F", "#ffffff");

  var newId = String(data.id || data.enquiryId || ("ENQ-" + Date.now().toString().slice(-6))).trim();
  var today = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd");
  var timeNow = Utilities.formatDate(new Date(), "Asia/Kolkata", "hh:mm a");

  var metaNoteVal = data.rejectionReason
    ? ("REASON:" + String(data.rejectionReason).trim())
    : (data.confirmedTime || "");
  if (!metaNoteVal && (data.age || data.gender)) {
    metaNoteVal = "AGE:" + String(data.age || "").trim() + "|GEN:" + String(data.gender || "").trim();
  }

  var rowVals = [
    newId,
    data.date || today,
    data.time || timeNow,
    data.name || data.patientName || "Anonymous",
    data.phone || "",
    data.painArea || data.service || data.reason || "General Consultation",
    data.duration || "Recent",
    data.appointmentDate || data.date || "Flexible",
    data.concern || data.message || "",
    data.status || "NEW",
    data.linkedPatientId || data.patientId || "",
    metaNoteVal,
    data.createdAt || new Date().toISOString(),
    new Date().toISOString()
  ];

  var existingRow = -1;
  if (enquirySheet.getLastRow() > 1) {
    var ids = enquirySheet.getRange(2, 1, enquirySheet.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0] || "").trim().toUpperCase() === newId.toUpperCase()) {
        existingRow = i + 2;
        break;
      }
    }
  }

  if (existingRow > 0) {
    enquirySheet.getRange(existingRow, 1, 1, rowVals.length).setValues([rowVals]);
  } else {
    enquirySheet.appendRow(rowVals);
  }

  logAudit("PUBLIC", data.patientId || "GUEST", "SUBMIT_ENQUIRY", newId, "SUCCESS");
  return successResponse({ id: newId, status: rowVals[9] }, "Consultation enquiry recorded.");
}

function handleDoctorUpdateEnquiryStatus(ss, data) {
  var targetId = String((data && (data.enquiryId || data.id || data.appointmentId)) || "").trim().toUpperCase();
  var nextStatus = String((data && data.status) || "Approved").trim();
  var linkedPid = String((data && (data.linkedPatientId || data.patientId)) || "").trim();
  var confirmedTime = String((data && data.confirmedTime) || "").trim();
  var rejectionReason = String((data && data.rejectionReason) || "").trim();
  var eSheet = ss.getSheetByName("ENQUIRIES");
  if (!eSheet || eSheet.getLastRow() < 2) {
    return errorResponse("NOT_FOUND", "Enquiries sheet empty.");
  }

  var maxCols = Math.max(eSheet.getLastColumn(), 14);
  var rows = eSheet.getRange(2, 1, eSheet.getLastRow() - 1, maxCols).getValues();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || "").trim().toUpperCase() === targetId) {
      var rNum = i + 2;
      if (confirmedTime) {
        eSheet.getRange(rNum, 3).setValue(confirmedTime);
      }
      eSheet.getRange(rNum, 10).setValue(nextStatus);
      if (linkedPid) {
        eSheet.getRange(rNum, 11).setValue(linkedPid);
      }
      if (rejectionReason) {
        eSheet.getRange(rNum, 12).setValue("REASON:" + rejectionReason);
      } else if (confirmedTime) {
        eSheet.getRange(rNum, 12).setValue("TIME:" + confirmedTime);
      } else {
        eSheet.getRange(rNum, 12).setValue("");
      }
      eSheet.getRange(rNum, 14).setValue(new Date().toISOString());
      logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "UPDATE_ENQUIRY_STATUS", targetId + "->" + nextStatus, "OK");
      return successResponse({
        enquiryId: targetId,
        status: nextStatus,
        linkedPatientId: linkedPid,
        confirmedTime: confirmedTime,
        rejectionReason: rejectionReason
      }, "Enquiry status updated cleanly.");
    }
  }
  return errorResponse("NOT_FOUND", "Enquiry ID not found in Google Sheet.");
}

// =============================================================================
// 9. DOCTOR CONTROLLERS & SYNC ENGINE
// =============================================================================

function handleDoctorPatientSearch(ss, query) {
  if (!query) return successResponse({ patients: [] });
  var cleanQ = String(query).trim().toLowerCase();
  var pSheet = ss.getSheetByName("PATIENTS");
  var results = [];

  if (pSheet && pSheet.getLastRow() > 1) {
    var pData = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 12).getValues();
    pData.forEach(function(r) {
      var id = String(r[0] || "").toLowerCase();
      var name = String(r[2] || "").toLowerCase();
      var phone = normalizePhone(r[5]);
      if (id.indexOf(cleanQ) !== -1 || name.indexOf(cleanQ) !== -1 || phone.indexOf(cleanQ) !== -1) {
        results.push({
          patientId: String(r[0]),
          registrationDate: String(r[1]),
          name: String(r[2]),
          age: String(r[3]),
          gender: String(r[4]),
          phone: String(r[5]),
          address: String(r[7]),
          status: String(r[11]) || "Active"
        });
      }
    });
  }
  return successResponse({ patients: results });
}

function handleDoctorGetPatientDetails(ss, patientId) {
  if (!patientId) return errorResponse("MISSING_ID", "Patient ID required.");
  var cleanId = String(patientId).trim().toUpperCase();

  var profileRes = handlePatientProfile(ss, cleanId);
  if (!profileRes.success) return profileRes;

  var patient = profileRes.data.patient;

  var authSheet = ss.getSheetByName("PATIENT_AUTH");
  var accountStatus = "active";
  var lastLogin = "";
  if (authSheet && authSheet.getLastRow() > 1) {
    var aRows = authSheet.getRange(2, 1, authSheet.getLastRow() - 1, 7).getValues();
    for (var i = 0; i < aRows.length; i++) {
      if (String(aRows[i][0]).trim().toUpperCase() === cleanId) {
        accountStatus = String(aRows[i][5]) || "active";
        lastLogin = String(aRows[i][6]) || "";
        break;
      }
    }
  }

  var visitSheet = ss.getSheetByName("VISITS");
  var visits = [];
  if (visitSheet && visitSheet.getLastRow() > 1) {
    var vData = visitSheet.getRange(2, 1, visitSheet.getLastRow() - 1, 19).getValues();
    vData.forEach(function(r) {
      if (String(r[1]).trim().toUpperCase() === cleanId) {
        visits.push({
          visitId: String(r[0]),
          visitNumber: Number(r[4]) || 1,
          date: String(r[5]),
          time: String(r[6]),
          diagnosis: String(r[9]),
          treatmentNotes: String(r[10]),
          status: String(r[12]),
          amount: r[15] || 200,
          patientVisible: (r[16] === "" || r[16] === true || String(r[16]).toLowerCase() === "true")
        });
      }
    });
  }

  var apptsRes = handlePatientAppointments(ss, cleanId);
  var receiptsRes = handlePatientReceipts(ss, cleanId);
  var plansRes = handlePatientTreatmentPlans(ss, cleanId);

  return successResponse({
    patient: patient,
    accountStatus: accountStatus,
    lastLogin: lastLogin,
    recoveryPin: patient.recoveryPin,
    visits: visits,
    appointments: apptsRes.data ? apptsRes.data.appointments : [],
    receipts: receiptsRes.data ? receiptsRes.data.receipts : [],
    plans: plansRes.data ? plansRes.data.plans : []
  });
}

function handleDoctorSyncPatient(ss, data) {
  var sheet = ss.getSheetByName("PATIENTS") || ss.insertSheet("PATIENTS");
  var lastRow = sheet.getLastRow();
  var rows = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, 6).getValues() : [];
  var existingRow = -1;
  var incomingId = String(data.patientId || "").trim().toUpperCase();
  var incomingPhone = normalizePhone(data.phone);

  for (var i = 0; i < rows.length; i++) {
    var rowId = String(rows[i][0] || "").trim().toUpperCase();
    var rowPhone = normalizePhone(rows[i][5]);
    if (rowId === incomingId || (incomingPhone.length === 10 && rowPhone.length === 10 && rowPhone === incomingPhone)) {
      existingRow = i + 2;
      break;
    }
  }

  var rowVals = [
    data.patientId || "",
    data.registrationDate || new Date().toISOString().slice(0, 10),
    data.name || "",
    data.age || "",
    data.gender || "",
    data.phone || "",
    data.altPhone || "",
    data.address || "Vindhyachal, Mirzapur",
    data.dob || "",
    data.emergencyContact || "",
    data.firstVisitReason || "",
    data.status || "Waiting for Doctor",
    data.createdAt || new Date().toISOString(),
    new Date().toISOString(),
    data.lastDiagnosis || "",
    data.lastFee || "",
    data.followUpDate || "",
    data.followUpTime || "",
    data.isDailyCourse ? "true" : "false",
    data.dailyCourseDuration || "",
    data.dailyCourseStartDate || "",
    data.dailyCourseEndDate || "",
    data.packageTotalPrice || "",
    data.packagePerSessionFee || "",
    data.recoveredCondition || "",
    data.treatmentCompletedDate || ""
  ];

  if (existingRow > 0) {
    sheet.getRange(existingRow, 1, 1, rowVals.length).setValues([rowVals]);
  } else {
    sheet.appendRow(rowVals);
  }

  logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "SYNC_PATIENT", data.patientId, "OK");
  return successResponse({ patientId: data.patientId }, "Patient record synchronized.");
}

function handleDoctorSyncVisit(ss, data) {
  var sheet = ss.getSheetByName("VISITS") || ss.insertSheet("VISITS");
  var rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues() : [];
  var existingRow = -1;
  var targetVid = String(data.visitId || "").trim().toUpperCase();

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || "").trim().toUpperCase() === targetVid) {
      existingRow = i + 2;
      break;
    }
  }

  var parsedFee = (data.fee !== undefined && data.fee !== null && String(data.fee).trim() !== "")
    ? String(data.fee).replace(/[^0-9]/g, "")
    : (data.amount !== undefined && data.amount !== null && String(data.amount).trim() !== "" ? String(data.amount).replace(/[^0-9]/g, "") : "200");

  var visitDateStr = String(data.date || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"));
  var visitTimeStr = String(data.time || Utilities.formatDate(new Date(), "Asia/Kolkata", "hh:mm a"));

  var rowVals = [
    data.visitId || "",
    data.patientId || "",
    data.patientName || "",
    data.phone || "",
    data.visitNumber || 1,
    visitDateStr,
    visitTimeStr,
    data.reason || "Physiotherapy Rehabilitation",
    data.complaint || "",
    data.diagnosis || "Under Evaluation",
    data.treatmentNotes || "",
    data.followUpDate || "",
    data.status || "Completed",
    data.doctor || "Dr. Satyam Vishwakarma",
    data.appointmentId || "",
    parsedFee === "" ? "200" : parsedFee,
    data.patientVisible !== false,
    data.createdAt || new Date().toISOString(),
    new Date().toISOString(),
    data.followUpTime || "",
    data.paymentMode || "Cash"
  ];

  // Store date (col 6) and time (col 7) as plain text "@" so Google Sheets never converts them into 1899 LMT Date serials
  if (existingRow > 0) {
    sheet.getRange(existingRow, 6, 1, 2).setNumberFormat("@");
    sheet.getRange(existingRow, 1, 1, rowVals.length).setValues([rowVals]);
  } else {
    var targetNewRow = sheet.getLastRow() + 1;
    sheet.getRange(targetNewRow, 6, 1, 2).setNumberFormat("@");
    sheet.getRange(targetNewRow, 1, 1, rowVals.length).setValues([rowVals]);
  }

  logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "SYNC_VISIT", data.patientId, "OK");
  return successResponse({ visitId: data.visitId }, "Visit synchronized.");
}

function handleDoctorSyncAppointment(ss, data) {
  var sheet = ss.getSheetByName("APPOINTMENTS") || ss.insertSheet("APPOINTMENTS");
  var rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues() : [];
  var existingRow = -1;

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === String(data.appointmentId)) {
      existingRow = i + 2;
      break;
    }
  }

  var rowVals = [
    data.appointmentId || ("APT-" + Date.now().toString().slice(-6)),
    data.patientId || "",
    data.date || new Date().toISOString().slice(0, 10),
    data.time || "10:00 AM",
    data.type || "Follow-up",
    data.status || "Upcoming",
    data.notes || "",
    data.createdAt || new Date().toISOString(),
    new Date().toISOString()
  ];

  if (existingRow > 0) {
    sheet.getRange(existingRow, 1, 1, rowVals.length).setValues([rowVals]);
  } else {
    sheet.appendRow(rowVals);
  }

  logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "SYNC_APPOINTMENT", data.patientId, "OK");
  return successResponse({ appointmentId: rowVals[0] }, "Appointment synchronized.");
}

function handleDoctorSyncReceipt(ss, data) {
  var sheet = ss.getSheetByName("RECEIPTS") || ss.insertSheet("RECEIPTS");
  var rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues() : [];
  var existingRow = -1;

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === String(data.receiptId)) {
      existingRow = i + 2;
      break;
    }
  }

  var rowVals = [
    data.receiptId || ("REC-" + Date.now().toString().slice(-6)),
    data.patientId || "",
    data.visitId || "",
    data.date || new Date().toISOString().slice(0, 10),
    data.amount || 200,
    data.paymentMethod || "Cash",
    data.paymentStatus || "Paid",
    data.receiptUrl || "",
    data.createdAt || new Date().toISOString()
  ];

  if (existingRow > 0) {
    sheet.getRange(existingRow, 1, 1, rowVals.length).setValues([rowVals]);
  } else {
    sheet.appendRow(rowVals);
  }

  logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "SYNC_RECEIPT", data.patientId, "OK");
  return successResponse({ receiptId: rowVals[0] }, "Receipt synchronized.");
}

function handleDoctorSyncTreatmentPlan(ss, data) {
  var sheet = ss.getSheetByName("TREATMENT_PLANS") || ss.insertSheet("TREATMENT_PLANS");
  var rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues() : [];
  var existingRow = -1;

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === String(data.planId)) {
      existingRow = i + 2;
      break;
    }
  }

  var rowVals = [
    data.planId || ("PLN-" + Date.now().toString().slice(-6)),
    data.patientId || "",
    data.treatmentPlan || "",
    data.startDate || new Date().toISOString().slice(0, 10),
    data.status || "Active",
    data.patientVisible !== false,
    data.createdAt || new Date().toISOString(),
    new Date().toISOString()
  ];

  if (existingRow > 0) {
    sheet.getRange(existingRow, 1, 1, rowVals.length).setValues([rowVals]);
  } else {
    sheet.appendRow(rowVals);
  }

  logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "SYNC_PLAN", data.patientId, "OK");
  return successResponse({ planId: rowVals[0] }, "Treatment plan synchronized.");
}

function handleDoctorSyncPatientAuth(ss, data) {
  var sheet = ss.getSheetByName("PATIENT_AUTH") || ss.insertSheet("PATIENT_AUTH");
  var rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues() : [];
  var targetRow = -1;

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).trim().toUpperCase() === String(data.patientId).trim().toUpperCase()) {
      targetRow = i + 2;
      break;
    }
  }

  var rowVals = [
    data.patientId,
    data.phone || data.loginIdentifier || "",
    data.passwordHash || "",
    data.passwordSalt || "",
    data.recoveryPin || generateRecoveryPin(),
    data.status || "active",
    data.lastLogin || "",
    data.createdAt || new Date().toISOString(),
    new Date().toISOString()
  ];

  if (targetRow > 0) {
    sheet.getRange(targetRow, 1, 1, rowVals.length).setValues([rowVals]);
  } else {
    sheet.appendRow(rowVals);
  }

  return successResponse({ patientId: data.patientId }, "Patient credentials synced.");
}

function handleDoctorDeletePatient(ss, data) {
  var targetId = String((data && data.patientId) || "").trim().toUpperCase();
  var targetPhone = normalizePhone(data && data.phone);

  var pSheet = ss.getSheetByName("PATIENTS");
  if (pSheet && pSheet.getLastRow() > 1) {
    var pCols = Math.max(pSheet.getLastColumn(), 6);
    var pValues = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, pCols).getValues();
    for (var i = pValues.length - 1; i >= 0; i--) {
      var rId = String(pValues[i][0] || "").trim().toUpperCase();
      var rPh = normalizePhone(pValues[i][5]);
      if ((targetId && rId === targetId) || (targetPhone.length === 10 && rPh === targetPhone)) {
        pSheet.deleteRow(i + 2);
      }
    }
  }

  // Cascade delete all visits, appointments, receipts & plans belonging to this patient so they NEVER resurrect
  var vSheet = ss.getSheetByName("VISITS");
  if (vSheet && vSheet.getLastRow() > 1) {
    var vCols = Math.max(vSheet.getLastColumn(), 4);
    var vValues = vSheet.getRange(2, 1, vSheet.getLastRow() - 1, vCols).getValues();
    for (var j = vValues.length - 1; j >= 0; j--) {
      var vPid = String(vValues[j][1] || "").trim().toUpperCase();
      var vPh = normalizePhone(vValues[j][3]);
      if ((targetId && vPid === targetId) || (targetPhone.length === 10 && vPh === targetPhone)) {
        vSheet.deleteRow(j + 2);
      }
    }
  }

  ["APPOINTMENTS", "RECEIPTS", "TREATMENT_PLANS"].forEach(function(tabName) {
    var sh = ss.getSheetByName(tabName);
    if (sh && sh.getLastRow() > 1 && targetId) {
      var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
      for (var k = vals.length - 1; k >= 0; k--) {
        if (String(vals[k][1] || "").trim().toUpperCase() === targetId) {
          sh.deleteRow(k + 2);
        }
      }
    }
  });

  logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "DELETE_PATIENT", targetId || targetPhone, "OK");
  return successResponse({ patientId: targetId }, "Patient and associated sheet records removed.");
}

function handleDoctorDeleteVisit(ss, data) {
  var targetVid = String((data && data.visitId) || "").trim().toUpperCase();
  var vSheet = ss.getSheetByName("VISITS");
  if (targetVid && vSheet && vSheet.getLastRow() > 1) {
    var vValues = vSheet.getRange(2, 1, vSheet.getLastRow() - 1, 1).getValues();
    for (var i = vValues.length - 1; i >= 0; i--) {
      if (String(vValues[i][0] || "").trim().toUpperCase() === targetVid) {
        vSheet.deleteRow(i + 2);
      }
    }
  }
  logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "DELETE_VISIT", targetVid, "OK");
  return successResponse({ visitId: targetVid }, "Visit removed from Sheet.");
}

function handleDoctorDeleteEnquiry(ss, data) {
  var targetId = String((data && (data.enquiryId || data.id)) || "").trim().toUpperCase();
  var targetPhone = normalizePhone(data && data.phone);
  var eSheet = ss.getSheetByName("ENQUIRIES");
  if (eSheet && eSheet.getLastRow() > 1) {
    var cols = Math.max(eSheet.getLastColumn(), 5);
    var eValues = eSheet.getRange(2, 1, eSheet.getLastRow() - 1, cols).getValues();
    for (var i = eValues.length - 1; i >= 0; i--) {
      var rId = String(eValues[i][0] || "").trim().toUpperCase();
      var rPh = normalizePhone(eValues[i][4]);
      if ((targetId && rId === targetId) || (!targetId && targetPhone.length === 10 && rPh === targetPhone)) {
        eSheet.deleteRow(i + 2);
      }
    }
  }
  logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "DELETE_ENQUIRY", targetId || targetPhone, "OK");
  return successResponse({ enquiryId: targetId }, "Enquiry removed permanently from Sheet.");
}

function handleDoctorConvertEnquiry(ss, data) {
  var enquiryId = data.enquiryId;
  var enquirySheet = ss.getSheetByName("ENQUIRIES");
  if (!enquirySheet || enquirySheet.getLastRow() < 2) return errorResponse("NOT_FOUND", "Enquiries sheet empty.");

  var eRows = enquirySheet.getRange(2, 1, enquirySheet.getLastRow() - 1, 12).getValues();
  var targetEnquiryRow = -1;
  var enquiryData = null;

  for (var i = 0; i < eRows.length; i++) {
    if (String(eRows[i][0]) === String(enquiryId)) {
      targetEnquiryRow = i + 2;
      enquiryData = {
        name: String(eRows[i][3]),
        phone: String(eRows[i][4]),
        condition: String(eRows[i][5]),
        concern: String(eRows[i][8])
      };
      break;
    }
  }

  if (targetEnquiryRow === -1) return errorResponse("NOT_FOUND", "Enquiry not found.");

  var patientSheet = ss.getSheetByName("PATIENTS");
  var pRows = patientSheet.getLastRow() > 1 ? patientSheet.getRange(2, 1, patientSheet.getLastRow() - 1, 6).getValues() : [];
  var existingPatientId = null;
  var normPhone = normalizePhone(enquiryData.phone);

  for (var j = 0; j < pRows.length; j++) {
    if (normalizePhone(pRows[j][5]) === normPhone) {
      existingPatientId = String(pRows[j][0]);
      break;
    }
  }

  var finalPatientId = existingPatientId;
  var isNewPatient = false;

  if (!finalPatientId) {
    var maxNum = 0;
    for (var k = 0; k < pRows.length; k++) {
      var idStr = String(pRows[k][0]);
      if (idStr.indexOf("VPR-") === 0) {
        var n = parseInt(idStr.replace("VPR-", ""), 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }
    }
    finalPatientId = "VPR-" + ("0000" + (maxNum + 1)).slice(-4);
    isNewPatient = true;

    patientSheet.appendRow([
      finalPatientId,
      new Date().toISOString().slice(0, 10),
      enquiryData.name,
      "35",
      "Other",
      enquiryData.phone,
      "",
      "Vindhyachal, Mirzapur",
      "",
      "",
      enquiryData.condition || enquiryData.concern,
      "Active",
      new Date().toISOString(),
      new Date().toISOString()
    ]);

    var authSheet = ss.getSheetByName("PATIENT_AUTH");
    var pin = generateRecoveryPin();
    var salt = generateSalt();
    authSheet.appendRow([
      finalPatientId,
      enquiryData.phone,
      hashPassword(pin, salt),
      salt,
      pin,
      "active",
      "",
      new Date().toISOString(),
      new Date().toISOString()
    ]);
  }

  enquirySheet.getRange(targetEnquiryRow, 10).setValue("CONVERTED");
  enquirySheet.getRange(targetEnquiryRow, 11).setValue(finalPatientId);
  enquirySheet.getRange(targetEnquiryRow, 14).setValue(new Date().toISOString());

  logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "CONVERT_ENQUIRY", finalPatientId, "OK");
  return successResponse({
    patientId: finalPatientId,
    isNewPatient: isNewPatient,
    enquiryId: enquiryId
  }, "Enquiry converted successfully.");
}

function handleDoctorLinkEnquiry(ss, data) {
  var enquiryId = data.enquiryId;
  var targetPatientId = data.patientId;
  var enquirySheet = ss.getSheetByName("ENQUIRIES");
  if (!enquirySheet || enquirySheet.getLastRow() < 2) return errorResponse("NOT_FOUND", "No enquiries.");

  var eRows = enquirySheet.getRange(2, 1, enquirySheet.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < eRows.length; i++) {
    if (String(eRows[i][0]) === String(enquiryId)) {
      enquirySheet.getRange(i + 2, 10).setValue("LINKED");
      enquirySheet.getRange(i + 2, 11).setValue(targetPatientId);
      enquirySheet.getRange(i + 2, 14).setValue(new Date().toISOString());
      logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "LINK_ENQUIRY", targetPatientId, "OK");
      return successResponse({ enquiryId: enquiryId, patientId: targetPatientId }, "Enquiry linked to patient.");
    }
  }
  return errorResponse("NOT_FOUND", "Enquiry not found.");
}

function handleDoctorHideEnquiry(ss, data) {
  var enquiryId = data.enquiryId;
  var enquirySheet = ss.getSheetByName("ENQUIRIES");
  var eRows = enquirySheet.getRange(2, 1, enquirySheet.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < eRows.length; i++) {
    if (String(eRows[i][0]) === String(enquiryId)) {
      var currentStatus = enquirySheet.getRange(i + 2, 10).getValue();
      var newStatus = (currentStatus === "HIDDEN" || currentStatus === "Hidden / Spam") ? "NEW" : "HIDDEN";
      enquirySheet.getRange(i + 2, 10).setValue(newStatus);
      return successResponse({ enquiryId: enquiryId, status: newStatus }, "Status updated.");
    }
  }
  return errorResponse("NOT_FOUND", "Enquiry not found.");
}

function handleDoctorSetPatientPassword(ss, data) {
  var patientId = data.patientId;
  var newPassword = data.newPassword;
  if (!patientId || !newPassword || newPassword.length < 4) {
    return errorResponse("INVALID_INPUT", "Valid Patient ID and password (min 4 chars) required.");
  }

  var authSheet = ss.getSheetByName("PATIENT_AUTH");
  var aRows = authSheet.getRange(2, 1, authSheet.getLastRow() - 1, 1).getValues();
  var targetRow = -1;

  for (var i = 0; i < aRows.length; i++) {
    if (String(aRows[i][0]).trim().toUpperCase() === String(patientId).trim().toUpperCase()) {
      targetRow = i + 2;
      break;
    }
  }

  var salt = generateSalt();
  var newHash = hashPassword(newPassword, salt);

  if (targetRow > 0) {
    authSheet.getRange(targetRow, 3, 1, 2).setValues([[newHash, salt]]);
    authSheet.getRange(targetRow, 9).setValue(new Date().toISOString());
  } else {
    authSheet.appendRow([
      patientId,
      "",
      newHash,
      salt,
      generateRecoveryPin(),
      "active",
      "",
      new Date().toISOString(),
      new Date().toISOString()
    ]);
  }

  logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "SET_PASSWORD", patientId, "OK");
  return successResponse(null, "Password set successfully for patient.");
}

function handleDoctorTogglePatientStatus(ss, data) {
  var patientId = data.patientId;
  var targetStatus = data.status;
  var authSheet = ss.getSheetByName("PATIENT_AUTH");
  var aRows = authSheet.getRange(2, 1, authSheet.getLastRow() - 1, 1).getValues();

  for (var i = 0; i < aRows.length; i++) {
    if (String(aRows[i][0]).trim().toUpperCase() === String(patientId).trim().toUpperCase()) {
      authSheet.getRange(i + 2, 6).setValue(targetStatus);
      authSheet.getRange(i + 2, 9).setValue(new Date().toISOString());
      logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "TOGGLE_STATUS", patientId, targetStatus);
      return successResponse({ patientId: patientId, status: targetStatus }, "Status updated.");
    }
  }
  return errorResponse("NOT_FOUND", "Patient auth not found.");
}

function collectSheetSnapshotData_(ss) {
  var rawPatients = [];
  var activePatientPids = {};
  var activePatientPhones = {};
  var waitingPatientPids = {};
  var waitingPatientPhones = {};
  var patients = [];
  var visits = [];
  var enquiries = [];

  // 1. Collect PATIENTS first so orphan VISITS from previously deleted patients never leak in or attach to waiting patients
  var pSheet = ss.getSheetByName("PATIENTS");
  if (pSheet && pSheet.getLastRow() > 1) {
    var pCols = Math.min(Math.max(pSheet.getLastColumn(), 12), 26);
    var pData = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, pCols).getValues();
    pData.forEach(function(r) {
      if (r[0]) {
        var pidKey = String(r[0]).trim().toUpperCase();
        var phKey = normalizePhone(r[5]);
        var rawStatus = String(r[11] || "").trim();
        activePatientPids[pidKey] = true;
        if (phKey.length === 10) activePatientPhones[phKey] = true;
        if (rawStatus.toLowerCase().indexOf("wait") !== -1) {
          waitingPatientPids[pidKey] = true;
          if (phKey.length === 10) waitingPatientPhones[phKey] = true;
        }
        rawPatients.push({ r: r, pCols: pCols, pidKey: pidKey, phKey: phKey, rawStatus: rawStatus });
      }
    });
  }

  // 2. Collect VISITS belonging only to active Patients in PATIENTS sheet
  var visitCountByPid = {};
  var visitCountByPhone = {};
  var vSheet = ss.getSheetByName("VISITS");
  if (vSheet && vSheet.getLastRow() > 1) {
    var vCols = Math.min(Math.max(vSheet.getLastColumn(), 14), 21);
    var vRange = vSheet.getRange(2, 1, vSheet.getLastRow() - 1, vCols);
    var vData = vRange.getValues();
    var vDisplay = vRange.getDisplayValues();
    vData.forEach(function(r, idx) {
      var dRow = vDisplay[idx] || [];
      if (r[0] && r[1]) {
        var vPid = String(r[1]).trim().toUpperCase();
        var vPh = normalizePhone(r[3]);
        var exactPidActive = Boolean(activePatientPids[vPid]);
        var phoneMatchedNonWaiting = Boolean(vPh.length === 10 && activePatientPhones[vPh] && !waitingPatientPhones[vPh]);
        var belongsToExisting = exactPidActive || phoneMatchedNonWaiting;
        if (!belongsToExisting) return;
        // Never attach any visit row to a Waiting for Doctor patient
        if (waitingPatientPids[vPid] || (vPh.length === 10 && waitingPatientPhones[vPh] && !exactPidActive)) return;

        var rawAmt = vCols >= 16 ? r[15] : "";
        var cleanAmtStr = (rawAmt !== undefined && rawAmt !== null && String(rawAmt).trim() !== "")
          ? ("₹" + String(rawAmt).replace(/[^0-9]/g, ""))
          : "";
        var formattedDate = (r[5] instanceof Date)
          ? Utilities.formatDate(r[5], "Asia/Kolkata", "yyyy-MM-dd")
          : String(r[5] || "");
        // Prefer exact display text from Sheet cell so 1899 LMT Date offsets never shift clock time
        var rawDispTime = String(dRow[6] || "").trim();
        var formattedTime = rawDispTime && !/1899|GMT/i.test(rawDispTime)
          ? rawDispTime
          : ((r[6] instanceof Date)
              ? Utilities.formatDate(r[6], ss.getSpreadsheetTimeZone() || "Asia/Kolkata", "hh:mm a")
              : String(r[6] || ""));
        if (vPid) visitCountByPid[vPid] = (visitCountByPid[vPid] || 0) + 1;
        if (vPh.length === 10) visitCountByPhone[vPh] = (visitCountByPhone[vPh] || 0) + 1;

        visits.push({
          visitId: String(r[0]),
          patientId: String(r[1]),
          patientName: String(r[2]),
          phone: String(r[3]),
          visitNumber: Number(r[4]) || 1,
          date: formattedDate,
          time: formattedTime,
          reason: String(r[7]),
          complaint: String(r[8]),
          diagnosis: String(r[9]),
          treatmentNotes: String(r[10]),
          followUpDate: String(r[11]),
          status: String(r[12]) || "Completed",
          doctor: String(r[13]) || "Dr. Satyam Vishwakarma",
          fee: cleanAmtStr || "₹200",
          followUpTime: (vCols >= 20 && r[19]) ? String(r[19]) : "",
          paymentMode: (vCols >= 21 && r[20]) ? String(r[20]) : "Cash"
        });
      }
    });
  }

  // 3. Build PATIENTS array preserving Waiting for Doctor cleanly when unconfirmed
  rawPatients.forEach(function(item) {
    var r = item.r;
    var pCols = item.pCols;
    var pidKey = item.pidKey;
    var phKey = item.phKey;
    var rawStatus = item.rawStatus;

    var matchedVisitCount = rawStatus.toLowerCase().indexOf("wait") !== -1
      ? (visitCountByPid[pidKey] || 0)
      : Math.max(
          visitCountByPid[pidKey] || 0,
          phKey.length === 10 ? (visitCountByPhone[phKey] || 0) : 0
        );
    var hasDiag = (pCols >= 15 && String(r[14] || "").trim() !== "");
    var resolvedStatus;
    if (rawStatus.toLowerCase().indexOf("complete") !== -1) {
      resolvedStatus = rawStatus;
    } else if (rawStatus.toLowerCase().indexOf("wait") !== -1 && (visitCountByPid[pidKey] || 0) === 0) {
      resolvedStatus = "Waiting for Doctor";
    } else if (matchedVisitCount > 0) {
      resolvedStatus = (rawStatus && rawStatus.toLowerCase().indexOf("wait") === -1) ? rawStatus : "Active";
    } else if (!rawStatus || rawStatus.toLowerCase().indexOf("wait") !== -1 || (rawStatus === "Active" && !hasDiag)) {
      resolvedStatus = "Waiting for Doctor";
    } else {
      resolvedStatus = rawStatus;
    }

    var obj = {
      patientId: String(r[0]),
      registrationDate: String(r[1]),
      name: String(r[2]),
      age: String(r[3]),
      gender: String(r[4]),
      phone: String(r[5]),
      altPhone: String(r[6]),
      address: String(r[7]),
      dob: String(r[8]),
      emergencyContact: String(r[9]),
      firstVisitReason: String(r[10]),
      status: resolvedStatus,
      totalVisits: resolvedStatus === "Waiting for Doctor" ? 0 : matchedVisitCount
    };
    if (pCols >= 15 && r[14]) obj.lastDiagnosis = String(r[14]);
    if (pCols >= 16 && r[15]) obj.lastFee = String(r[15]);
    if (pCols >= 17 && r[16]) obj.followUpDate = String(r[16]);
    if (pCols >= 18 && r[17]) obj.followUpTime = String(r[17]);
    if (pCols >= 19 && String(r[18]).toLowerCase() === "true") obj.isDailyCourse = true;
    if (pCols >= 20 && r[19]) obj.dailyCourseDuration = String(r[19]);
    if (pCols >= 21 && r[20]) obj.dailyCourseStartDate = String(r[20]);
    if (pCols >= 22 && r[21]) obj.dailyCourseEndDate = String(r[21]);
    if (pCols >= 23 && r[22]) obj.packageTotalPrice = Number(r[22]) || 0;
    if (pCols >= 24 && r[23]) obj.packagePerSessionFee = Number(r[23]) || 200;
    if (pCols >= 25 && r[24]) obj.recoveredCondition = String(r[24]);
    if (pCols >= 26 && r[25]) obj.treatmentCompletedDate = String(r[25]);
    patients.push(obj);
  });

  var eSheet = ss.getSheetByName("ENQUIRIES");
  if (eSheet && eSheet.getLastRow() > 1) {
    var eCols = Math.min(Math.max(eSheet.getLastColumn(), 10), 14);
    var eData = eSheet.getRange(2, 1, eSheet.getLastRow() - 1, eCols).getValues();
    eData.forEach(function(r) {
      if (r[0]) {
        var metaStr = (eCols >= 12 && r[11]) ? String(r[11]) : "";
        var concernStr = String(r[8] || "");
        var linkedPid = (eCols >= 11 && r[10]) ? String(r[10]).trim() : "";
        var rejReason = "";
        if (metaStr.indexOf("REASON:") === 0) {
          rejReason = metaStr.slice(7).trim();
        }
        var parsedAge = "";
        var parsedGender = "";
        var ageMatch = (metaStr + " " + concernStr).match(/(?:AGE:|Age:\s*)(\d{1,3})/i);
        if (ageMatch && ageMatch[1]) parsedAge = String(ageMatch[1]).trim();
        var genMatch = (metaStr + " " + concernStr).match(/(?:GEN:|Gender:\s*)(Male|Female|Other)/i);
        if (genMatch && genMatch[1]) parsedGender = String(genMatch[1]).trim();

        var enqObj = {
          id: String(r[0]),
          date: String(r[1]),
          time: String(r[2]),
          name: String(r[3]),
          phone: String(r[4]),
          painArea: String(r[5]),
          duration: String(r[6]),
          appointmentDate: String(r[7]),
          concern: concernStr,
          status: String(r[9]) || "NEW"
        };
        if (parsedAge) enqObj.age = parsedAge;
        if (parsedGender) enqObj.gender = parsedGender;
        if (linkedPid) {
          enqObj.linkedPatientId = linkedPid;
          enqObj.patientId = linkedPid;
        }
        if (rejReason) {
          enqObj.rejectionReason = rejReason;
        }
        enquiries.push(enqObj);
      }
    });
  }

  var reviews = readReviewsFromSheet_(ss);

  return { patients: patients, visits: visits, enquiries: enquiries, reviews: reviews };
}

function handleDoctorFetchAll(ss) {
  var snap = collectSheetSnapshotData_(ss);
  return successResponse(snap, "All records retrieved successfully.");
}

// =============================================================================
// 11. AUTOMATIC NIGHTLY GOOGLE DRIVE BACKUP (11:40 PM IST DAILY)
// =============================================================================
var DRIVE_BACKUP_FOLDER_NAME = "Vindhy Physio & Rehab Daily Backups";

function getOrCreateDriveBackupFolder_() {
  var folders = DriveApp.getFoldersByName(DRIVE_BACKUP_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(DRIVE_BACKUP_FOLDER_NAME);
}

/**
 * Runs automatically every night at 11:40 PM IST via time-based trigger,
 * or manually from Settings -> "Backup to Google Drive Now".
 * Creates BOTH a daily JSON backup and a Google Sheet snapshot in Google Drive.
 */
function computeDriveSnapshotHash_(snap) {
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    JSON.stringify(snap || {}),
    Utilities.Charset.UTF_8
  );
  return digest.map(function(b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? "0" + v : v;
  }).join("");
}

function runNightlyDriveBackupIST(triggerSource) {
  try {
    var ss = getDatabaseSpreadsheet();
    var now = new Date();
    var dateIST = Utilities.formatDate(now, "Asia/Kolkata", "yyyy-MM-dd");
    var timestampIST = Utilities.formatDate(now, "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss 'IST'");
    var snap = collectSheetSnapshotData_(ss);
    var props = PropertiesService.getScriptProperties();
    var currentHash = computeDriveSnapshotHash_(snap);
    var lastHash = props.getProperty("LAST_DRIVE_BACKUP_HASH") || "";
    var isManual = (typeof triggerSource === "string" && triggerSource.indexOf("MANUAL") === 0);

    // Automatic 11:40 PM IST backups only run if data changed since the previous backup
    if (!isManual && lastHash && currentHash === lastHash) {
      props.setProperty("LAST_DRIVE_BACKUP_STATUS", "SKIPPED (No changes on " + dateIST + ")");
      logAudit("SYSTEM", AUTHORIZED_DOCTOR_EMAIL, "DRIVE_BACKUP_SKIPPED", dateIST, "NO_CHANGES");
      return successResponse({
        skipped: true,
        reason: "NO_CHANGES",
        backupDateIST: dateIST,
        lastBackupAt: props.getProperty("LAST_DRIVE_BACKUP_AT") || "",
        lastBackupDateIST: props.getProperty("LAST_DRIVE_BACKUP_DATE") || "",
        folderUrl: props.getProperty("LAST_DRIVE_FOLDER_URL") || "",
        jsonFileUrl: props.getProperty("LAST_DRIVE_BACKUP_URL") || "",
        sheetSnapshotUrl: props.getProperty("LAST_DRIVE_SHEET_URL") || ""
      }, "No new changes since last backup (" + (props.getProperty("LAST_DRIVE_BACKUP_AT") || "previous") + ") — Drive backup skipped.");
    }

    var folder = getOrCreateDriveBackupFolder_();

    var todaysPatients = snap.patients.filter(function(p) {
      return String(p.registrationDate || "").slice(0, 10) === dateIST;
    });
    var todaysVisits = snap.visits.filter(function(v) {
      return String(v.date || "").slice(0, 10) === dateIST;
    });
    var todaysEnquiries = snap.enquiries.filter(function(e) {
      return String(e.date || "").slice(0, 10) === dateIST;
    });

    var payload = {
      clinic: "Vindhy Physiotherapy & Rehab Center",
      doctor: "Dr. Satyam Vishwakarma",
      backupDateIST: dateIST,
      backupTimestampIST: timestampIST,
      triggerSource: triggerSource || "NIGHTLY_1140PM_IST",
      summary: {
        totalPatients: snap.patients.length,
        totalVisits: snap.visits.length,
        totalEnquiries: snap.enquiries.length,
        todayNewPatients: todaysPatients.length,
        todayVisitsCount: todaysVisits.length,
        todayBookingsCount: todaysEnquiries.length
      },
      data: snap
    };

    var jsonFileName = "VindhyPhysio_Backup_" + dateIST + ".json";
    var jsonContent = JSON.stringify(payload, null, 2);
    var existingJsonFiles = folder.getFilesByName(jsonFileName);
    var jsonFile;
    if (existingJsonFiles.hasNext()) {
      jsonFile = existingJsonFiles.next();
      jsonFile.setContent(jsonContent);
    } else {
      jsonFile = folder.createFile(jsonFileName, jsonContent, MimeType.PLAIN_TEXT);
    }

    var sheetCopyName = "VindhyPhysio_SheetSnapshot_" + dateIST;
    var existingCopies = folder.getFilesByName(sheetCopyName);
    var sheetCopyFile;
    if (existingCopies.hasNext()) {
      existingCopies.next().setTrashed(true);
    }
    sheetCopyFile = DriveApp.getFileById(ss.getId()).makeCopy(sheetCopyName, folder);

    props.setProperty("LAST_DRIVE_BACKUP_AT", timestampIST);
    props.setProperty("LAST_DRIVE_BACKUP_DATE", dateIST);
    props.setProperty("LAST_DRIVE_BACKUP_HASH", currentHash);
    props.setProperty("LAST_DRIVE_BACKUP_URL", jsonFile.getUrl());
    props.setProperty("LAST_DRIVE_SHEET_URL", sheetCopyFile.getUrl());
    props.setProperty("LAST_DRIVE_FOLDER_URL", folder.getUrl());
    props.setProperty("LAST_DRIVE_BACKUP_STATUS", "SUCCESS (" + snap.patients.length + " pts, " + snap.visits.length + " visits)");

    logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "DRIVE_BACKUP", jsonFileName, "OK");

    return successResponse({
      backupDateIST: dateIST,
      timestampIST: timestampIST,
      folderName: DRIVE_BACKUP_FOLDER_NAME,
      folderUrl: folder.getUrl(),
      jsonFileName: jsonFileName,
      jsonFileUrl: jsonFile.getUrl(),
      sheetSnapshotUrl: sheetCopyFile.getUrl(),
      counts: payload.summary
    }, "Backed up cleanly to Google Drive (" + timestampIST + ").");
  } catch (err) {
    try {
      PropertiesService.getScriptProperties().setProperty("LAST_DRIVE_BACKUP_STATUS", "ERROR: " + err.toString());
    } catch (_) {}
    return errorResponse("DRIVE_BACKUP_FAILED", err.toString());
  }
}

function enableNightlyDriveBackupTrigger() {
  try {
    var triggers = ScriptApp.getProjectTriggers();
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === "runNightlyDriveBackupIST") {
        ScriptApp.deleteTrigger(triggers[i]);
      }
    }
    ScriptApp.newTrigger("runNightlyDriveBackupIST")
      .timeBased()
      .everyDays(1)
      .atHour(23)
      .nearMinute(40)
      .inTimezone("Asia/Kolkata")
      .create();

    var props = PropertiesService.getScriptProperties();
    props.setProperty("AUTO_DRIVE_BACKUP_ENABLED", "true");
    var folder = getOrCreateDriveBackupFolder_();
    props.setProperty("LAST_DRIVE_FOLDER_URL", folder.getUrl());

    logAudit("DOCTOR", AUTHORIZED_DOCTOR_EMAIL, "ENABLE_NIGHTLY_BACKUP", "23:40 IST", "OK");
    return successResponse({
      enabled: true,
      schedule: "Daily 11:40 PM IST (Asia/Kolkata)",
      folderUrl: folder.getUrl()
    }, "Automatic daily 11:40 PM IST Google Drive backup enabled!");
  } catch (err) {
    return errorResponse("TRIGGER_SETUP_ERROR", err.toString());
  }
}

function disableNightlyDriveBackupTrigger() {
  try {
    var triggers = ScriptApp.getProjectTriggers();
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === "runNightlyDriveBackupIST") {
        ScriptApp.deleteTrigger(triggers[i]);
      }
    }
    PropertiesService.getScriptProperties().setProperty("AUTO_DRIVE_BACKUP_ENABLED", "false");
    return successResponse({ enabled: false }, "Nightly Google Drive backup paused.");
  } catch (err) {
    return errorResponse("TRIGGER_DISABLE_ERROR", err.toString());
  }
}

function handleDoctorGetBackupStatus(ss) {
  var props = PropertiesService.getScriptProperties();
  var triggers = [];
  var hasTrigger = false;
  try {
    triggers = ScriptApp.getProjectTriggers();
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === "runNightlyDriveBackupIST") {
        hasTrigger = true;
        break;
      }
    }
  } catch (_) {}

  return successResponse({
    enabled: hasTrigger || props.getProperty("AUTO_DRIVE_BACKUP_ENABLED") === "true",
    schedule: "Daily 11:40 PM IST (Asia/Kolkata)",
    lastBackupAt: props.getProperty("LAST_DRIVE_BACKUP_AT") || "",
    lastBackupDate: props.getProperty("LAST_DRIVE_BACKUP_DATE") || "",
    lastBackupStatus: props.getProperty("LAST_DRIVE_BACKUP_STATUS") || "",
    lastBackupUrl: props.getProperty("LAST_DRIVE_BACKUP_URL") || "",
    lastSheetSnapshotUrl: props.getProperty("LAST_DRIVE_SHEET_URL") || "",
    folderUrl: props.getProperty("LAST_DRIVE_FOLDER_URL") || "",
    folderName: DRIVE_BACKUP_FOLDER_NAME
  }, "Drive backup status retrieved.");
}

// =============================================================================
// 12. VERIFIED CROSS-DEVICE PUBLIC REVIEWS (1 REVIEW PER DEVICE / CHROME / EMAIL)
// =============================================================================
function getOrCreateReviewsSheet_(ss) {
  var sheet = ss.getSheetByName("REVIEWS") || ss.insertSheet("REVIEWS");
  var headers = [
    "reviewId",
    "name",
    "contactKey",
    "condition",
    "quote",
    "rating",
    "createdAt",
    "deviceKey",
    "emailKey",
    "reviewType"
  ];
  ensureSheetHeaders(sheet, headers, "#1E3A5F", "#fde68a");
  return sheet;
}

function readReviewsFromSheet_(ss) {
  var sheet = ss.getSheetByName("REVIEWS");
  var reviews = [];
  if (sheet && sheet.getLastRow() > 1) {
    var colCount = Math.max(sheet.getLastColumn(), 7);
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, colCount).getValues();
    rows.forEach(function(r) {
      if (r[0] || r[1]) {
        var q = String(r[4] || "");
        var rType = colCount >= 10 && r[9]
          ? String(r[9])
          : (q && !/^Rated \d\/5/i.test(q) ? "written_review" : "star_only");
        reviews.push({
          id: String(r[0] || ""),
          name: String(r[1] || "Clinic Patient"),
          contactKey: String(r[2] || ""),
          condition: String(r[3] || "Physiotherapy Care"),
          quote: q,
          rating: String(r[5] || "5"),
          createdAt: String(r[6] || ""),
          deviceKey: colCount >= 8 ? String(r[7] || "") : "",
          emailKey: colCount >= 9 ? String(r[8] || "") : "",
          reviewType: rType
        });
      }
    });
  }
  return reviews.reverse();
}

function handleGetPublicReviews(ss) {
  var reviews = readReviewsFromSheet_(ss);
  return successResponse({ reviews: reviews }, "Reviews retrieved.");
}

function handleSubmitPublicReview(ss, data) {
  var name = String(data.name || "").trim();
  var contactKey = String(data.contactKey || "").trim().toLowerCase();
  var deviceKey = String(data.deviceKey || "").trim().toLowerCase();
  var emailKey = String(data.emailKey || "").trim().toLowerCase();
  var ratingNum = Math.min(5, Math.max(1, Number(data.rating) || 5));
  if (!name || (!contactKey && !deviceKey && !emailKey)) {
    return errorResponse("INVALID_REVIEW", "Name and device or email identifier are required.");
  }
  var sheet = getOrCreateReviewsSheet_(ss);
  if (sheet.getLastRow() > 1) {
    var colCount = Math.max(sheet.getLastColumn(), 7);
    var existing = sheet.getRange(2, 1, sheet.getLastRow() - 1, colCount).getValues();
    for (var i = 0; i < existing.length; i++) {
      var exContact = String(existing[i][2] || "").trim().toLowerCase();
      var exDevice = colCount >= 8 ? String(existing[i][7] || "").trim().toLowerCase() : "";
      var exEmail = colCount >= 9 ? String(existing[i][8] || "").trim().toLowerCase() : "";
      if (
        (contactKey && (exContact === contactKey || exDevice === contactKey || exEmail === contactKey)) ||
        (deviceKey && (exDevice === deviceKey || exContact === deviceKey)) ||
        (emailKey && (exEmail === emailKey || exContact === emailKey))
      ) {
        return errorResponse("DUPLICATE_REVIEW", "Only 1 review is allowed per device/browser or email.");
      }
    }
  }
  var reviewId = String(data.id || ("REV-" + new Date().getTime()));
  var condition = String(data.condition || "Physiotherapy Care").trim() || "Physiotherapy Care";
  var quote = String(data.quote || ("Rated " + ratingNum + "/5 for Physiotherapy & Rehab Care.")).trim();
  var createdAt = String(data.createdAt || new Date().toISOString());
  var reviewType = String(data.reviewType || (/^Rated \d\/5/i.test(quote) ? "star_only" : "written_review"));
  sheet.appendRow([
    reviewId,
    name,
    contactKey || deviceKey || emailKey,
    condition,
    quote,
    String(ratingNum),
    createdAt,
    deviceKey,
    emailKey,
    reviewType
  ]);
  return successResponse({
    review: {
      id: reviewId,
      name: name,
      contactKey: contactKey || deviceKey || emailKey,
      deviceKey: deviceKey,
      emailKey: emailKey,
      reviewType: reviewType,
      condition: condition,
      quote: quote,
      rating: String(ratingNum),
      createdAt: createdAt
    },
    reviews: readReviewsFromSheet_(ss)
  }, "Review recorded.");
}

function handleUpdatePublicReview(ss, data) {
  var name = String(data.name || "").trim();
  var contactKey = String(data.contactKey || "").trim().toLowerCase();
  var deviceKey = String(data.deviceKey || "").trim().toLowerCase();
  if (!name || (!contactKey && !deviceKey)) {
    return errorResponse("INVALID_REVIEW", "Name and identifier required.");
  }
  var sheet = getOrCreateReviewsSheet_(ss);
  if (sheet.getLastRow() > 1) {
    var colCount = Math.max(sheet.getLastColumn(), 7);
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, colCount).getValues();
    for (var i = 0; i < rows.length; i++) {
      var exContact = String(rows[i][2] || "").trim().toLowerCase();
      var exDevice = colCount >= 8 ? String(rows[i][7] || "").trim().toLowerCase() : "";
      if ((contactKey && exContact === contactKey) || (deviceKey && exDevice === deviceKey)) {
        sheet.getRange(i + 2, 2).setValue(name);
        return successResponse({ reviews: readReviewsFromSheet_(ss) }, "Review name updated.");
      }
    }
  }
  return errorResponse("NOT_FOUND", "Matching review not found.");
}
