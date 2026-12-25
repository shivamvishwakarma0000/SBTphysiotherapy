import React, { useState, useEffect, useMemo, useRef } from "react";
import jsPDF from "jspdf";
import { CLINIC_LOGO_B64, DOCTOR_SIGNATURE_B64 } from "./pdfAssets";
import {
  api,
  createVisit,
  addVisit,
  getWebhookUrl,
  setWebhookUrl,
  getReviewUrl,
  setReviewUrl,
  getReviewQueue,
  scheduleReviewRequest,
  markReviewSent,
  dismissReview,
  dismissAllReviews,
  markPatientReviewSent,
  dismissPatientReview,
  generateReviewWhatsAppMessage,
  getReviewWhatsAppUrl,
  normalizePaymentMode,
  restoreFromGoogleSheets,
  fastCloudSync,
  syncPublicReviewsFromCloud,
  syncToGoogleSheets,
  clearLocalPatientsCache,
  isDoctorSessionValid,
  saveDoctorSession,
  lockDoctorSession,
  getDoctorSessionDaysRemaining,
  doesVisitBelongToPatient,
  getCleanPatientIdSuffix,
  isGoogleSheetsPrimaryMode,
  setGoogleSheetsPrimaryMode,
  getDriveBackupConfig,
  fetchGoogleDriveBackupStatus,
  toggleNightlyDriveBackupIST,
  triggerGoogleDriveBackupNow,
  maybeRunScheduled1140PMBackup
} from "./apiService";

import { buildReceiptPDF, downloadReceiptPDF, cleanDateOnly, cleanTimeOnly, formatVisitDateTimeDisplay, cleanFeeAmount, getTodayISTString, getTodayISTIso, getNowISTTimeStr, isSameDayIST, parseDateToTimestampIST } from "./receiptUtils";
import ThemeToggle from "./ThemeToggle";
import { useTheme } from "./useTheme";
import { PatientAvatar } from "./PatientAvatar";
import PatientVisitCalendar from "./PatientVisitCalendar";
import ClinicLeafletMap, { CLINIC_SHARE_URL, CLINIC_EXACT_LOCATION } from "./ClinicLeafletMap";
import RefreshCircleIcon from "./RefreshCircleIcon";


// =============================================================================
// REUSABLE 1-TAP PAYMENT MODE SLIDER (CASH DEFAULT <-> UPI) FOR DOCTOR PORTAL
// =============================================================================
function PaymentModeSlider({ value = "Cash", onChange, compact = false, label = "💳 Payment Mode" }) {
  const activeMode = normalizePaymentMode(value);
  const isUpi = activeMode === "UPI";
  return (
    <div
      className={`pm-slider-wrap ${compact ? "is-compact" : ""}`}
      onClick={(e) => e.stopPropagation()}
    >
      {label ? <span className="pm-slider-label">{label}</span> : null}
      <div
        className={`pm-slider-track ${isUpi ? "is-upi" : "is-cash"}`}
        role="group"
        aria-label="Payment Mode Toggle"
      >
        <div className="pm-slider-thumb" aria-hidden="true" />
        <button
          type="button"
          className={`pm-slider-btn ${!isUpi ? "active" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            if (onChange) onChange("Cash");
          }}
        >
          Cash
        </button>
        <button
          type="button"
          className={`pm-slider-btn ${isUpi ? "active" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            if (onChange) onChange("UPI");
          }}
        >
          UPI
        </button>
      </div>
    </div>
  );
}

// =============================================================================
// SMART AI CLINICAL PHYSIOTHERAPY PROTOCOL PROGRESSION ENGINE
// =============================================================================
export const generateDailyPhysioProtocol = (diagnosisOrConcern, visitNumber = 1) => {
  const text = (diagnosisOrConcern || "").toLowerCase();
  const day = parseInt(visitNumber, 10) || 1;

  // 1. Back / Spine / Lumbar / Sciatica
  if (text.includes("back") || text.includes("lumbar") || text.includes("spine") || text.includes("sciatica") || text.includes("kamar") || text.includes("spondyl")) {
    if (day <= 1) {
      return {
        focus: "Spine Decompression & Acute Analgesia",
        diagnosis: "Lumbar Spondylosis with Acute Muscle Spasm (Day 1 Assessment)",
        treatment: "Day 1: Comprehensive physical exam + IFT electrotherapy (15 mins) + gentle manual spinal decompression + cold/thermal application + core isometric cues."
      };
    } else if (day <= 3) {
      return {
        focus: "Spine Decompression & Traction",
        diagnosis: "Lumbar Radiculopathy / Disc Alignment (Decompression Phase)",
        treatment: `Day ${day}: Grade I/II Maitland lumbar mobilization + mechanical spinal traction + pelvic tilting & gluteal activation + piriformis release.`
      };
    } else if (day <= 7) {
      return {
        focus: "Spinal Core Rehabilitation & Strengthening",
        diagnosis: "Resolving Lumbar Spondylosis (Strengthening Phase)",
        treatment: `Day ${day}: Grade III mobilization + dynamic core stabilization (bird-dog, bridges) + lumbar flexion/extension motor control + posture correction.`
      };
    } else {
      return {
        focus: "Functional Restoration & Maintenance",
        diagnosis: "Lumbar Rehabilitation (Maintenance & Relapse Prevention)",
        treatment: `Day ${day}: Advanced resistance band spinal endurance + heavy functional lifting mechanics re-education + tailored home regimen review.`
      };
    }
  }

  // 2. Neck / Cervical / Trapezitis / Headaches
  if (text.includes("neck") || text.includes("cervical") || text.includes("trapezi") || text.includes("gardan") || text.includes("headache")) {
    if (day <= 1) {
      return {
        focus: "Cervical Decompression & Pain Relief",
        diagnosis: "Cervical Spondylosis with Muscle Spasm",
        treatment: "Day 1: TENS/Ultrasonic therapy to upper trapezius + gentle manual cervical traction + active-assisted cervical ROM."
      };
    } else if (day <= 4) {
      return {
        focus: "Cervical Spine Mobilization & Release",
        diagnosis: "Cervical Radiculopathy Management",
        treatment: `Day ${day}: Myofascial trigger point release + deep neck flexor (chin tucks) isometric strengthening + scapular retraction drills.`
      };
    } else {
      return {
        focus: "Postural Restoration & Ergonomic Rehab",
        diagnosis: "Cervicogenic Postural Syndrome (Strengthening)",
        treatment: `Day ${day}: Thoracic spine extension mobilization + resistance band scapular stabilization + screen ergonomics review.`
      };
    }
  }

  // 3. Frozen Shoulder / Shoulder Pain
  if (text.includes("shoulder") || text.includes("kandha") || text.includes("capsulitis") || text.includes("rotator")) {
    if (day <= 2) {
      return {
        focus: "Shoulder Pain Modulation & Capsular Release",
        diagnosis: "Adhesive Capsulitis (Frozen Shoulder - Stage 1/2)",
        treatment: `Day ${day}: Ultrasonic therapy + hot fomentation + Codman pendulum swings + gentle passive glenohumeral mobilization.`
      };
    } else if (day <= 6) {
      return {
        focus: "Shoulder Mobilization & Range Restoration",
        diagnosis: "Adhesive Capsulitis (Mobilization Phase)",
        treatment: `Day ${day}: Grade III inferior/posterior glide mobilization + finger ladder / pulley elevation + isometric rotator cuff strengthening.`
      };
    } else {
      return {
        focus: "Rotator Cuff Dynamic Strengthening",
        diagnosis: "Restored Glenohumeral Mobility (Late Rehab)",
        treatment: `Day ${day}: Theraband internal/external rotation drills + overhead functional reaching + proprioceptive stability drills.`
      };
    }
  }

  // 4. Knee / Osteoarthritis / ACL / Ligament
  if (text.includes("knee") || text.includes("ghutna") || text.includes("osteoarthritis") || text.includes("patell") || text.includes("acl") || text.includes("meniscus")) {
    if (day <= 2) {
      return {
        focus: "Knee Joint Effusion & Pain Relief",
        diagnosis: "Knee Osteoarthritis (Grade II/III Pain Relief)",
        treatment: `Day ${day}: IFT with hot pack over knee joint + static quadriceps activation + passive patellar glides.`
      };
    } else if (day <= 6) {
      return {
        focus: "Quadriceps & Hamstring Strengthening",
        diagnosis: "Knee Osteoarthritis Rehabilitation",
        treatment: `Day ${day}: Straight leg raises (SLR) with 1kg weight cuff + short arc quads + closed chain mini-squats + calf stretching.`
      };
    } else {
      return {
        focus: "Weight-Bearing & Functional Gait Training",
        diagnosis: "Knee Rehab (Functional Gait Training)",
        treatment: `Day ${day}: Step-ups + resistance loop hip abductor activation + proprioceptive wobble board balance drills.`
      };
    }
  }

  // 5. Paralysis / Stroke / Neuro Rehab / Hemiplegia
  if (text.includes("paralysis") || text.includes("stroke") || text.includes("neuro") || text.includes("hemiplegia") || text.includes("lakwa") || text.includes("brain")) {
    return {
      focus: "Neuro Retraining & Gait",
      diagnosis: "Post-Stroke Motor Hemiparesis Rehabilitation",
      treatment: `Day ${day}: Neuromuscular electrical stimulation (NMES) + PNF diagonals + weight-shifting in parallel bars + active-assisted hemiplegic limb facilitation.`
    };
  }

  // 6. Cerebral Palsy (CP Child)
  if (text.includes("cp") || text.includes("cerebral") || text.includes("child") || text.includes("pediatric")) {
    return {
      focus: "Cerebral Palsy Pediatric Rehab",
      diagnosis: "Spastic Cerebral Palsy Motor Development",
      treatment: `Day ${day}: Sensory integration + dynamic trunk balance on Physioball + tone inhibition & prolonged hamstring/tendo-achilles stretching.`
    };
  }

  // 7. Cupping Therapy
  if (text.includes("cup") || text.includes("hijama")) {
    return {
      focus: "Cupping Therapy Session",
      diagnosis: "Myofascial Pain Syndrome & Muscle Adhesions",
      treatment: `Day ${day}: Dynamic gliding cupping + targeted dry cupping decompression (10-15 mins) + localized soothing massage.`
    };
  }

  // Default General Physio Protocol
  return {
    focus: "Follow-up Rehabilitation",
    diagnosis: diagnosisOrConcern ? `${diagnosisOrConcern} (Day ${day} Active Rehab)` : `Daily Physiotherapy Session (Day ${day})`,
    treatment: `Day ${day}: Targeted therapeutic modality (IFT/TENS) + manual joint mobilization + tailored functional therapeutic exercises.`
  };
};

// =============================================================================
// REUSABLE TOUCH-FRIENDLY TIME PICKER SELECTOR COMPONENT
// =============================================================================
export function TimePickerSelector({ value, onChange, label, sublabel }) {
  const handleNativeTimeChange = (e) => {
    const val = e.target.value; // e.g. "14:30"
    if (!val) return;
    const [h24, m] = val.split(":");
    let hNum = parseInt(h24, 10);
    const p = hNum >= 12 ? "PM" : "AM";
    hNum = hNum % 12 || 12;
    const hStr = String(hNum);
    const formatted = `${hStr}:${m} ${p}`;
    onChange(formatted);
  };

  const get24HrTime = () => {
    if (!value) return "";
    const match = String(value).match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!match) return "";
    let h = parseInt(match[1], 10);
    const m = match[2];
    const isPM = (match[3] || "AM").toUpperCase() === "PM";
    if (isPM && h < 12) h += 12;
    if (!isPM && h === 12) h = 0;
    return `${String(h).padStart(2, "0")}:${m}`;
  };

  return (
    <div className="time-picker-selector-wrap" style={{ marginTop: "6px", marginBottom: "6px" }}>
      {label && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px", flexWrap: "wrap", gap: "6px" }}>
          <label style={{ margin: 0, fontWeight: "700", color: "#0f172a", fontSize: "13px" }}>
            {label}
            {sublabel && <small style={{ color: "#0284c7", fontWeight: "600", marginLeft: "6px" }}>{sublabel}</small>}
          </label>
        </div>
      )}

      {/* Selected Time Display Pill & Native Quick Picker */}
      <div
        className="time-picker-pill-box"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "10px",
          background: "rgba(2, 132, 199, 0.06)",
          padding: "8px 12px",
          borderRadius: "10px",
          border: "1.5px solid #38bdf8",
          boxSizing: "border-box",
          width: "100%",
          maxWidth: "100%",
          overflow: "hidden"
        }}
      >
        <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap", flexShrink: 0 }}>
          <span style={{ fontSize: "18px", flexShrink: 0 }}>🕒</span>
          <span style={{ fontSize: "16px", fontWeight: "800", color: "#0f172a", letterSpacing: "0.5px", whiteSpace: "nowrap" }}>
            {value || "10:30 AM"}
          </span>
        </div>
        <label
          className="time-picker-native-btn"
          style={{
            margin: 0,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            width: "auto",
            maxWidth: "100%",
            overflow: "hidden",
            background: "linear-gradient(135deg, #0284c7, #0369a1)",
            color: "#ffffff",
            padding: "8px 14px",
            borderRadius: "8px",
            fontSize: "12.5px",
            fontWeight: "800",
            position: "relative",
            boxShadow: "0 2px 6px rgba(2, 132, 199, 0.3)",
            whiteSpace: "nowrap",
            flexShrink: 0
          }}
        >
          <span style={{ whiteSpace: "nowrap" }}>Choose Time ⌚</span>
          <input
            type="time"
            value={get24HrTime()}
            onChange={handleNativeTimeChange}
            style={{
              opacity: 0,
              width: "100%",
              height: "100%",
              position: "absolute",
              left: 0,
              top: 0,
              cursor: "pointer"
            }}
          />
        </label>
      </div>
    </div>
  );
}


export default function DoctorPortal({ onClose, themeProps }) {
  const fallbackTheme = useTheme();
  const theme = themeProps || fallbackTheme;
  const { themePreference, setTheme, isDark } = theme;
  const [token, setToken] = useState(() => (isDoctorSessionValid() ? localStorage.getItem("doctor_token") || "" : ""));
  const [doctorInfo, setDoctorInfo] = useState(null);
  const [activeTab, setActiveTab] = useState(() => {
    try {
      return sessionStorage.getItem("vindhy_doctor_active_tab") || "dashboard";
    } catch (e) {
      return "dashboard";
    }
  }); // "dashboard", "new-patient", "patients", "today", "enquiries", "settings"
  const [stats, setStats] = useState({
    totalPatients: 0,
    todayVisitsCount: 0,
    newPatientsCount: 0,
    totalVisitsCount: 0,
    totalEnquiriesCount: 0,
    newEnquiriesCount: 0,
    syncStatus: "Connected",
    pendingSyncCount: 0
  });

  // Auth State
  const [loginForm, setLoginForm] = useState({ email: "shivamupsc8@gmail.com", password: "" });
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("shivamupsc8@gmail.com");
  const [forgotStatus, setForgotStatus] = useState({ message: "", token: "", isError: false });
  const [resetTokenInput, setResetTokenInput] = useState("");
  const [newPasswordInput, setNewPasswordInput] = useState("");

  // Change Password State
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [passwordMsg, setPasswordMsg] = useState({ text: "", isError: false });

  // Patients & Enquiries State
  const [patients, setPatients] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [waitingSearchQuery, setWaitingSearchQuery] = useState("");
  const [processingQueuePatientId, setProcessingQueuePatientId] = useState("");
  const [patientFilter, setPatientFilter] = useState("all"); // "all", "today", "active", "waiting", "completed"
  const [patientSort, setPatientSort] = useState("newest"); // "newest", "name", "visits"
  const [todayVisits, setTodayVisits] = useState([]);
  const [allVisits, setAllVisits] = useState([]);
  const [isDoctorRefreshing, setIsDoctorRefreshing] = useState(false);
  const [doctorRefreshDone, setDoctorRefreshDone] = useState(false);
  const [todayViewMode, setTodayViewMode] = useState("queue");
  const [duplicateExistingPatient, setDuplicateExistingPatient] = useState(null);
  const [enquiries, setEnquiries] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(() => {
    try {
      const saved = sessionStorage.getItem("vindhy_doctor_selected_patient");
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });

  // Preserve Doctor Portal active tab and selected patient across refreshes
  useEffect(() => {
    try {
      if (activeTab) {
        sessionStorage.setItem("vindhy_doctor_active_tab", activeTab);
      }
    } catch (e) { }
  }, [activeTab]);

  useEffect(() => {
    try {
      if (selectedPatient) {
        sessionStorage.setItem("vindhy_doctor_selected_patient", JSON.stringify(selectedPatient));
      } else {
        sessionStorage.removeItem("vindhy_doctor_selected_patient");
      }
    } catch (e) { }
  }, [selectedPatient]);
  const [patientVisits, setPatientVisits] = useState([]);
  const [followupFilter, setFollowupFilter] = useState("all"); // "all", "pending", "doctor", "self-booked", "attended"
  const [followupSearchQuery, setFollowupSearchQuery] = useState("");

  // Modals & Consultation Flow
  const [showAddVisitModal, setShowAddVisitModal] = useState(false);
  const [allowTwiceInDay, setAllowTwiceInDay] = useState(false);
  const [confirmActionModal, setConfirmActionModal] = useState(null);
  const [confirmActionLoading, setConfirmActionLoading] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [shareFeedback, setShareFeedback] = useState("");
  const [editingReceiptVisit, setEditingReceiptVisit] = useState(null);
  const [editReceiptForm, setEditReceiptForm] = useState({
    visitNumber: 1,
    date: "",
    time: "",
    fee: "200",
    paymentMode: "Cash",
    reason: "",
    diagnosis: "",
    treatmentNotes: "",
    followUpDate: ""
  });
  const [editReceiptSaving, setEditReceiptSaving] = useState(false);
  const [editReceiptError, setEditReceiptError] = useState("");
  const [showDoctorMore, setShowDoctorMore] = useState(false);
  const [manualFollowUpDate, setManualFollowUpDate] = useState("");
  const [manualFollowUpTime, setManualFollowUpTime] = useState("10:30 AM");
  const [billingPlanType, setBillingPlanType] = useState("daily"); // "daily", "package", "prepaid"
  const [selectedPlanDays, setSelectedPlanDays] = useState(30);
  const [selectedPlanLabel, setSelectedPlanLabel] = useState("30 Days Treatment Plan");
  const [selectedPlanPrice, setSelectedPlanPrice] = useState(6000); // 30 * 200 = 6000 default
  const [customDaysInput, setCustomDaysInput] = useState("30");
  const [isCustomDaysActive, setIsCustomDaysActive] = useState(false);
  const [planJustConfirmed, setPlanJustConfirmed] = useState(false);
  const [showAllReceipts, setShowAllReceipts] = useState(false);

  // Doctor Appointment Timing Approval Modal & Rejection Reason Modal State
  const [timingModalData, setTimingModalData] = useState(null);
  const [rejectModalData, setRejectModalData] = useState(null);

  const openTimingApprovalModal = (item) => {
    const rawDate = item.appointmentDate || item.date || new Date();
    const rawTime = item.time || (selectedPatient ? selectedPatient.followUpTime : "") || "10:30 AM";
    const pName = item.name || item.patientName || (selectedPatient ? selectedPatient.name : "Patient");
    const pPhone = item.phone || (selectedPatient ? selectedPatient.phone : "");
    const pId = item.patientId || item.linkedPatientId || (selectedPatient ? selectedPatient.patientId : null);
    const aptId = item.id || item.enquiryId || item.appointmentId;

    setTimingModalData({
      aptId,
      patientId: pId,
      patientName: pName,
      phone: pPhone,
      date: cleanDateOnly(rawDate),
      time: cleanTimeOnly(rawTime) || "10:30 AM",
      reason: item.service || item.reason || item.painArea || "Physiotherapy Rehabilitation Session",
      approvedDone: false
    });
  };

  const handleConfirmTimingApproval = async () => {
    if (!timingModalData) return;
    const { aptId, patientId, patientName, date, time } = timingModalData;

    // 1. Mark Approved FIRST in state + Google Sheet (no auto-jumping WhatsApp before done!)
    setEnquiries(prev => prev.map(item =>
      (String(item.id) === String(aptId) || String(item.enquiryId) === String(aptId) || (item.appointmentId && String(item.appointmentId) === String(aptId)))
        ? { ...item, status: "Approved", time, rejectionReason: "" }
        : item
    ));

    if (selectedPatient && (selectedPatient.patientId === patientId || !patientId)) {
      setSelectedPatient(prev => prev ? { ...prev, followUpDate: date, followUpTime: time } : prev);
    }

    setTimingModalData(prev => prev ? { ...prev, approvedDone: true } : null);
    setLeadActionToast(`✅ Appointment Approved on ${date} at ${time} for ${patientName}! Click "Inform on WhatsApp" to notify patient.`);
    setTimeout(() => setLeadActionToast(""), 5000);

    try {
      await api.updateEnquiryStatus(aptId, "Approved", patientId, time);
      fetchEnquiries();
    } catch (err) {
      console.error("Error updating appointment approval timing:", err);
    }
  };

  const openRejectAppointmentModal = (item) => {
    const rawDate = item.appointmentDate || item.date || new Date();
    const pName = item.name || item.patientName || (selectedPatient ? selectedPatient.name : "Patient");
    const pPhone = item.phone || (selectedPatient ? selectedPatient.phone : "");
    const pId = item.patientId || item.linkedPatientId || (selectedPatient ? selectedPatient.patientId : null);
    const aptId = item.id || item.enquiryId || item.appointmentId;
    setRejectModalData({
      aptId,
      patientId: pId,
      patientName: pName,
      phone: pPhone,
      date: cleanDateOnly(rawDate),
      time: cleanTimeOnly(item.time) || "",
      reason: item.rejectionReason || "Doctor Not Available on Selected Date"
    });
  };

  const handleConfirmRejectAppointment = async () => {
    if (!rejectModalData) return;
    const { aptId, patientId, patientName, reason } = rejectModalData;
    const cleanReason = String(reason || "").trim() || "Doctor Not Available on Selected Date";

    // 1. Mark Rejected FIRST in state + Google Sheet
    setEnquiries(prev => prev.map(item =>
      (String(item.id) === String(aptId) || String(item.enquiryId) === String(aptId) || (item.appointmentId && String(item.appointmentId) === String(aptId)))
        ? { ...item, status: "Rejected", rejectionReason: cleanReason }
        : item
    ));

    setRejectModalData(prev => prev ? { ...prev, reason: cleanReason, rejectedDone: true } : null);
    setLeadActionToast(`❌ Appointment Rejected for ${patientName}. Click "Inform on WhatsApp" to share the reason.`);
    setTimeout(() => setLeadActionToast(""), 5000);

    try {
      await api.updateEnquiryStatus(aptId, "Rejected", patientId, null, cleanReason);
      fetchEnquiries();
    } catch (err) {
      console.error("Error rejecting appointment:", err);
    }
  };

  const getAppointmentWhatsAppUrl = (item, mode = "approved") => {
    const cleanPhone = String(item.phone || "").replace(/\D/g, "").slice(-10);
    if (!cleanPhone) return "";
    const pName = item.patientName || item.name || "Patient";
    const dt = cleanDateOnly(item.date || item.appointmentDate || "") || "your scheduled date";
    const tm = cleanTimeOnly(item.time) || item.time || "10:30 AM";
    if (mode === "rejected") {
      const why = item.rejectionReason || item.reason || "Doctor unavailable on requested date";
      const msg = `Namaste *${pName} ji* 🙏\n\nRegarding your physiotherapy appointment request for *${dt}*${tm ? ` (${tm})` : ""} at *Vindhy Physiotherapy & Rehab Center*:\n\n❌ *Status:* Unable to confirm this slot.\n📝 *Reason:* ${why}\n\nKindly book another available slot in your Patient Portal or call +91 9793093316.\n\n*Dr. Satyam Vishwakarma (PT)*`;
      return `https://api.whatsapp.com/send?phone=91${cleanPhone}&text=${encodeURIComponent(msg)}`;
    }
    const msg = `Namaste *${pName} ji* 🙏\n\nYour physiotherapy appointment at *Vindhy Physiotherapy & Rehab Center* is *APPROVED* ✅\n\n📅 *Date:* ${dt}\n⏰ *Time:* ${tm}\n🩺 *Doctor:* Dr. Satyam Vishwakarma (PT)\n\nPlease arrive 5 minutes before your scheduled slot.\n📞 +91 9793093316`;
    return `https://api.whatsapp.com/send?phone=91${cleanPhone}&text=${encodeURIComponent(msg)}`;
  };

  // Manual Date Range Treatment Plan States
  const getTodayInputStr = () => getTodayISTIso();
  const getFutureInputStr = (days = 30) => {
    const [y, m, d] = getTodayISTIso().split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().split("T")[0];
  };
  const [manualPlanStart, setManualPlanStart] = useState(getTodayInputStr());
  const [manualPlanEnd, setManualPlanEnd] = useState(getFutureInputStr(30));
  const [isEditingActivePlan, setIsEditingActivePlan] = useState(false);

  const calculatedPlanDays = useMemo(() => {
    if (!manualPlanStart || !manualPlanEnd) return 30;
    const s = new Date(manualPlanStart);
    const e = new Date(manualPlanEnd);
    const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    return isNaN(diff) || diff < 1 ? 1 : diff;
  }, [manualPlanStart, manualPlanEnd]);

  const formatInputDateToDisplay = (isoStr) => {
    if (!isoStr) return "";
    const [y, m, d] = isoStr.split("-");
    if (!y || !m || !d) return isoStr;
    return `${d}/${m}/${y}`;
  };

  const isDummyPatient = (p) => {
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

  useEffect(() => {
    setSelectedPlanPrice(calculatedPlanDays * 200);
  }, [calculatedPlanDays]);

  // Custom Webhook & Google Drive 11:40 PM IST Backup Settings State
  const [customWebhookInput, setCustomWebhookInput] = useState(() => getWebhookUrl());
  const [webhookSavedMsg, setWebhookSavedMsg] = useState("");
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [sheetsOnlyMode, setSheetsOnlyMode] = useState(() => isGoogleSheetsPrimaryMode());
  const [driveBackupConfig, setDriveBackupConfig] = useState(() => getDriveBackupConfig());
  const [driveBackupLoading, setDriveBackupLoading] = useState(false);
  const [driveBackupMsg, setDriveBackupMsg] = useState("");

  // Clinic Map Location State
  const DEFAULT_CLINIC_LOCATION = {
    address: CLINIC_EXACT_LOCATION.address,
    lat: CLINIC_EXACT_LOCATION.lat,
    lng: CLINIC_EXACT_LOCATION.lng,
    name: CLINIC_EXACT_LOCATION.name,
    mapUrl: CLINIC_SHARE_URL
  };

  const [clinicLocation, setClinicLocation] = useState(() => {
    try {
      const saved = localStorage.getItem("vindhy_clinic_location");
      return saved ? JSON.parse(saved) : DEFAULT_CLINIC_LOCATION;
    } catch {
      return DEFAULT_CLINIC_LOCATION;
    }
  });
  const [locationAddressInput, setLocationAddressInput] = useState(() => clinicLocation.address);
  const [locationLatInput, setLocationLatInput] = useState(() => clinicLocation.lat);
  const [locationLngInput, setLocationLngInput] = useState(() => clinicLocation.lng);
  const [locationSearchLoading, setLocationSearchLoading] = useState(false);
  const [locationSavedMsg, setLocationSavedMsg] = useState("");

  // Google Review & Feedback Link State (2-Hour Post-Consultation Automated System)
  const [reviewUrlInput, setReviewUrlInput] = useState(() => getReviewUrl());
  const [reviewSavedMsg, setReviewSavedMsg] = useState("");
  const [reviewQueue, setReviewQueue] = useState(() => getReviewQueue());
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [reviewFilterTab, setReviewFilterTab] = useState("pending"); // "pending" (Have to Send), "two_hour" (2h Complete & New), "sent" (Already Sent)
  const [reviewSearchQuery, setReviewSearchQuery] = useState("");


  // Patient Portal Security Account State (Doctor Controls)
  const [patientAccountData, setPatientAccountData] = useState(null);
  const [accountActionLoading, setAccountActionLoading] = useState(false);
  const [accountActionMsg, setAccountActionMsg] = useState({ text: "", isError: false });
  const [newPatientPassInput, setNewPatientPassInput] = useState("");
  const [copiedPatientPin, setCopiedPatientPin] = useState(false);

  // Link Enquiry to Existing Patient State
  const [linkingEnquiry, setLinkingEnquiry] = useState(null);
  const [linkSearchQuery, setLinkSearchQuery] = useState("");
  const [showSpamFilter, setShowSpamFilter] = useState(false);

  // Patient Profile & Visit Details Accordion State
  const [expandedVisitIds, setExpandedVisitIds] = useState({});
  const toggleVisitExpand = (vId) => {
    setExpandedVisitIds(prev => ({ ...prev, [vId]: !prev[vId] }));
  };

  // Patient Demographics Editing State
  const [showEditDemographicsModal, setShowEditDemographicsModal] = useState(false);
  const [editDemographicsForm, setEditDemographicsForm] = useState({
    name: "",
    age: "",
    gender: "Male",
    phone: "",
    altPhone: "",
    address: "",
    emergencyContact: "",
    registrationDate: ""
  });

  const handleOpenEditDemographics = (patient) => {
    if (!patient) return;
    const cleanReg = cleanDateOnly(patient.registrationDate).split("/").reverse().join("-");
    setEditDemographicsForm({
      name: patient.name || "",
      age: patient.age || "",
      gender: patient.gender || "Male",
      phone: patient.phone || "",
      altPhone: patient.altPhone || "",
      address: patient.address || "Vindhyachal, Mirzapur",
      emergencyContact: patient.emergencyContact || "",
      registrationDate: cleanReg.includes("2000") ? cleanReg.replace(/2000/g, "2026") : cleanReg
    });
    setShowEditDemographicsModal(true);
  };

  const handleSaveDemographics = async (e) => {
    e.preventDefault();
    if (!selectedPatient) return;
    try {
      let regDate = editDemographicsForm.registrationDate ? editDemographicsForm.registrationDate.replace(/2000/g, "2026") : new Date().toISOString().slice(0, 10);
      const updated = {
        ...selectedPatient,
        name: editDemographicsForm.name,
        age: editDemographicsForm.age,
        gender: editDemographicsForm.gender,
        phone: editDemographicsForm.phone,
        altPhone: editDemographicsForm.altPhone,
        address: editDemographicsForm.address,
        emergencyContact: editDemographicsForm.emergencyContact,
        registrationDate: regDate
      };
      await api.updatePatient(selectedPatient.patientId, updated);
      setSelectedPatient(updated);
      setShowEditDemographicsModal(false);
      setLeadActionToast("✅ Patient demographic & registration details updated!");
      setTimeout(() => setLeadActionToast(""), 3500);
      await fetchPatients();
    } catch (err) {
      alert("Error updating patient details: " + err.message);
    }
  };

  // Leads Management & Direct Conversion States
  const [enquirySubTab, setEnquirySubTab] = useState("active"); // "active", "converted", "hidden", "all"
  const [enquirySearchQuery, setEnquirySearchQuery] = useState("");
  const [convertingLead, setConvertingLead] = useState(null);
  const [convertingLeadForm, setConvertingLeadForm] = useState({
    name: "",
    age: "",
    gender: "Male",
    phone: "",
    address: "Vindhyachal, Mirzapur",
    reasonForVisit: "Spine & Back Pain",
    complaint: "",
    diagnosis: "Initial Physiotherapy Assessment",
    treatmentNotes: "Patient enrolled via website Direct Intake.",
    fee: "200",
    followUpDate: "As Advised"
  });
  const [convertLoading, setConvertLoading] = useState(false);
  const [leadActionToast, setLeadActionToast] = useState("");

  const handleSearchPlaceLocation = async (e) => {
    if (e) e.preventDefault();
    if (!locationAddressInput.trim()) return;
    setLocationSearchLoading(true);
    setLocationSavedMsg("");
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(locationAddressInput.trim())}`);
      const data = await res.json();
      if (data && data.length > 0) {
        const place = data[0];
        const newLat = parseFloat(place.lat);
        const newLng = parseFloat(place.lon);
        setLocationLatInput(newLat);
        setLocationLngInput(newLng);
        const updated = {
          address: locationAddressInput.trim(),
          lat: newLat,
          lng: newLng,
          name: place.display_name.split(",")[0] || "Vindhy Physiotherapy & Rehab Center"
        };
        setClinicLocation(updated);
        localStorage.setItem("vindhy_clinic_location", JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent("clinic-location-updated", { detail: updated }));
        setLocationSavedMsg("📍 Location found and pinned on map!");
        setTimeout(() => setLocationSavedMsg(""), 5000);
      } else {
        setLocationSavedMsg("⚠️ Place not found automatically. You can enter Latitude & Longitude directly.");
      }
    } catch (err) {
      setLocationSavedMsg("⚠️ Search service busy. You can save manual Latitude & Longitude.");
    } finally {
      setLocationSearchLoading(false);
    }
  };

  const handleSaveClinicLocation = (e) => {
    if (e) e.preventDefault();
    const updated = {
      address: locationAddressInput.trim() || DEFAULT_CLINIC_LOCATION.address,
      lat: parseFloat(locationLatInput) || DEFAULT_CLINIC_LOCATION.lat,
      lng: parseFloat(locationLngInput) || DEFAULT_CLINIC_LOCATION.lng,
      name: "Vindhy Physiotherapy & Rehab Center"
    };
    setClinicLocation(updated);
    localStorage.setItem("vindhy_clinic_location", JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("clinic-location-updated", { detail: updated }));
    setLocationSavedMsg("✅ Clinic location and map marker saved successfully!");
    setTimeout(() => setLocationSavedMsg(""), 5000);
  };

  const getNowTimeStr = () => getNowISTTimeStr();

  const isExistingPatientBooking = (e) => {
    if (!e) return false;
    const st = String(e.status || "").trim().toLowerCase();
    const isApptType =
      st === "pending approval" ||
      st === "pending" ||
      st === "requested" ||
      st === "approved" ||
      st === "confirmed" ||
      st === "booked" ||
      st === "rejected" ||
      st === "doctor not available" ||
      st === "cancelled" ||
      e.type === "Follow-up" ||
      String(e.id || "").startsWith("APT-");
    if (!isApptType) return false;
    if (e.patientId || e.linkedPatientId) return true;
    const cleanEPhone = String(e.phone || "").replace(/\D/g, "").slice(-10);
    return Boolean(cleanEPhone && patients.some(p => String(p.phone || "").replace(/\D/g, "").slice(-10) === cleanEPhone));
  };

  // Website Leads / Online Bookings tab is ONLY for first-time consultation bookings, never existing patient follow-ups
  const isWebsiteConsultationLead = (e) => Boolean(e && !isExistingPatientBooking(e));

  const isEnquiryEnrolled = (e) => {
    if (!e) return false;
    if (isExistingPatientBooking(e)) return false;
    const st = String(e.status || "").trim();
    if (st === "Converted" || st.startsWith("Linked:") || st === "Completed") return true;
    if (e.linkedPatientId) return true;
    const cleanEPhone = String(e.phone || "").replace(/\D/g, "").slice(-10);
    const cleanEName = String(e.name || "").trim().toLowerCase();
    if (cleanEPhone && patients.some(p => String(p.phone || "").replace(/\D/g, "").slice(-10) === cleanEPhone)) return true;
    if (cleanEName && cleanEName.length >= 3 && patients.some(p => String(p.name || "").trim().toLowerCase() === cleanEName)) return true;
    return false;
  };

  const isWaitingPatient = (p) => {
    if (!p) return false;
    const st = String(p.status || "").trim().toLowerCase();
    if (st.includes("wait")) return true;
    // Never auto-demote Active or Completed patients back into Waiting Queue
    if (st.includes("active") || st.includes("complete")) return false;
    const hasRecordedVisit = (Number(p.totalVisits) || 0) > 0 ||
      (allVisits || []).some(v => doesVisitBelongToPatient(v, p)) ||
      (todayVisits || []).some(v => doesVisitBelongToPatient(v, p));
    return !hasRecordedVisit;
  };

  const isEnrolledPatient = (p) => Boolean(p && !isWaitingPatient(p));

  const isPatientVisitedToday = (p) => {
    if (!p || isWaitingPatient(p)) return false;
    const todayClean = getTodayISTString();
    if (isSameDayIST(p.lastVisitDate, todayClean) || isSameDayIST(p.registrationDate, todayClean)) return true;
    return (todayVisits || []).some(v => doesVisitBelongToPatient(v, p)) ||
      (allVisits || []).some(v => isSameDayIST(v.date, todayClean) && doesVisitBelongToPatient(v, p));
  };

  const filteredPatients = useMemo(() => {
    let list = [...patients];

    // If searching, search across all enrolled & completed patients
    if (searchQuery && searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase().trim();
      return list.filter(p => {
        if (!p) return false;
        const name = (p.name || p.patientName || "").toLowerCase();
        const id = (p.patientId || "").toLowerCase();
        const phone = (p.phone || "").replace(/\D/g, "");
        const reason = (p.firstVisitReason || p.reason || p.complaint || "").toLowerCase();
        return name.includes(q) || id.includes(q) || phone.includes(q) || reason.includes(q);
      });
    }

    if (patientFilter === "all") {
      // Show all enrolled patients from Google Sheet (both active & completed, excluding waiting queue)
      list = list.filter(p => isEnrolledPatient(p));
    } else if (patientFilter === "today") {
      list = list.filter(p => isPatientVisitedToday(p));
    } else if (patientFilter === "active") {
      list = list.filter(p => isEnrolledPatient(p) && !(p.status || "").toLowerCase().includes("complete"));
    } else if (patientFilter === "waiting") {
      list = list.filter(p => isWaitingPatient(p));
    } else if (patientFilter === "completed") {
      list = list.filter(p => (p.status || "").toLowerCase().includes("complete"));
    }

    if (patientSort === "name") {
      list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    } else if (patientSort === "visits") {
      list.sort((a, b) => (b.totalVisits || 0) - (a.totalVisits || 0));
    } else {
      list.sort((a, b) => {
        const dtDiff = parseDateToTimestampIST(b.lastVisitDate || b.registrationDate) - parseDateToTimestampIST(a.lastVisitDate || a.registrationDate);
        if (dtDiff !== 0) return dtDiff;
        return (b.patientId || "").localeCompare(a.patientId || "");
      });
    }
    return list;
  }, [patients, todayVisits, allVisits, patientFilter, patientSort, searchQuery]);

  // Standalone Comprehensive Clinical Hindi / Hinglish / Raw English Translator
  const translateSymptomsToEnglish = (rawText) => {
    if (!rawText || !rawText.trim()) return "";
    let str = rawText.trim();

    // 1. Compound Hindi Devanagari expressions
    const devanagariMap = [
      { pattern: /कमर\s*(में)?\s*(बहुत\s*)?(तेज़\s*|ज्यादा\s*)?दर्द/gi, text: "severe lower back (lumbar) pain" },
      { pattern: /गर्दन\s*(में)?\s*(बहुत\s*)?(तेज़\s*|ज्यादा\s*)?दर्द/gi, text: "cervical neck pain and stiffness" },
      { pattern: /घुटने?\s*(में)?\s*(बहुत\s*)?(तेज़\s*|ज्यादा\s*)?दर्द/gi, text: "knee joint arthritis and pain" },
      { pattern: /कंधा\s*जाम|हाथ\s*नहीं\s*उठ\s*रहा/gi, text: "frozen shoulder (adhesive capsulitis) with restricted mobility" },
      { pattern: /पैर\s*(में)?\s*(झनझनाहट|झुनझुनी|सुन्न)/gi, text: "lower extremity paresthesia, tingling and numbness" },
      { pattern: /हाथ\s*(में)?\s*(झनझनाहट|झुनझुनी|सुन्न)/gi, text: "upper limb tingling, numbness and paresthesia" },
      { pattern: /सूजन\s*(है)?/gi, text: "localized joint swelling and edema" },
      { pattern: /चलने\s*में\s*(दिक्कत|परेशानी|तकलीफ)|चल\s*नहीं\s*पा\s*रहे/gi, text: "impaired ambulation and difficulty in walking" },
      { pattern: /उठने\s*बैठने\s*में\s*(दिक्कत|परेशानी)/gi, text: "difficulty in sit-to-stand movements and weight-bearing" },
      { pattern: /झुकने\s*(पर|में)\s*(दर्द|दिक्कत)/gi, text: "pain aggravated on forward flexion/bending" },
      { pattern: /नस\s*(दब\s*गई|खिंच\s*रही|ब्लॉक)/gi, text: "lumbar nerve root compression / sciatica radiculopathy" },
      { pattern: /लकवा|फालिज|पैरालिसिस/gi, text: "motor hemiplegia / neurological muscle weakness" },
      { pattern: /चक्कर\s*(आता\s*है|आना|आ\s*रहा)/gi, text: "cervical vertigo and dizziness" },
      { pattern: /सुबह\s*(जकड़न|अकड़न)/gi, text: "morning joint stiffness" },
      { pattern: /एड़ी\s*(में)?\s*दर्द|पैर\s*के\s*तलवे\s*में\s*दर्द/gi, text: "plantar fasciitis / calcaneal heel pain" },
      { pattern: /चोट\s*लग\s*गई|गिर\s*गए\s*थे|मोच\s*आ\s*गई/gi, text: "post-traumatic musculoskeletal sprain / contusion" },
      { pattern: /बहुत\s*दिन\s*से|पुराना\s*दर्द/gi, text: "chronic persistent pain" },
      { pattern: /दर्द/gi, text: "pain" },
      { pattern: /कमर|पीठ/gi, text: "lumbar spine" },
      { pattern: /गर्दन/gi, text: "cervical neck" },
      { pattern: /घुटना|घुटने/gi, text: "knee joint" },
      { pattern: /कंधा|कंधे/gi, text: "shoulder" },
      { pattern: /पैर|पैरों|टांग/gi, text: "lower limb" },
      { pattern: /हाथ|हाथों|कलाई/gi, text: "upper limb / hand" },
      { pattern: /रीढ़/gi, text: "spine" },
      { pattern: /नस/gi, text: "nerve" },
      { pattern: /सूजन/gi, text: "swelling" }
    ];

    devanagariMap.forEach(({ pattern, text }) => {
      str = str.replace(pattern, text);
    });

    // 2. Compound Hinglish & phonetic expressions
    const hinglishMap = [
      { pattern: /kamar\s*(me)?\s*(bahut\s*|bohot\s*)?(tez\s*|jyada\s*)?dard/gi, text: "severe lower back (lumbar) pain" },
      { pattern: /gardan\s*(me)?\s*(bahut\s*|bohot\s*)?(tez\s*|jyada\s*)?dard/gi, text: "cervical neck pain and stiffness" },
      { pattern: /ghutne?\s*(me)?\s*(bahut\s*|bohot\s*)?(tez\s*|jyada\s*)?dard/gi, text: "knee joint pain and stiffness" },
      { pattern: /kandha\s*jam|hath\s*nahi\s*uth\s*raha/gi, text: "frozen shoulder (adhesive capsulitis) with restricted mobility" },
      { pattern: /jhanjhanahat|jhunjhuni|sunn\s*pad\s*jana|sunn/gi, text: "neuropathic tingling, numbness and paresthesia" },
      { pattern: /sujan|sweling|swelling/gi, text: "localized joint swelling and edema" },
      { pattern: /chalne\s*me\s*(dikkat|problem|pareshani)|chal\s*nahi\s*pa\s*rahe/gi, text: "impaired ambulation and difficulty in walking" },
      { pattern: /uthne\s*baithne\s*me\s*(dikkat|problem)/gi, text: "difficulty in sit-to-stand transitions" },
      { pattern: /jhukne\s*me\s*(dikkat|dard|problem)/gi, text: "pain aggravated on forward flexion/bending" },
      { pattern: /nas\s*(dab\s*gayi|khinch\s*rahi|dab\s*gaya|block)/gi, text: "lumbar nerve root compression / sciatica radiculopathy" },
      { pattern: /lakwa|paralysis|falij/gi, text: "neurological motor hemiplegia / paralysis" },
      { pattern: /chakkar\s*(aana|aata\s*hai|aa\s*raha)/gi, text: "cervical vertigo and dizziness" },
      { pattern: /subah\s*(jakdan|stiffness|akdan)/gi, text: "morning joint stiffness" },
      { pattern: /edhi\s*(me)?\s*dard|heel\s*pain|talwe\s*me\s*dard/gi, text: "plantar fasciitis / calcaneal heel pain" },
      { pattern: /chot\s*lag\s*gayi|gir\s*gaye\s*the|moch/gi, text: "post-traumatic musculoskeletal sprain" },
      { pattern: /bahut\s*tez\s*dard|bohot\s*dard/gi, text: "acute severe pain" },
      { pattern: /\bkamar\b/gi, text: "lumbar back" },
      { pattern: /\bgardan\b/gi, text: "cervical neck" },
      { pattern: /\bghutna\b|\bghutne\b/gi, text: "knee" },
      { pattern: /\bkandha\b|\bkandhe\b/gi, text: "shoulder" },
      { pattern: /\bpair\b|\bpaav\b/gi, text: "lower limb" },
      { pattern: /\bhath\b|\bhaath\b/gi, text: "upper limb" },
      { pattern: /\bdard\b/gi, text: "pain" },
      { pattern: /\bdikkat\b|\bpareshani\b/gi, text: "discomfort" },
      { pattern: /\bdin\s*se\b/gi, text: "days duration" },
      { pattern: /\bmahine\s*se\b/gi, text: "months duration" }
    ];

    hinglishMap.forEach(({ pattern, text }) => {
      str = str.replace(pattern, text);
    });

    // 3. Common English spelling and phonetic fixes
    const spellingMap = [
      { pattern: /\bbak\s*pain\b/gi, text: "back pain" },
      { pattern: /\bnek\s*pain\b/gi, text: "neck pain" },
      { pattern: /\bsweling\b/gi, text: "swelling" },
      { pattern: /\bstifness\b/gi, text: "stiffness" },
      { pattern: /\btinling\b/gi, text: "tingling" },
      { pattern: /\bscatica\b/gi, text: "sciatica" },
      { pattern: /\bsholder\b/gi, text: "shoulder" },
      { pattern: /\bcant\s*walk\b/gi, text: "unable to walk properly" }
    ];

    spellingMap.forEach(({ pattern, text }) => {
      str = str.replace(pattern, text);
    });

    // Clean whitespace and capitalize
    str = str.replace(/\s+/g, " ").trim();
    if (str.length > 0) {
      str = str.charAt(0).toUpperCase() + str.slice(1);
      if (!str.endsWith(".")) str += ".";
    }
    return str;
  };

  const [translatingIntake, setTranslatingIntake] = useState(false);
  const [translatingConsult, setTranslatingConsult] = useState(false);

  // Enrollment Form State (Step 1: Patient Intake)
  const [newPatientForm, setNewPatientForm] = useState({
    name: "",
    age: "",
    gender: "Male",
    phone: "",
    altPhone: "",
    address: "Vindhyachal, Mirzapur",
    dob: "",
    emergencyContact: "",
    isFirstTime: "Yes",
    reasonForVisit: "Spine & Back Pain",
    reasonForVisitSelect: "Spine & Back Pain",
    duration: "1 to 2 Weeks",
    complaint: "",
    referredBy: "Self / Walk-in",
    visitTime: getNowTimeStr(),
    fee: "200",
    paymentMode: "Cash"
  });
  const [enrollLoading, setEnrollLoading] = useState(false);
  const [enrollError, setEnrollError] = useState("");

  // Doctor Consultation & Treatment Form State (Step 2: Diagnosis & Fee Entry)
  const [activeConsultPatient, setActiveConsultPatient] = useState(null);
  const [sendReceiptPickerPatient, setSendReceiptPickerPatient] = useState(null);
  const [consultForm, setConsultForm] = useState({
    visitDate: getTodayISTIso(),
    visitTime: getNowTimeStr(),
    visitTimeSelect: "Custom",
    reason: "Spine & Back Pain",
    complaint: "",
    duration: "",
    diagnosis: "Lumbar Spondylosis (L4-L5 Disc Bulge) with Muscle Spasm",
    treatmentNotes: "IFT + Ultrasonic therapy applied for 15 mins. Core isometric exercises taught.",
    fee: "200",
    paymentMode: "Cash",
    followUpDate: "",
    followUpTime: ""
  });
  const [consultLoading, setConsultLoading] = useState(false);

  // Add Subsequent Visit State
  const [newVisitForm, setNewVisitForm] = useState({
    date: getTodayISTIso(),
    time: getNowTimeStr(),
    timeSelect: "Custom",
    reason: "Physiotherapy Follow-up Treatment",
    complaint: "",
    diagnosis: "",
    treatmentNotes: "Electrotherapy + manual decompression + targeted postural re-education.",
    fee: "200",
    paymentMode: "Cash",
    followUpDate: "",
    followUpTime: "",
    status: "Completed"
  });

  const [syncLoading, setSyncLoading] = useState(false);
  const [showDoctorNotifModal, setShowDoctorNotifModal] = useState(false);
  const receiptPrintRef = useRef(null);

  // Live Doctor Notification Alerts: Pending Existing-Patient Appointments + New Website Consultation Leads
  const doctorNotifications = useMemo(() => {
    const items = [];
    const seenIds = new Set();

    (enquiries || []).forEach((e) => {
      if (!e) return;
      const eid = String(e.id || e.enquiryId || "").trim();
      const rawStatus = String(e.status || "").trim();
      const normStatus = rawStatus.toLowerCase();
      if (!eid || seenIds.has(eid)) return;
      if (
        normStatus === "hidden" ||
        normStatus === "hidden / spam" ||
        normStatus === "completed" ||
        normStatus === "converted" ||
        normStatus.startsWith("linked:") ||
        normStatus === "approved" ||
        normStatus === "confirmed" ||
        normStatus === "booked" ||
        normStatus === "rejected" ||
        normStatus === "doctor not available" ||
        normStatus === "cancelled"
      ) {
        return;
      }

      const cleanPhone = String(e.phone || "").replace(/\D/g, "").slice(-10);
      const matchedPt = (patients || []).find(
        (p) =>
          (e.patientId && p.patientId === e.patientId) ||
          (e.linkedPatientId && p.patientId === e.linkedPatientId) ||
          (cleanPhone.length === 10 && p.phone && String(p.phone).replace(/\D/g, "").slice(-10) === cleanPhone)
      );

      const isApptReq =
        isExistingPatientBooking(e) ||
        normStatus === "pending approval" ||
        normStatus === "pending" ||
        normStatus === "requested";

      if (isApptReq) {
        seenIds.add(eid);
        const pName = (e.name || e.patientName || matchedPt?.name || "Patient").trim();
        items.push({
          id: eid,
          kind: "appointment",
          title: `Appointment Request • ${pName}`,
          subtitle: `📅 ${cleanDateOnly(e.appointmentDate || e.date)} • ⏰ ${cleanTimeOnly(e.time) || e.time || "10:00 AM"} • ${e.painArea || e.service || "Follow-up"}`,
          badge: matchedPt ? matchedPt.patientId : "Patient Portal",
          patientId: matchedPt?.patientId || e.linkedPatientId || e.patientId || "",
          enquiry: e
        });
      } else if (!isEnquiryEnrolled(e)) {
        seenIds.add(eid);
        const lName = (e.name || e.patientName || e.fullName || "Website Visitor").trim();
        items.push({
          id: eid,
          kind: "lead",
          title: `New Online Booking • ${lName}`,
          subtitle: `🩺 ${e.painArea || "Physiotherapy"} • 📅 ${cleanDateOnly(e.appointmentDate || e.date) || "Flexible"}${cleanPhone ? ` • 📞 ${cleanPhone}` : ""}`,
          badge: "Website Lead",
          patientId: "",
          enquiry: e
        });
      }
    });

    return items;
  }, [enquiries, patients]);

  // Pending Appointment Requests lookup by patientId & normalized phone (powers blinking 🔔 alert on Patient cards)
  const pendingApptsByPatient = useMemo(() => {
    const byId = new Map();
    const byPhone = new Map();
    (enquiries || []).forEach((e) => {
      if (!e) return;
      const st = String(e.status || "").trim().toLowerCase();
      const isPending = st === "pending approval" || st === "pending" || st === "requested";
      if (!isPending) return;
      const pid = String(e.linkedPatientId || e.patientId || "").trim().toUpperCase();
      const ph = String(e.phone || "").replace(/\D/g, "").slice(-10);
      if (pid) byId.set(pid, (byId.get(pid) || 0) + 1);
      if (ph.length === 10) byPhone.set(ph, (byPhone.get(ph) || 0) + 1);
    });
    return { byId, byPhone };
  }, [enquiries]);

  const getPatientPendingApptCount = (p) => {
    if (!p) return 0;
    const pid = String(p.patientId || "").trim().toUpperCase();
    const ph = String(p.phone || "").replace(/\D/g, "").slice(-10);
    const byIdCount = pid ? (pendingApptsByPatient.byId.get(pid) || 0) : 0;
    const byPhCount = ph.length === 10 ? (pendingApptsByPatient.byPhone.get(ph) || 0) : 0;
    return Math.max(byIdCount, byPhCount);
  };

  // ================= REAL-TIME CLOUD AUTO-SYNC (100% Live Google Sheets Single Source of Truth) =================
  useEffect(() => {
    if (!token) return;

    let syncInterval;
    let lastSheetSyncAt = 0;
    const performLiveSync = async (force = false) => {
      if (document.hidden && !force) return; // Save bandwidth if tab is in background
      try {
        const now = Date.now();
        if (getWebhookUrl() && (force || now - lastSheetSyncAt > 2500)) {
          lastSheetSyncAt = now;
          await restoreFromGoogleSheets().catch(() => { });
        }
        await Promise.all([fetchStats(), fetchPatients(), fetchTodayVisits(), fetchAllVisits(), fetchEnquiries()]);
        fetchReviewQueue();
      } catch (e) {
        // silent background sync
      }
    };

    const handleSheetSyncedEvent = () => {
      fetchStats();
      fetchPatients();
      fetchTodayVisits();
      fetchAllVisits();
      fetchEnquiries();
    };

    // 1. Instant sync when browser tab is opened / focused / resumed on phone or laptop
    const handleWindowFocus = () => {
      if (!document.hidden) performLiveSync(true);
    };
    window.addEventListener("focus", handleWindowFocus);
    window.addEventListener("pageshow", handleWindowFocus);
    window.addEventListener("online", handleWindowFocus);
    window.addEventListener("vindhy-sheet-synced", handleSheetSyncedEvent);
    document.addEventListener("visibilitychange", handleWindowFocus);

    // 2. Fast real-time Sheet sync loop every 12s + Nightly 11:40 PM IST Drive Auto-Backup guard
    syncInterval = setInterval(() => performLiveSync(false), 12000);
    const driveBackupTimer = setInterval(() => {
      maybeRunScheduled1140PMBackup().then(r => {
        if (r && r.ran) setDriveBackupConfig(getDriveBackupConfig());
      }).catch(() => { });
    }, 60000);
    maybeRunScheduled1140PMBackup().catch(() => { });

    return () => {
      clearInterval(syncInterval);
      clearInterval(driveBackupTimer);
      window.removeEventListener("focus", handleWindowFocus);
      window.removeEventListener("pageshow", handleWindowFocus);
      window.removeEventListener("online", handleWindowFocus);
      window.removeEventListener("vindhy-sheet-synced", handleSheetSyncedEvent);
      document.removeEventListener("visibilitychange", handleWindowFocus);
    };
  }, [token]);

  useEffect(() => {
    if (token && activeTab === "settings") {
      fetchGoogleDriveBackupStatus().then(res => {
        if (res && res.config) setDriveBackupConfig(res.config);
      }).catch(() => { });
    }
  }, [token, activeTab]);

  useEffect(() => {
    if (token) {
      if (!isDoctorSessionValid()) {
        lockDoctorSession();
        setToken("");
        setAuthError("🔒 30-day security session expired or locked. Please sign in again.");
        return;
      }
      api.verifyMe(token)
        .then((data) => {
          if (data.ok) {
            setDoctorInfo(data.doctor);
            // 1. Instant zero-latency paint from local cache first so UI opens right away
            fetchStats();
            fetchPatients();
            fetchTodayVisits();
            fetchAllVisits();
            fetchEnquiries();
            fetchReviewQueue();

            // 2. Non-blocking cloud sync & Sheet reconcile in parallel
            Promise.all([
              fastCloudSync().catch(() => { }),
              getWebhookUrl() ? restoreFromGoogleSheets().catch(() => { }) : Promise.resolve()
            ]).then(() => {
              fetchStats();
              fetchPatients();
              fetchTodayVisits();
              fetchAllVisits();
              fetchEnquiries();
              fetchReviewQueue();
            }).catch(() => { });
          }
        })
        .catch(() => {
          // Keep unlocked for 30 days on mobile unless explicitly expired/locked
          if (!isDoctorSessionValid()) {
            lockDoctorSession();
            setToken("");
          }
        });
    }
  }, [token]);

  // Periodic live countdown timer for 2-Hour Review Queue (updates every 15 seconds)
  useEffect(() => {
    const reviewTimer = setInterval(() => {
      setCurrentTime(Date.now());
      setReviewQueue(getReviewQueue());
    }, 15000);
    return () => clearInterval(reviewTimer);
  }, []);

  const fetchReviewQueue = () => {
    setReviewQueue(getReviewQueue());
  };

  const handleSaveReviewUrl = (e) => {
    e.preventDefault();
    const clean = (reviewUrlInput || "").trim();
    setReviewUrl(clean);
    setReviewSavedMsg("✅ Google Review / Feedback link saved successfully!");
    setTimeout(() => setReviewSavedMsg(""), 4000);
  };

  const handleSendReviewWhatsApp = (item) => {
    if (!item) return;
    const cleanPhone = String(item.phone || "").replace(/\D/g, "").slice(-10);
    if (cleanPhone.length < 10) {
      setShareFeedback("⚠️ Patient does not have a valid 10-digit WhatsApp number.");
      setTimeout(() => setShareFeedback(""), 4000);
      return false;
    }
    const targetName = item.patientName || item.name || "Patient";
    markPatientReviewSent(item);
    fetchReviewQueue();
    setShareFeedback(`📲 WhatsApp Review message launched for ${targetName}! Moved to Already Sent.`);
    setTimeout(() => setShareFeedback(""), 4500);
    return true;
  };

  const handleDismissReview = (itemOrId) => {
    if (typeof itemOrId === "object" && itemOrId !== null) {
      dismissPatientReview(itemOrId);
    } else {
      dismissReview(itemOrId);
    }
    fetchReviewQueue();
    setShareFeedback("Patient removed from pending review list.");
    setTimeout(() => setShareFeedback(""), 3000);
  };

  const handleDismissAllReviews = () => {
    dismissAllReviews();
    fetchReviewQueue();
    setShareFeedback("All pending review reminders cleared.");
    setTimeout(() => setShareFeedback(""), 3000);
  };

  const [disableReviewAlerts, setDisableReviewAlerts] = useState(() => {
    try {
      return localStorage.getItem("vindhy_disable_review_alerts") === "true";
    } catch {
      return false;
    }
  });

  const toggleDisableReviewAlerts = (val) => {
    setDisableReviewAlerts(val);
    try {
      localStorage.setItem("vindhy_disable_review_alerts", String(val));
    } catch { }
    if (val) {
      dismissAllReviews();
      fetchReviewQueue();
    }
  };

  const handleMarkReviewSent = (itemOrId) => {
    if (typeof itemOrId === "object" && itemOrId !== null) {
      markPatientReviewSent(itemOrId);
    } else {
      markReviewSent(itemOrId);
    }
    fetchReviewQueue();
    setShareFeedback("✅ Marked as Already Sent.");
    setTimeout(() => setShareFeedback(""), 3000);
  };

  // Unified Review Roster combining ALL enrolled/new patients + 2-hour post-consult queue
  const { haveToSendList, twoHourAndNewList, alreadySentList } = useMemo(() => {
    const queueByPid = new Map();
    const queueByPhone = new Map();
    (reviewQueue || []).forEach(q => {
      if (q?.patientId) queueByPid.set(String(q.patientId).trim().toUpperCase(), q);
      const qPh = String(q?.phone || "").replace(/\D/g, "").slice(-10);
      if (qPh.length === 10) queueByPhone.set(qPh, q);
    });

    const latestVisitByPid = new Map();
    (allVisits || []).forEach(v => {
      const pid = String(v?.patientId || "").trim().toUpperCase();
      if (!pid) return;
      const existing = latestVisitByPid.get(pid);
      if (!existing) {
        latestVisitByPid.set(pid, v);
      } else {
        const curNum = parseInt(String(v.visitNumber || 0).replace(/\D/g, ""), 10) || 0;
        const prevNum = parseInt(String(existing.visitNumber || 0).replace(/\D/g, ""), 10) || 0;
        if (curNum > prevNum) latestVisitByPid.set(pid, v);
      }
    });

    const todayClean = cleanDateOnly(new Date());
    const todayIso = new Date().toISOString().slice(0, 10);

    const pendingOut = [];
    const twoHourOut = [];
    const sentOut = [];
    const seenPid = new Set();

    const buildEntry = (p, qItem) => {
      const pid = String(p?.patientId || qItem?.patientId || "").trim();
      const ph = String(p?.phone || qItem?.phone || "").trim();
      const name = String(p?.name || qItem?.patientName || "Patient").trim();
      const lv = pid ? latestVisitByPid.get(pid.toUpperCase()) : null;

      // Determine if Newly Registered (today/last 24h or waiting) OR 2-Hour Window Completed
      const regClean = p?.registrationDate ? cleanDateOnly(p.registrationDate) : "";
      const isNewReg = Boolean(
        p && (
          p.status === "Waiting for Doctor" ||
          regClean === todayClean ||
          String(p.registrationDate || "").slice(0, 10) === todayIso
        )
      );

      let twoHourElapsed = false;
      if (qItem && qItem.scheduledSendAt && currentTime >= qItem.scheduledSendAt) {
        twoHourElapsed = true;
      } else if (lv && lv.date) {
        const lvDateIso = String(lv.date).slice(0, 10);
        if (lvDateIso === todayIso && lv.createdAt) {
          const elapsed = currentTime - new Date(lv.createdAt).getTime();
          if (!isNaN(elapsed) && elapsed >= 2 * 60 * 60 * 1000) twoHourElapsed = true;
        }
      }

      const minsLeft = (qItem && qItem.scheduledSendAt && currentTime < qItem.scheduledSendAt)
        ? Math.max(1, Math.ceil((qItem.scheduledSendAt - currentTime) / 60000))
        : 0;

      return {
        queueId: qItem?.queueId || `PAT-${pid || ph}`,
        patientId: pid,
        patientName: name,
        name,
        phone: ph,
        diagnosis: qItem?.diagnosis || lv?.diagnosis || p?.lastDiagnosis || p?.firstVisitReason || "Physiotherapy Rehab",
        status: qItem?.status || "pending",
        sentTimeStr: qItem?.sentTimeStr || "",
        sentDateStr: qItem?.sentDateStr || "",
        completedTimeStr: qItem?.completedTimeStr || lv?.time || p?.intakeTime || "",
        scheduledTimeStr: qItem?.scheduledTimeStr || "",
        isNewReg,
        twoHourElapsed,
        minsLeft
      };
    };

    (patients || []).forEach(p => {
      if (!p || isDummyPatient(p)) return;
      const pidKey = String(p.patientId || "").trim().toUpperCase();
      const ph10 = String(p.phone || "").replace(/\D/g, "").slice(-10);
      if (pidKey) seenPid.add(pidKey);

      const qItem = (pidKey && queueByPid.get(pidKey)) || (ph10.length === 10 && queueByPhone.get(ph10)) || null;
      const entry = buildEntry(p, qItem);

      if (entry.status === "dismissed") return;

      if (entry.status === "sent") {
        sentOut.push(entry);
      } else {
        // Keep ALL non-sent/non-dismissed enrolled/active patients listed in "Have to Send"
        pendingOut.push(entry);
        if (entry.twoHourElapsed || entry.isNewReg || qItem) {
          twoHourOut.push(entry);
        }
      }
    });

    // Also include any reviewQueue items not yet present in patients array
    (reviewQueue || []).forEach(q => {
      if (!q) return;
      const pidKey = String(q.patientId || "").trim().toUpperCase();
      if (pidKey && seenPid.has(pidKey)) return;
      const entry = buildEntry(null, q);
      if (entry.status === "sent") {
        sentOut.push(entry);
      } else if (entry.status !== "dismissed") {
        pendingOut.push(entry);
        twoHourOut.push(entry);
      }
    });

    return {
      haveToSendList: pendingOut,
      twoHourAndNewList: twoHourOut,
      alreadySentList: sentOut
    };
  }, [patients, allVisits, reviewQueue, currentTime]);

  const pendingReviews = haveToSendList;
  const sentReviews = alreadySentList;
  const readyReviews = useMemo(() => {
    return twoHourAndNewList.filter(item => item.twoHourElapsed || item.isNewReg);
  }, [twoHourAndNewList]);

  const displayedReviews = useMemo(() => {
    const baseList =
      reviewFilterTab === "sent"
        ? alreadySentList
        : reviewFilterTab === "two_hour"
          ? twoHourAndNewList
          : haveToSendList;

    const q = String(reviewSearchQuery || "").trim().toLowerCase();
    if (!q) return baseList;
    return baseList.filter(item =>
      String(item.patientName || "").toLowerCase().includes(q) ||
      String(item.patientId || "").toLowerCase().includes(q) ||
      String(item.phone || "").toLowerCase().includes(q)
    );
  }, [reviewFilterTab, haveToSendList, twoHourAndNewList, alreadySentList, reviewSearchQuery]);

  // Live Today's Expected Follow-Up & Self-Booked Patient Roster
  const todayKey = useMemo(() => getTodayISTString(), []);

  const todayExpectedList = useMemo(() => {
    const map = new Map();

    const isValidDateKey = (raw) => {
      if (!raw) return false;
      const s = String(raw).trim();
      if (s.toLowerCase().includes("advise") || s.toLowerCase().includes("sos")) return false;
      return /\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(s) || /\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(s);
    };

    const normalizeDateStr = (raw) => {
      if (!isValidDateKey(raw)) return "";
      return cleanDateOnly(raw);
    };

    // 1. Check patients with followUpDate === todayKey OR active daily course covering today
    (patients || []).forEach((p) => {
      if (!p) return;
      // Skip completed patients - they have finished treatment and must never show in Today's Due / Follow-ups!
      const statusStr = String(p.status || "").toLowerCase();
      if (statusStr === "completed" || statusStr.includes("complete") || statusStr.includes("recovered")) return;

      const pFollowUp = normalizeDateStr(p.followUpDate || p.follow_up_date);
      const isDueFollowUp = pFollowUp === todayKey;

      let isDailyDue = false;
      if (p.isDailyCourse) {
        const startKey = normalizeDateStr(p.dailyCourseStartDate || p.enrollmentDate);
        const endKey = normalizeDateStr(p.dailyCourseEndDate);
        if (pFollowUp === todayKey || !endKey) {
          isDailyDue = true;
        } else {
          const pTodayObj = new Date();
          pTodayObj.setHours(0, 0, 0, 0);
          const partsS = (startKey || "").split("/");
          const partsE = (endKey || "").split("/");
          if (partsS.length === 3 && partsE.length === 3) {
            const startObj = new Date(partsS[2], partsS[1] - 1, partsS[0]);
            const endObj = new Date(partsE[2], partsE[1] - 1, partsE[0]);
            if (pTodayObj >= startObj && pTodayObj <= endObj) {
              isDailyDue = true;
            }
          }
        }
      }

      if (isDueFollowUp || isDailyDue) {
        const key = p.patientId || String(p.phone || "").replace(/\D/g, "").slice(-10);
        map.set(key, {
          patientId: p.patientId,
          patientName: p.name,
          phone: p.phone,
          age: p.age,
          gender: p.gender,
          diagnosis: p.diagnosis || p.firstVisitReason || "Physical Therapy Rehabilitation",
          time: p.followUpTime || "10:30 AM",
          isFollowUp: true,
          isDailyCourse: isDailyDue,
          isSelfBooked: false,
          appointmentId: null,
          patientRef: p,
          types: [
            isDailyDue ? "🔄 Daily Rehab Protocol" : "🔔 Doctor Follow-Up"
          ]
        });
      }
    });

    // 2. Check all visits for followUpDate === todayKey (covers visits where followUpDate was set on consultation/visit)
    (allVisits || []).forEach((v) => {
      if (!v || !v.followUpDate) return;
      const vFollowUp = normalizeDateStr(v.followUpDate);
      if (vFollowUp !== todayKey) return;

      const cleanVPhone = String(v.phone || "").replace(/\D/g, "").slice(-10);
      const matchedP = (patients || []).find(
        (p) =>
          (v.patientId && p.patientId === v.patientId) ||
          (cleanVPhone && p.phone && String(p.phone).replace(/\D/g, "").slice(-10) === cleanVPhone)
      );

      // Skip completed patients from visit follow-ups
      if (matchedP) {
        const mStatus = String(matchedP.status || "").toLowerCase();
        if (mStatus === "completed" || mStatus.includes("complete") || mStatus.includes("recovered")) return;
      }

      const key = matchedP?.patientId || v.patientId || cleanVPhone;
      if (!key) return;

      const existing = map.get(key);
      if (existing) {
        existing.isFollowUp = true;
        if (!existing.types.includes("🔔 Doctor Follow-Up") && !existing.isDailyCourse) {
          existing.types.push("🔔 Doctor Follow-Up");
        }
        if (v.followUpTime) existing.time = v.followUpTime;
      } else {
        map.set(key, {
          patientId: matchedP?.patientId || v.patientId || "Enrolled Patient",
          patientName: matchedP?.name || v.patientName || "Patient",
          phone: matchedP?.phone || v.phone || "",
          age: matchedP?.age || "",
          gender: matchedP?.gender || "",
          diagnosis: v.diagnosis || v.reason || matchedP?.diagnosis || "Rehabilitation Follow-Up",
          time: v.followUpTime || matchedP?.followUpTime || "10:30 AM",
          isFollowUp: true,
          isDailyCourse: !!matchedP?.isDailyCourse,
          isSelfBooked: false,
          appointmentId: null,
          patientRef: matchedP || null,
          types: ["🔔 Doctor Follow-Up"]
        });
      }
    });

    // 3. Check enquiries / online bookings where appointmentDate === todayKey
    (enquiries || []).forEach((e) => {
      if (!e) return;
      if (e.status === "Hidden" || e.status === "Hidden / Spam" || e.status === "Rejected" || e.status === "Completed") return;
      const aptDate = normalizeDateStr(e.appointmentDate || e.date);
      if (aptDate !== todayKey) return;

      const cleanPhone = String(e.phone || "").replace(/\D/g, "").slice(-10);
      const matchedP = (patients || []).find(
        (p) =>
          (e.patientId && p.patientId === e.patientId) ||
          (e.linkedPatientId && p.patientId === e.linkedPatientId) ||
          (cleanPhone && p.phone && String(p.phone).replace(/\D/g, "").slice(-10) === cleanPhone)
      );

      // Keep completed patients with an active self-booked appointment so doctor can Approve/Reject!
      if (matchedP) {
        const mStatus = String(matchedP.status || "").toLowerCase();
        const isPendingSelfBook = e.status === "Pending Approval" || e.status === "Pending" || e.status === "Approved";
        if ((mStatus === "completed" || mStatus.includes("complete") || mStatus.includes("recovered")) && !isPendingSelfBook) return;
      }

      const key = matchedP?.patientId || e.patientId || e.linkedPatientId || cleanPhone || e.id;
      const existing = map.get(key);

      if (existing) {
        existing.isSelfBooked = true;
        existing.bookingStatus = e.status || "Confirmed";
        existing.appointmentId = e.id || e.enquiryId;
        if (e.time) existing.time = cleanTimeOnly(e.time);
        if (e.service || e.reason) existing.diagnosis = e.service || e.reason;
        if (!existing.types.includes("🗓️ Self-Booked Appointment")) {
          existing.types.unshift("🗓️ Self-Booked Appointment");
        }
      } else {
        map.set(key, {
          patientId: matchedP?.patientId || e.patientId || e.linkedPatientId || "New Booking",
          patientName: matchedP?.name || e.name || e.patientName || "Online Patient",
          phone: e.phone || matchedP?.phone || "",
          age: matchedP?.age || "",
          gender: matchedP?.gender || "",
          diagnosis: e.service || e.reason || e.painArea || "Physiotherapy Session",
          time: cleanTimeOnly(e.time) || "10:00 AM",
          isFollowUp: false,
          isDailyCourse: false,
          isSelfBooked: true,
          bookingStatus: e.status || "Pending Approval",
          appointmentId: e.id || e.enquiryId,
          patientRef: matchedP || null,
          types: ["🗓️ Self-Booked Appointment"]
        });
      }
    });

    // 4. Mark attended status based on todayVisits & allVisits
    const result = Array.from(map.values());
    result.forEach((item) => {
      const cleanItemPhone = String(item.phone || "").replace(/\D/g, "").slice(-10);
      const attendedVisit = (todayVisits || []).find(
        (v) =>
          (item.patientId && item.patientId !== "New Booking" && v.patientId === item.patientId) ||
          (cleanItemPhone && v.phone && String(v.phone).replace(/\D/g, "").slice(-10) === cleanItemPhone)
      ) || (allVisits || []).find(
        (v) =>
          normalizeDateStr(v.date) === todayKey &&
          ((item.patientId && item.patientId !== "New Booking" && v.patientId === item.patientId) ||
            (cleanItemPhone && v.phone && String(v.phone).replace(/\D/g, "").slice(-10) === cleanItemPhone))
      );

      if (attendedVisit) {
        item.hasAttendedToday = true;
        item.attendedVisit = attendedVisit;
      } else {
        item.hasAttendedToday = false;
        const inQueue = (patients || []).find(
          (p) =>
            item.patientId &&
            p.patientId === item.patientId &&
            (p.status === "Waiting for Doctor" || (p.totalVisits || 0) === 0)
        );
        item.isInWaitingQueue = !!inQueue;
      }
    });

    result.sort((a, b) => {
      if (a.hasAttendedToday !== b.hasAttendedToday) {
        return a.hasAttendedToday ? 1 : -1;
      }
      return (a.time || "").localeCompare(b.time || "");
    });

    return result;
  }, [patients, allVisits, enquiries, todayVisits, todayKey]);

  // Filtered Today's Expected Follow-Ups List
  const filteredExpectedList = useMemo(() => {
    let list = todayExpectedList;
    if (followupFilter === "pending") {
      list = list.filter(item => !item.hasAttendedToday);
    } else if (followupFilter === "doctor") {
      list = list.filter(item => item.isFollowUp);
    } else if (followupFilter === "self-booked") {
      list = list.filter(item => item.isSelfBooked);
    } else if (followupFilter === "attended") {
      list = list.filter(item => item.hasAttendedToday);
    }

    if (followupSearchQuery.trim()) {
      const q = followupSearchQuery.trim().toLowerCase();
      list = list.filter(item => {
        return (
          (item.patientName || "").toLowerCase().includes(q) ||
          (item.phone || "").toLowerCase().includes(q) ||
          (item.patientId || "").toLowerCase().includes(q) ||
          (item.diagnosis || "").toLowerCase().includes(q)
        );
      });
    }

    return list;
  }, [todayExpectedList, followupFilter, followupSearchQuery]);


  // Phone hardware/browser back button navigation handling for Doctor Portal
  useEffect(() => {
    if (!window.history.state || window.history.state.portal !== "doctor") {
      window.history.replaceState({ portal: "doctor", tab: "dashboard" }, "");
    }

    const handlePopState = () => {
      // 1. If Doctor More sheet is open, close it
      if (showDoctorMore) {
        setShowDoctorMore(false);
        return;
      }
      // 1b. If editing receipt modal is open, close it
      if (editingReceiptVisit) {
        setEditingReceiptVisit(null);
        return;
      }
      // 2. If Add visit modal or receipt modal is open, close it
      if (showAddVisitModal) {
        setShowAddVisitModal(false);
        return;
      }
      if (activeReceipt) {
        setActiveReceipt(null);
        return;
      }
      // 3. If Patient profile modal is open, close it
      if (selectedPatient) {
        setSelectedPatient(null);
        return;
      }
      // 4. If on another tab, return to dashboard
      if (activeTab !== "dashboard") {
        setActiveTab("dashboard");
        return;
      }
      // 5. If already on dashboard, exit portal to site
      if (onClose) {
        onClose();
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [showDoctorMore, editingReceiptVisit, showAddVisitModal, activeReceipt, selectedPatient, activeTab, onClose]);

  // Lock background body scroll when any modal or sheet is open
  useEffect(() => {
    const isModalActive = Boolean(
      selectedPatient || showAddVisitModal || activeReceipt || editingReceiptVisit || activeConsultPatient || convertingLead || linkingEnquiry || showDoctorMore
    );
    if (isModalActive) {
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, [selectedPatient, showAddVisitModal, activeReceipt, activeConsultPatient, convertingLead, linkingEnquiry, showDoctorMore]);

  const selectDoctorTab = (tab) => {
    if (tab !== activeTab) {
      window.history.pushState({ portal: "doctor", tab }, "");
      setActiveTab(tab);
    }
    setShowDoctorMore(false);
  };

  const toggleDoctorMore = () => {
    if (!showDoctorMore) {
      window.history.pushState({ portal: "doctor", sheet: "more" }, "");
      setShowDoctorMore(true);
    } else {
      setShowDoctorMore(false);
    }
  };

  const fetchStats = async () => {
    try {
      const data = await api.getStats();
      if (data.ok) setStats(data.stats);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchPatients = async (query = "") => {
    try {
      const data = await api.getPatients(query);
      if (data.ok) {
        const sanitized = (data.patients || []).map(p => ({
          ...p,
          registrationDate: p.registrationDate ? String(p.registrationDate).replace(/2000/g, "2026").replace(/1899/g, "2026") : p.registrationDate,
          lastVisitDate: p.lastVisitDate ? String(p.lastVisitDate).replace(/2000/g, "2026").replace(/1899/g, "2026") : p.lastVisitDate
        }));
        setPatients(sanitized);
        // Ensure any newly enrolled / waiting patient has an active review queue entry
        if (sanitized && sanitized.length > 0) {
          const currentQueue = getReviewQueue();
          let queueUpdated = false;
          sanitized.forEach(p => {
            const hasQueue = currentQueue.some(q => q.patientId === p.patientId);
            if (!hasQueue && (p.isFirstTime !== "No" || p.status === "Waiting for Doctor" || (p.totalVisits || 0) <= 1)) {
              scheduleReviewRequest(p);
              queueUpdated = true;
            }
          });
          if (queueUpdated) {
            setReviewQueue(getReviewQueue());
          }
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchTodayVisits = async () => {
    try {
      const data = await api.getTodayVisits();
      if (data.ok) setTodayVisits(data.visits);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchAllVisits = async () => {
    try {
      const data = await api.getAllVisits();
      if (data.ok && Array.isArray(data.visits)) {
        setAllVisits(data.visits);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDoctorFullRefresh = async () => {
    if (isDoctorRefreshing) return;
    setIsDoctorRefreshing(true);
    setDoctorRefreshDone(false);
    try {
      // 1. Trigger immediate GitHub/Netlify app version update check
      try {
        window.dispatchEvent(new CustomEvent("check-app-update"));
        if ("serviceWorker" in navigator) {
          navigator.serviceWorker.getRegistration().then(r => r && r.update().catch(() => { })).catch(() => { });
        }
      } catch (_) { }

      await Promise.all([
        (async () => {
          // 2. Fast single-round-trip authoritative Google Sheet sync (syncing reviews too so all devices stay identical)
          if (isGoogleSheetsPrimaryMode() && getWebhookUrl()) {
            await Promise.all([
              restoreFromGoogleSheets().catch(() => { }),
              syncPublicReviewsFromCloud().catch(() => [])
            ]);
          } else {
            await fastCloudSync().catch(() => { });
          }

          // 3. Refresh active UI state immediately
          await Promise.all([
            fetchStats(),
            fetchPatients(),
            fetchTodayVisits(),
            fetchAllVisits(),
            fetchEnquiries()
          ]);
        })(),
        new Promise((resolve) => setTimeout(resolve, 680))
      ]);

      if (selectedPatient?.patientId) {
        const latestDetails = await api.getPatientDetails(selectedPatient.patientId).catch(() => null);
        if (latestDetails && latestDetails.ok) {
          setSelectedPatient(latestDetails.patient);
          setPatientVisits(latestDetails.visits || []);
        }
      }

      setDoctorRefreshDone(true);
      setTimeout(() => setDoctorRefreshDone(false), 2500);
    } catch (err) {
      console.error("Refresh error:", err);
      setDoctorRefreshDone(true);
      setTimeout(() => setDoctorRefreshDone(false), 2200);
    } finally {
      setIsDoctorRefreshing(false);
    }
  };

  const fetchEnquiries = async (forceSheetSync = false) => {
    try {
      const data = await api.getEnquiries(forceSheetSync);
      if (data.ok) {
        // Auto-detect and sync any leads that have already been enrolled as patients
        const cleanPtMap = new Map();
        patients.forEach(p => {
          const ph = String(p.phone || "").replace(/\D/g, "").slice(-10);
          if (ph) cleanPtMap.set(ph, p);
        });

        const synced = (data.enquiries || []).map(e => {
          const ePhone = String(e.phone || "").replace(/\D/g, "").slice(-10);
          if (cleanPtMap.has(ePhone) && e.status !== "Converted" && !e.linkedPatientId) {
            const matchedPatient = cleanPtMap.get(ePhone);
            const updatedLead = { ...e, status: "Converted", linkedPatientId: matchedPatient.patientId };
            api.updateEnquiryStatus(e.id || e.enquiryId, "Converted", matchedPatient.patientId);
            return updatedLead;
          }
          return e;
        });

        setEnquiries(synced);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const data = await api.login(loginForm);
      setToken(data.token);
      saveDoctorSession(data.token);
      setDoctorInfo(data.doctor);
      fetchStats();
      fetchPatients();
      fetchTodayVisits();
      fetchAllVisits();
      fetchEnquiries();
    } catch (err) {
      setAuthError(err.message || "Invalid credentials");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setToken("");
    lockDoctorSession();
    try {
      localStorage.removeItem("active_portal");
      if (window.location.hash === "#doctor") {
        history.replaceState(null, "", window.location.pathname);
      }
    } catch (e) { }
    setDoctorInfo(null);
    setSelectedPatient(null);
    setActiveReceipt(null);
    setShowDoctorMore(false);
    if (onClose) onClose();
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setForgotStatus({ message: "Generating reset token...", token: "", isError: false });
    try {
      const data = await api.forgotPassword(forgotEmail);
      setForgotStatus({
        message: `Reset token created. Enter it below to set your new password.`,
        token: data.resetToken,
        isError: false
      });
      setResetTokenInput(data.resetToken || "");
    } catch (err) {
      setForgotStatus({ message: err.message, token: "", isError: true });
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = await api.resetPassword({
        token: resetTokenInput,
        newPassword: newPasswordInput
      });
      alert(data.message || "Password reset successfully! Please log in with your new password.");
      setShowForgotModal(false);
      setLoginForm({ email: forgotEmail, password: newPasswordInput });
    } catch (err) {
      alert(err.message);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordMsg({ text: "", isError: false });
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordMsg({ text: "New passwords do not match.", isError: true });
      return;
    }
    try {
      const data = await api.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      setPasswordMsg({ text: data.message || "Password changed successfully!", isError: false });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      if (doctorInfo) {
        setDoctorInfo({ ...doctorInfo, isTemporaryPassword: false });
      }
    } catch (err) {
      setPasswordMsg({ text: err.message, isError: true });
    }
  };

  const handleEnrollPatient = async (e) => {
    e.preventDefault();
    setEnrollError("");
    setDuplicateExistingPatient(null);
    setEnrollLoading(true);
    try {
      const data = await api.createPatient({ ...newPatientForm, instantQueue: true });

      // Immediately reflect newly enrolled patient in UI & Waiting Queue before background refresh
      if (data && data.patient) {
        setPatients((prev) => [
          data.patient,
          ...prev.filter((p) => String(p.patientId || "").trim() !== String(data.patient.patientId || "").trim())
        ]);
      }
      setWaitingSearchQuery("");
      setActiveTab("waiting");
      setEnrollLoading(false);

      // Refresh summaries cleanly in background
      fetchStats();
      fetchPatients();
      fetchTodayVisits();
      fetchReviewQueue();

      setNewPatientForm({
        name: "",
        age: "",
        gender: "Male",
        phone: "",
        altPhone: "",
        address: "Vindhyachal, Mirzapur",
        dob: "",
        emergencyContact: "",
        isFirstTime: "Yes",
        reasonForVisit: "Spine & Back Pain",
        reasonForVisitSelect: "Spine & Back Pain",
        duration: "1 to 2 Weeks",
        durationSelect: "1 to 2 Weeks",
        complaint: "",
        referredBy: "Self / Walk-in",
        referredBySelect: "Self / Walk-in",
        visitTime: getNowTimeStr(),
        visitTimeSelect: "Custom",
        fee: "200",
        paymentMode: "Cash"
      });

      setShareFeedback(`✅ Patient ${data.patient.name} (${data.patient.patientId}) enrolled and added to Waiting Queue!`);
      setTimeout(() => setShareFeedback(""), 4000);
    } catch (err) {
      if (err && err.duplicate && err.existingPatient) {
        setDuplicateExistingPatient(err.existingPatient);
      }
      setEnrollError(err.message);
    } finally {
      setEnrollLoading(false);
    }
  };

  const openQuickDailyVisitModal = (patient) => {
    if (!patient) return;
    setSelectedPatient(patient);
    setAllowTwiceInDay(false);

    // Combine local patientVisits + allVisits + todayVisits so count and duplicate-date checks stay accurate even from Directory/Follow-Ups
    const combinedVisits = [];
    const seenIds = new Set();
    [...(patientVisits || []), ...(allVisits || []), ...(todayVisits || [])].forEach((v) => {
      if (!v || !doesVisitBelongToPatient(v, patient)) return;
      const key = v.visitId || `${v.date}_${v.visitTime || v.time}_${v.visitNumber}`;
      if (!seenIds.has(key)) {
        seenIds.add(key);
        combinedVisits.push(v);
      }
    });

    let maxVisitNum = 0;
    combinedVisits.forEach(v => {
      const vn = parseInt(String(v.visitNumber || 0).replace(/\D/g, ""), 10);
      if (vn > maxVisitNum) maxVisitNum = vn;
    });
    const existingCount = Math.max(maxVisitNum, parseInt(String(patient.totalVisits || 0).replace(/\D/g, ""), 10) || 0);
    const nextVisitNum = existingCount + 1;
    const initialConcern = patient.lastDiagnosis || patient.firstVisitReason || patient.reasonForVisit || "Physiotherapy Rehabilitation";
    const protocol = generateDailyPhysioProtocol(initialConcern, nextVisitNum);

    const todayIso = getTodayISTIso();
    const tomorrowStr = getFutureInputStr(1);

    // Always default new receipts to ₹200 (unless daily course/package session fee is configured)
    let defaultFee = "200";
    if (patient.packagePerSessionFee) {
      defaultFee = String(patient.packagePerSessionFee);
    } else if (patient.isDailyCourse && patient.packageTotalPrice && patient.dailyCourseTotalDays) {
      defaultFee = String(Math.round(patient.packageTotalPrice / patient.dailyCourseTotalDays));
    } else if (patient.isDailyCourse) {
      defaultFee = "200";
    }

    setNewVisitForm({
      visitDate: todayIso,
      visitTime: getNowTimeStr(),
      visitNumber: nextVisitNum,
      reasonForVisit: protocol.focus || "Daily Physiotherapy Session",
      complaint: `Day ${nextVisitNum} ongoing pain management and mobility recovery.`,
      diagnosis: patient.lastDiagnosis || protocol.diagnosis || initialConcern,
      treatmentNotes: protocol.treatment || "Manual spinal decompression, electrotherapy & guided motor rehab.",
      fee: defaultFee,
      paymentMode: normalizePaymentMode(patient.paymentMode),
      followUpDate: tomorrowStr,
      followUpTime: "10:30 AM",
      status: "Completed"
    });

    setShowAddVisitModal(true);
  };

  // Instant 1-Click Daily Visit Logger: Opens pre-filled confirmation dialog so doctor can review, tweak diagnosis/notes/fee if needed, and confirm in 1 tap!
  const handleOneClickDailyVisit = (patient) => {
    if (!patient) return;
    openQuickDailyVisitModal(patient);
  };

  const getDefaultPackagePrice = (days) => {
    const d = parseInt(days, 10) || 7;
    return d * 200; // Reference ₹200/day
  };

  const handleSelectPlanPill = (days, label) => {
    setIsCustomDaysActive(false);
    setSelectedPlanDays(days);
    setSelectedPlanLabel(label);
    setSelectedPlanPrice(getDefaultPackagePrice(days));
    setPlanJustConfirmed(false);

    // Sync end date
    const sDate = manualPlanStart ? new Date(manualPlanStart) : new Date();
    const eDate = new Date(sDate.getTime());
    eDate.setDate(eDate.getDate() + (days - 1));
    const ey = eDate.getFullYear();
    const em = String(eDate.getMonth() + 1).padStart(2, "0");
    const ed = String(eDate.getDate()).padStart(2, "0");
    setManualPlanEnd(`${ey}-${em}-${ed}`);
  };

  const handleSelectCustomDays = () => {
    setIsCustomDaysActive(true);
    const d = parseInt(customDaysInput, 10) || 21;
    setSelectedPlanDays(d);
    setSelectedPlanLabel(`${d} Days Plan`);
    setSelectedPlanPrice(getDefaultPackagePrice(d));
    setPlanJustConfirmed(false);
  };

  const handleCustomDaysChange = (val) => {
    setCustomDaysInput(val);
    const d = parseInt(val, 10);
    if (!isNaN(d) && d > 0) {
      setSelectedPlanDays(d);
      setSelectedPlanLabel(`${d} Days Plan`);
      setSelectedPlanPrice(getDefaultPackagePrice(d));
      setPlanJustConfirmed(false);
    }
  };

  const handleOpenConsultationModal = (patient) => {
    setActiveConsultPatient(patient);
    const initialFee = patient.packagePerSessionFee
      ? String(patient.packagePerSessionFee)
      : "200";

    setConsultForm({
      visitDate: getTodayISTIso(),
      visitTime: getNowTimeStr(),
      visitTimeSelect: "Custom",
      reason: patient.firstVisitReason || "Physiotherapy Rehabilitation",
      complaint: patient.complaint || "Initial Pain & Stiffness",
      duration: patient.duration || "1 to 2 Weeks",
      diagnosis: patient.firstVisitReason ? `${patient.firstVisitReason} (Active Rehabilitation)` : "Lumbar Spondylosis (L4-L5 Disc Bulge)",
      treatmentNotes: "Electrotherapy (IFT) + Targeted manual decompression + Isometric strengthening exercises.",
      fee: initialFee || "200",
      paymentMode: normalizePaymentMode(patient.paymentMode),
      followUpDate: "",
      followUpTime: ""
    });
  };

  const handleSetPatientFollowUp = async (targetDateKey) => {
    if (!selectedPatient || !targetDateKey) return;
    try {
      await api.updatePatient(selectedPatient.patientId, {
        followUpDate: targetDateKey,
        follow_up_date: targetDateKey
      });
      setSelectedPatient((prev) => ({
        ...prev,
        followUpDate: targetDateKey,
        follow_up_date: targetDateKey
      }));
      setPatients((prev) =>
        prev.map((p) =>
          p.patientId === selectedPatient.patientId
            ? { ...p, followUpDate: targetDateKey, follow_up_date: targetDateKey }
            : p
        )
      );
      setLeadActionToast(`🔔 Milestone: Next follow-up for ${selectedPatient.name} set to ${targetDateKey}!`);
      setTimeout(() => setLeadActionToast(""), 3500);
    } catch (e) {
      console.error(e);
      alert("Failed to update follow-up date: " + e.message);
    }
  };

  const handleToggleDailyCourse = async (
    enable,
    duration = "Custom Rehab Plan",
    totalDays = 30,
    packagePrice = null,
    customStartFormatted = null,
    customEndFormatted = null
  ) => {
    if (!selectedPatient) return;
    try {
      const now = new Date();
      const startD = String(now.getDate()).padStart(2, "0");
      const startM = String(now.getMonth() + 1).padStart(2, "0");
      const startY = now.getFullYear();
      const fallbackStart = `${startD}/${startM}/${startY}`;

      const endDateObj = new Date();
      endDateObj.setDate(endDateObj.getDate() + (totalDays || 30));
      const endD = String(endDateObj.getDate()).padStart(2, "0");
      const endM = String(endDateObj.getMonth() + 1).padStart(2, "0");
      const endY = endDateObj.getFullYear();
      const fallbackEnd = `${endD}/${endM}/${endY}`;

      const startFormatted = customStartFormatted || fallbackStart;
      const endFormatted = customEndFormatted || fallbackEnd;

      const nextDate = new Date();
      nextDate.setDate(nextDate.getDate() + 1);
      if (nextDate.getDay() === 0) nextDate.setDate(nextDate.getDate() + 1); // skip Sunday
      const y = nextDate.getFullYear();
      const m = String(nextDate.getMonth() + 1).padStart(2, "0");
      const d = String(nextDate.getDate()).padStart(2, "0");
      const tomorrowStr = `${d}/${m}/${y}`;

      const finalPkgPrice = packagePrice !== null && packagePrice !== undefined
        ? (parseInt(packagePrice, 10) || (totalDays * 200))
        : (selectedPlanPrice || (totalDays * 200));
      const perSessionRate = totalDays > 0 ? Math.round(finalPkgPrice / totalDays) : 200;

      const updates = {
        isDailyCourse: enable,
        dailyCourseDuration: enable ? duration : "",
        dailyCourseStartDate: enable ? startFormatted : "",
        dailyCourseEndDate: enable ? endFormatted : "",
        dailyCourseTotalDays: enable ? totalDays : 0,
        packageTotalPrice: enable ? finalPkgPrice : 0,
        packagePerSessionFee: enable ? perSessionRate : 0,
        lastFee: enable ? String(perSessionRate) : (selectedPatient.lastFee || "200"),
        followUpDate: enable ? tomorrowStr : selectedPatient.followUpDate,
        follow_up_date: enable ? tomorrowStr : (selectedPatient.follow_up_date || selectedPatient.followUpDate)
      };

      await api.updatePatient(selectedPatient.patientId, updates);
      setSelectedPatient((prev) => ({ ...prev, ...updates }));
      setPatients((prev) =>
        prev.map((p) => (p.patientId === selectedPatient.patientId ? { ...p, ...updates } : p))
      );

      if (enable) {
        setPlanJustConfirmed(true);
        setLeadActionToast(
          `🔒 ${duration} locked from ${startFormatted} to ${endFormatted} (${totalDays} Days)! All daily attendance will be automatically tracked in the calendar.`
        );
      } else {
        setPlanJustConfirmed(false);
        setLeadActionToast(`⏹️ Treatment Course ended for ${selectedPatient.name}.`);
      }
      setTimeout(() => setLeadActionToast(""), 4500);
    } catch (err) {
      console.error(err);
      alert("Failed to update daily course status: " + err.message);
    }
  };

  const handleSendDailyScheduleWhatsApp = () => {
    if (!selectedPatient || !selectedPatient.phone) return;
    const cleanPh = String(selectedPatient.phone || "").replace(/\D/g, "").slice(-10);
    if (cleanPh.length !== 10) {
      alert("Invalid phone number for patient.");
      return;
    }
    const duration = selectedPatient.dailyCourseDuration || selectedPlanLabel || `${selectedPatient.dailyCourseTotalDays || selectedPlanDays || 7} Days Plan`;
    const totalDays = selectedPatient.dailyCourseTotalDays || selectedPlanDays || 7;
    const startStr = selectedPatient.dailyCourseStartDate || "Today";
    const endStr = selectedPatient.dailyCourseEndDate || "Completion";
    const pkgTotal = selectedPatient.packageTotalPrice || selectedPlanPrice || getDefaultPackagePrice(totalDays);
    const perSession = selectedPatient.packagePerSessionFee || Math.round(pkgTotal / totalDays);
    const tomorrowStr = selectedPatient.followUpDate || "Tomorrow 10:30 AM";

    const waMsg = `Namaste ${selectedPatient.name || "Patient"} ji,\n\nDr. Satyam Vishwakarma has confirmed and locked your *${duration}* Rehabilitation Protocol at *Vindhy Physiotherapy & Rehab Center*.\n\n📅 *Reserved Schedule:* ${startStr} to ${endStr}\n⏱️ *Total Duration:* ${totalDays} Consecutive Days (Daily Attendance)\n💰 *Package Settlement:* ₹${pkgTotal} (₹${perSession}/session)\n🎯 *Next Follow-Up Session:* ${tomorrowStr} at 10:30 AM\n\nAll consecutive daily calendar slots are now officially reserved for you. Consistent daily attendance is crucial for your full recovery!\n\n📍 *Clinic:* Atal Chauraha (Amravati), Vindhyachal, Mirzapur\n📞 *Helpdesk:* +91 9793093316`;
    const waUrl = `https://wa.me/91${cleanPh}?text=${encodeURIComponent(waMsg)}`;
    window.open(waUrl, "_blank");
  };

  const handleFinalizeConsultationSubmit = async (e) => {
    e.preventDefault();
    if (!activeConsultPatient || consultLoading) return;
    setConsultLoading(true);
    try {
      const data = await api.finalizeConsultation(activeConsultPatient.patientId, consultForm);

      // Immediately update local React state so UI updates instantly without any waiting room flicker!
      setPatients(prev => prev.map(p =>
        p.patientId === data.patient.patientId
          ? { ...p, status: "Active", totalVisits: data.patient.totalVisits || 1, lastVisitDate: data.visit.date, lastFee: data.visit.fee, paymentMode: data.patient.paymentMode || normalizePaymentMode(consultForm.paymentMode) }
          : p
      ));

      setActiveConsultPatient(null);

      // Immediately open the official receipt modal and update patientVisits so Doctor can download/send cleanly
      setPatientVisits([data.visit]);
      setSelectedPatient(data.patient);
      setActiveReceipt({ patient: data.patient, visit: data.visit });
      setShareFeedback(`✅ Consultation finalized! Visit #${data.visit.visitNumber} receipt generated.`);

      // Refresh background lists cleanly
      Promise.all([
        fetchStats(),
        fetchPatients(),
        fetchTodayVisits(),
        fetchAllVisits(),
        fetchReviewQueue()
      ]).catch(() => { });
    } catch (err) {
      alert("Error finalizing consultation: " + err.message);
    } finally {
      setConsultLoading(false);
    }
  };

  const getLatestVisitForPatient = (p) => {
    if (!p) return null;
    const matched = (allVisits || []).filter(v => doesVisitBelongToPatient(v, p));
    if (matched.length > 0) {
      matched.sort((a, b) => {
        const na = parseInt(String(a.visitNumber || 0).replace(/\D/g, ""), 10) || 0;
        const nb = parseInt(String(b.visitNumber || 0).replace(/\D/g, ""), 10) || 0;
        return nb - na;
      });
      return matched[0];
    }
    const cleanSuffix = getCleanPatientIdSuffix(p.patientId) || p.patientId;
    return {
      visitId: `VST-${cleanSuffix}-${p.totalVisits || 1}`,
      patientId: p.patientId,
      patientName: p.name,
      phone: p.phone,
      visitNumber: p.totalVisits || 1,
      date: cleanDateOnly(p.lastVisitDate || p.registrationDate),
      time: cleanTimeOnly(p.intakeTime) || getNowISTTimeStr(),
      reason: p.firstVisitReason || "Physiotherapy Rehabilitation",
      complaint: p.complaint || p.firstVisitReason || "Consultation",
      diagnosis: p.lastDiagnosis || p.firstVisitReason || "Under Active Physiotherapy Management",
      treatmentNotes: "Physical evaluation & physiotherapy management.",
      followUpDate: p.followUpDate || "As advised by doctor",
      fee: p.lastFee || "₹200",
      status: "Completed",
      doctor: "Dr. Satyam Vishwakarma"
    };
  };

  const convertEnquiryToPatient = (enquiry) => {
    const cleanPhone = String(enquiry.phone || "").replace(/\D/g, "").slice(-10);
    const resolvedName = (
      enquiry.name ||
      enquiry.patientName ||
      enquiry.fullName ||
      patients.find(p => String(p.phone || "").replace(/\D/g, "").slice(-10) === cleanPhone)?.name ||
      ""
    ).trim();

    setNewPatientForm({
      name: resolvedName,
      age: "",
      gender: "Male",
      phone: enquiry.phone || "",
      altPhone: "",
      address: "Vindhyachal, Mirzapur",
      dob: "",
      emergencyContact: "",
      reasonForVisit: enquiry.painArea || "Spine & Back Pain",
      complaint: enquiry.concern || "",
      diagnosis: "",
      referredBy: "Website Consultation Form",
      visitDate: new Date().toISOString().slice(0, 10),
      visitTime: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }),
      treatmentNotes: "Initial consultation from online booking.",
      followUpDate: "",
      status: "In Consultation"
    });
    setActiveTab("new-patient");
  };

  const handleUpdatePatientPaymentMode = async (patient, nextMode) => {
    if (!patient || !patient.patientId) return;
    const mode = normalizePaymentMode(nextMode);
    setPatients((prev) =>
      prev.map((p) => (p.patientId === patient.patientId ? { ...p, paymentMode: mode } : p))
    );
    setSelectedPatient((prev) =>
      prev && prev.patientId === patient.patientId ? { ...prev, paymentMode: mode } : prev
    );
    setLeadActionToast(`${mode === "UPI" ? "📲" : "💵"} Payment mode set to ${mode} for ${patient.name}`);
    setTimeout(() => setLeadActionToast(""), 2600);
    try {
      await api.updatePatient(patient.patientId, { paymentMode: mode });
    } catch (e) {
      console.warn("Payment mode sync notice:", e);
    }
  };

  const openPatientProfile = async (patientId, focusReceipts = false) => {
    try {
      const data = await api.getPatientDetails(patientId);
      if (data.ok) {
        if (data.patient?.registrationDate && (data.patient.registrationDate.includes("2000") || data.patient.registrationDate.includes("1899"))) {
          data.patient.registrationDate = data.patient.registrationDate.replace(/2000/g, "2026").replace(/1899/g, "2026");
          api.updatePatient(data.patient.patientId, { registrationDate: data.patient.registrationDate }).catch(() => { });
        }
        setSelectedPatient(data.patient);
        setPatientVisits(data.visits);
        if (focusReceipts) {
          setTimeout(() => {
            const el = document.getElementById("doctor-receipts-hub");
            if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 120);
        }

        if (data.patient?.dailyCourseStartDate) {
          const parts = String(data.patient.dailyCourseStartDate).split("/");
          if (parts.length === 3) {
            setManualPlanStart(`${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`);
          } else if (data.patient.dailyCourseStartDate.includes("-")) {
            setManualPlanStart(data.patient.dailyCourseStartDate);
          }
        } else {
          setManualPlanStart(new Date().toISOString().split("T")[0]);
        }

        if (data.patient?.dailyCourseEndDate) {
          const parts = String(data.patient.dailyCourseEndDate).split("/");
          if (parts.length === 3) {
            setManualPlanEnd(`${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`);
          } else if (data.patient.dailyCourseEndDate.includes("-")) {
            setManualPlanEnd(data.patient.dailyCourseEndDate);
          }
        } else {
          const d = new Date();
          d.setDate(d.getDate() + (data.patient?.dailyCourseTotalDays || 30));
          setManualPlanEnd(d.toISOString().split("T")[0]);
        }

        if (data.patient?.dailyCourseTotalDays) {
          const d = data.patient.dailyCourseTotalDays;
          setSelectedPlanDays(d);
          setSelectedPlanLabel(data.patient.dailyCourseDuration || `${d} Days Plan`);
          setSelectedPlanPrice(data.patient.packageTotalPrice || getDefaultPackagePrice(d));
        } else {
          setSelectedPlanDays(30);
          setSelectedPlanLabel("30 Days Treatment Plan");
          setSelectedPlanPrice(6000);
        }
        setIsCustomDaysActive(false);
        setPlanJustConfirmed(false);
        setShowAllReceipts(false);
        setNewPatientPassInput("");
        setAccountActionMsg({ text: "", isError: false });
        api.getPatientAccount(patientId).then(accRes => {
          if (accRes && accRes.ok) {
            setPatientAccountData(accRes);
          }
        });
      }
    } catch (err) {
      alert("Failed to load patient profile.");
    }
  };

  // Confirm explicitly via in-app modal before marking Active & generating Visit #1 receipt
  const handleDirectEnrollFromQueue = (patient) => {
    if (!patient || processingQueuePatientId === patient.patientId) return;
    const todayIso = getTodayISTIso();
    const alreadyHasVisitToday = [...(allVisits || []), ...(todayVisits || [])].some(
      (v) => v && doesVisitBelongToPatient(v, patient) && isSameDayIST(v.date || v.visitDate, todayIso)
    );
    if (alreadyHasVisitToday) {
      setConfirmActionModal({
        title: "✅ Mark Enrolled & Active?",
        message: `${patient.name} (${patient.patientId}) already has a visit recorded today. Mark them Enrolled & Active without creating a duplicate visit?`,
        confirmLabel: "Yes, Mark Active",
        confirmColor: "#059669",
        onConfirm: async () => {
          setProcessingQueuePatientId(patient.patientId);
          try {
            await api.updatePatient(patient.patientId, { ...patient, status: "Active" });
            setPatients(prev => prev.map(p => p.patientId === patient.patientId ? { ...p, status: "Active" } : p));
            setLeadActionToast(`✅ ${patient.name} (${patient.patientId}) marked Active without duplicate!`);
            setTimeout(() => setLeadActionToast(""), 4000);
            await Promise.all([fetchPatients(), fetchStats(), fetchTodayVisits(), fetchAllVisits()]);
          } finally {
            setProcessingQueuePatientId(null);
          }
        }
      });
      return;
    }

    const chosenFee = patient.lastFee
      ? (String(patient.lastFee).startsWith("₹") ? patient.lastFee : `₹${String(patient.lastFee).replace(/[^0-9]/g, "")}`)
      : (patient.packagePerSessionFee ? `₹${patient.packagePerSessionFee}` : (patient.fee ? `₹${String(patient.fee).replace(/[^0-9]/g, "")}` : "₹200"));

    setConfirmActionModal({
      title: "✅ Confirm Consultation & Visit #1?",
      message: `Confirm marking "${patient.name}" (${patient.patientId}) as Active and generating Visit #1 (${chosenFee})? If you haven't consulted them yet, click Cancel so they stay in Waiting Queue.`,
      confirmLabel: `Confirm Visit #1 (${chosenFee})`,
      confirmColor: "#059669",
      onConfirm: async () => {
        setProcessingQueuePatientId(patient.patientId);
        try {
          await api.finalizeConsultation(patient.patientId, {
            reason: patient.firstVisitReason || "Physiotherapy Consultation",
            complaint: patient.complaint || "Initial consultation completed.",
            diagnosis: "Clinical Evaluation - Active Rehabilitation",
            treatmentNotes: "Patient enrolled directly from waiting room.",
            fee: chosenFee
          });
          setPatients(prev => prev.map(p => p.patientId === patient.patientId ? { ...p, status: "Active", totalVisits: Math.max(1, (p.totalVisits || 0) + 1), lastFee: chosenFee } : p));
          setLeadActionToast(`✅ ${patient.name} (${patient.patientId}) confirmed & moved to Enrolled Patients!`);
          setTimeout(() => setLeadActionToast(""), 4000);
          await Promise.all([
            fetchPatients(),
            fetchStats(),
            fetchTodayVisits(),
            fetchAllVisits(),
            fetchReviewQueue()
          ]);
        } catch (err) {
          setLeadActionToast(`❌ Failed to enroll patient: ${err.message}`);
          setTimeout(() => setLeadActionToast(""), 4000);
        } finally {
          setProcessingQueuePatientId("");
        }
      }
    });
  };

  const handleDoctorResetPatientPassword = async (e) => {
    if (e) e.preventDefault();
    if (!selectedPatient || !newPatientPassInput || newPatientPassInput.length < 4) {
      setAccountActionMsg({ text: "Please enter a password with at least 4 characters.", isError: true });
      return;
    }
    setAccountActionLoading(true);
    setAccountActionMsg({ text: "", isError: false });
    try {
      const res = await api.setPatientPassword(selectedPatient.patientId, newPatientPassInput);
      if (res.ok) {
        setAccountActionMsg({ text: "✅ Password updated successfully for patient.", isError: false });
        setNewPatientPassInput("");
        const acc = await api.getPatientAccount(selectedPatient.patientId);
        if (acc.ok) setPatientAccountData(acc);
      } else {
        setAccountActionMsg({ text: res.error || "Failed to set password.", isError: true });
      }
    } catch (err) {
      setAccountActionMsg({ text: err.message, isError: true });
    } finally {
      setAccountActionLoading(false);
    }
  };

  const handleDoctorResetToDefault = async () => {
    if (!selectedPatient) return;
    setAccountActionLoading(true);
    setAccountActionMsg({ text: "", isError: false });
    try {
      const res = await api.resetPatientPasswordToDefault(selectedPatient.patientId);
      if (res.ok) {
        setAccountActionMsg({ text: "✅ Password reset to default 'vindhy' successfully.", isError: false });
        const acc = await api.getPatientAccount(selectedPatient.patientId);
        if (acc.ok) setPatientAccountData(acc);
      } else {
        setAccountActionMsg({ text: res.error || "Failed to reset password to default.", isError: true });
      }
    } catch (err) {
      setAccountActionMsg({ text: err.message, isError: true });
    } finally {
      setAccountActionLoading(false);
    }
  };

  const handleTogglePatientAccountStatus = async (currentStatus) => {
    if (!selectedPatient) return;
    const targetStatus = currentStatus === "disabled" ? "active" : "disabled";
    setAccountActionLoading(true);
    setAccountActionMsg({ text: "", isError: false });
    try {
      const res = await api.togglePatientAccountStatus(selectedPatient.patientId, targetStatus);
      if (res.ok) {
        setAccountActionMsg({ text: `✅ Patient portal account is now ${targetStatus}.`, isError: false });
        const acc = await api.getPatientAccount(selectedPatient.patientId);
        if (acc.ok) setPatientAccountData(acc);
      } else {
        setAccountActionMsg({ text: res.error || "Failed to toggle status.", isError: true });
      }
    } catch (err) {
      setAccountActionMsg({ text: err.message, isError: true });
    } finally {
      setAccountActionLoading(false);
    }
  };

  const handleHideEnquiry = async (enquiry) => {
    if (!enquiry || !enquiry.id) return;
    setEnquiries(prev => prev.map(e => String(e.id) === String(enquiry.id) ? { ...e, status: "Hidden" } : e));
    setLeadActionToast("Lead moved to Hidden section.");
    setTimeout(() => setLeadActionToast(""), 3000);
    try {
      await api.updateEnquiryStatus(enquiry.id, "Hidden");
      fetchEnquiries();
    } catch (err) {
      console.error("Failed to hide enquiry:", err);
      fetchEnquiries();
    }
  };

  const handleUnhideEnquiry = async (enquiry) => {
    if (!enquiry || !enquiry.id) return;
    setEnquiries(prev => prev.map(e => String(e.id) === String(enquiry.id) ? { ...e, status: "New" } : e));
    setLeadActionToast("Lead restored to Active leads.");
    setTimeout(() => setLeadActionToast(""), 3000);
    try {
      await api.updateEnquiryStatus(enquiry.id, "New");
      fetchEnquiries();
    } catch (err) {
      console.error("Failed to unhide enquiry:", err);
      fetchEnquiries();
    }
  };

  const handleDeleteEnquiry = async (enquiry) => {
    const targetEnqId = String(enquiry?.id || enquiry?.enquiryId || "").trim();
    if (!enquiry || !targetEnqId) return;
    const confirmDelete = window.confirm(`Are you sure you want to permanently delete the lead from "${enquiry.name || 'Patient'}"? This will remove it from Google Sheet across all devices.`);
    if (!confirmDelete) return;

    setEnquiries(prev => prev.filter(e => String(e.id || "").trim() !== targetEnqId && String(e.enquiryId || "").trim() !== targetEnqId));
    setLeadActionToast("⏳ Deleting lead permanently from Google Sheet...");

    try {
      const delRes = await api.deleteEnquiry(targetEnqId, { phone: enquiry.phone, altId: enquiry.enquiryId });
      setLeadActionToast(
        delRes && delRes.cloudSynced === false
          ? "⚠️ Deleted locally — check internet to sync Google Sheet."
          : "✅ Lead permanently deleted from Google Sheet & all devices."
      );
      setTimeout(() => setLeadActionToast(""), 3500);
      fetchEnquiries();
    } catch (err) {
      console.error("Failed to delete enquiry:", err);
      setLeadActionToast("⚠️ Could not confirm Sheet delete — please tap Refresh.");
      setTimeout(() => setLeadActionToast(""), 3500);
      fetchEnquiries(true);
    }
  };

  const parseLeadAgeGender = (enquiry, matchedPatient = null) => {
    const combinedText = `${enquiry?.metaNote || ""} ${enquiry?.concern || ""}`;
    let parsedAge = String(enquiry?.age || "").replace(/\D/g, "").slice(0, 3);
    if (!parsedAge) {
      const m = combinedText.match(/(?:AGE:|Age:\s*)(\d{1,3})/i);
      if (m && m[1]) parsedAge = m[1];
    }
    if (!parsedAge && matchedPatient?.age) {
      parsedAge = String(matchedPatient.age).replace(/\D/g, "").slice(0, 3);
    }

    let parsedGender = String(enquiry?.gender || "").trim();
    if (!parsedGender) {
      const gm = combinedText.match(/(?:GEN:|Gender:\s*)(Male|Female|Other)/i);
      if (gm && gm[1]) {
        parsedGender = gm[1].charAt(0).toUpperCase() + gm[1].slice(1).toLowerCase();
      }
    }
    if (!parsedGender && matchedPatient?.gender) {
      parsedGender = matchedPatient.gender;
    }
    return { age: parsedAge, gender: parsedGender || "Male" };
  };

  const openQuickConvertModal = (enquiry) => {
    const cleanPhone = String(enquiry.phone || "").replace(/\D/g, "").slice(-10);
    const matchedPt = patients.find(p => String(p.phone || "").replace(/\D/g, "").slice(-10) === cleanPhone);
    const resolvedName = (
      enquiry.name ||
      enquiry.patientName ||
      enquiry.fullName ||
      matchedPt?.name ||
      ""
    ).trim();
    const { age: resolvedAge, gender: resolvedGender } = parseLeadAgeGender(enquiry, matchedPt);

    setConvertingLead(enquiry);
    setConvertingLeadForm({
      name: resolvedName,
      age: resolvedAge,
      gender: resolvedGender,
      phone: cleanPhone || enquiry.phone || "",
      address: enquiry.address || matchedPt?.address || "Vindhyachal, Mirzapur",
      reasonForVisit: enquiry.painArea || enquiry.reasonForVisit || "Spine & Back Pain",
      complaint: enquiry.concern || enquiry.duration || "",
      diagnosis: `Clinical Evaluation for ${enquiry.painArea || "Physiotherapy"}`,
      treatmentNotes: "Patient enrolled via website Direct Intake into Waiting Queue.",
      fee: "200",
      paymentMode: "Cash",
      followUpDate: "As Advised"
    });
  };

  const handleDirectEnrollSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!convertingLeadForm.name.trim() || !convertingLeadForm.phone.trim()) {
      alert("Please enter patient name and mobile number.");
      return;
    }

    const cleanFee = String(convertingLeadForm.fee ?? "200").replace(/[^\d]/g, "") || "200";
    const leadRef = convertingLead;
    const leadId = leadRef ? (leadRef.id || leadRef.enquiryId) : "";
    const leadPhone = leadRef ? leadRef.phone : "";
    const leadAltId = leadRef ? leadRef.enquiryId : "";

    setConvertLoading(true);
    try {
      const intakeClock = getNowISTTimeStr();
      // 1. Instant optimistic local commit + Waiting Queue placement (background Google Sheet sync)
      const pRes = await api.createPatient({
        name: convertingLeadForm.name.trim(),
        age: convertingLeadForm.age ? Number(convertingLeadForm.age) : 30,
        gender: convertingLeadForm.gender || "Male",
        phone: convertingLeadForm.phone.trim(),
        address: convertingLeadForm.address.trim() || "Vindhyachal, Mirzapur",
        reasonForVisit: convertingLeadForm.reasonForVisit || "Physiotherapy Consultation",
        complaint: convertingLeadForm.complaint || "",
        fee: cleanFee,
        paymentMode: normalizePaymentMode(convertingLeadForm.paymentMode),
        visitTime: intakeClock,
        intakeTime: intakeClock,
        status: "Waiting for Doctor",
        allowExistingOnConvert: true,
        skipEnquirySync: true,
        instantQueue: true
      });

      const createdPatient = pRes.patient || {
        ...convertingLeadForm,
        patientId: pRes.patientId || `VPR-${Date.now().toString().slice(-4)}`,
        fee: cleanFee,
        lastFee: `₹${cleanFee}`,
        paymentMode: normalizePaymentMode(convertingLeadForm.paymentMode),
        intakeTime: intakeClock,
        status: "Waiting for Doctor",
        totalVisits: 0
      };

      const queuedPatient = {
        ...createdPatient,
        fee: createdPatient.fee || cleanFee,
        lastFee: createdPatient.lastFee || `₹${cleanFee}`,
        paymentMode: normalizePaymentMode(createdPatient.paymentMode || convertingLeadForm.paymentMode),
        intakeTime: createdPatient.intakeTime || intakeClock,
        status: "Waiting for Doctor",
        totalVisits: 0
      };

      setPatients((prev) => [
        queuedPatient,
        ...prev.filter((p) => String(p.patientId || "").trim() !== String(queuedPatient.patientId || "").trim())
      ]);

      // 2. Remove converted enquiry from Website Leads immediately & launch cloud cleanup in background
      let delPromise = Promise.resolve();
      if (leadId) {
        setEnquiries(prev => prev.filter(item => String(item.id || item.enquiryId) !== String(leadId)));
        delPromise = api.deleteEnquiry(leadId, { phone: leadPhone, altId: leadAltId }).catch(() => { });
      }

      // Close modal & switch to Waiting Queue immediately (<50ms) so UI never stalls
      setConvertingLead(null);
      setConvertLoading(false);
      setWaitingSearchQuery("");
      setActiveTab("waiting");
      setLeadActionToast(`✅ ${queuedPatient.name} (${queuedPatient.patientId}) added to Waiting Queue (₹${cleanFee})!`);
      setTimeout(() => setLeadActionToast(""), 5000);

      void delPromise.then(() =>
        Promise.all([
          fetchStats(),
          fetchPatients(),
          fetchEnquiries(),
          fetchReviewQueue()
        ]).catch(() => { })
      );
    } catch (err) {
      setConvertLoading(false);
      alert("Failed to add patient to Waiting Queue: " + err.message);
    }
  };

  const handleLinkEnquiryToPatient = async (enquiry, targetPatient) => {
    if (!enquiry || !enquiry.id || !targetPatient) return;
    const status = `Linked: ${targetPatient.patientId}`;

    // Remove from active online bookings so it does not linger
    setEnquiries(prev => prev.filter(e => String(e.id) !== String(enquiry.id)));
    setLinkingEnquiry(null);

    try {
      await api.updateEnquiryStatus(enquiry.id, status, targetPatient.patientId);
      await api.deleteEnquiry(enquiry.id, { phone: enquiry.phone, altId: enquiry.enquiryId }).catch(() => { });
      fetchEnquiries();
      alert(`✓ Enquiry linked successfully to ${targetPatient.name} (${targetPatient.patientId}) without creating duplicate records.`);
    } catch (err) {
      console.error("Failed to link enquiry:", err);
      alert("Failed to link enquiry: " + err.message);
      fetchEnquiries();
    }
  };

  const handleAddVisit = async (e) => {
    e.preventDefault();
    if (!selectedPatient) return;
    try {
      const nextNum = (selectedPatient.totalVisits || (patientVisits ? patientVisits.length : 0) || 0) + 1;
      const parsedVisitNum = parseInt(String(newVisitForm.visitNumber || nextNum).replace(/\D/g, ""), 10) || nextNum;
      const visitDateVal = newVisitForm.visitDate || getTodayISTIso();
      const visitTimeVal = newVisitForm.visitTime || getNowTimeStr();

      const hasSameDayVisit = [...(patientVisits || []), ...(allVisits || []), ...(todayVisits || [])].some(
        (v) => v && doesVisitBelongToPatient(v, selectedPatient) && isSameDayIST(v.date || v.visitDate, visitDateVal)
      );
      if (hasSameDayVisit && !allowTwiceInDay) {
        return;
      }

      const payload = {
        ...newVisitForm,
        visitNumber: parsedVisitNum,
        visitDate: visitDateVal,
        date: visitDateVal,
        visitTime: visitTimeVal,
        time: visitTimeVal,
        complaint: newVisitForm.complaint?.trim() || `Day ${parsedVisitNum} rehabilitation session & recovery follow-up`,
        treatmentNotes: newVisitForm.treatmentNotes?.trim() || "Targeted physical therapy mobilization, therapeutic exercise, and functional retraining.",
        reasonForVisit: newVisitForm.reasonForVisit || "Daily Physiotherapy Session",
        fee: (newVisitForm.fee !== undefined && newVisitForm.fee !== null && String(newVisitForm.fee).trim() !== "")
          ? (String(newVisitForm.fee).trim() === "0" ? "₹0" : (String(newVisitForm.fee).startsWith("₹") ? newVisitForm.fee : `₹${String(newVisitForm.fee).replace(/[^0-9]/g, "")}`))
          : (selectedPatient.lastFee || (selectedPatient.packagePerSessionFee ? `₹${selectedPatient.packagePerSessionFee}` : "₹200"))
      };

      const data = await api.createVisit(selectedPatient.patientId, payload);
      if (!data.ok) throw new Error("Failed to add visit");

      setShowAddVisitModal(false);
      await openPatientProfile(selectedPatient.patientId);
      await fetchStats();
      await fetchPatients();
      await fetchTodayVisits();
      await fetchAllVisits();

      // Also mark any appointment for this patient on this visit date (or any confirmed appointment) as Completed
      const visitDateClean = cleanDateOnly(payload.date || new Date());
      const cleanPtPhone = String(selectedPatient.phone || "").replace(/\D/g, "").slice(-10);
      setEnquiries((prev) =>
        prev.map((e) => {
          const matchPatient =
            e.linkedPatientId === selectedPatient.patientId ||
            e.patientId === selectedPatient.patientId ||
            (cleanPtPhone && e.phone && String(e.phone).replace(/\D/g, "").slice(-10) === cleanPtPhone);
          const eDate = cleanDateOnly(e.appointmentDate || e.date);
          if (matchPatient && (eDate === visitDateClean || e.status === "Approved" || e.status === "Confirmed")) {
            api.updateEnquiryStatus(e.id || e.enquiryId, "Completed", selectedPatient.patientId).catch(() => { });
            return { ...e, status: "Completed" };
          }
          return e;
        })
      );

      // Automatically issue official receipt slip immediately
      if (data.visit) {
        setActiveReceipt({ patient: selectedPatient, visit: data.visit });
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const executeCompletePatient = async (targetPatient) => {
    if (!targetPatient) return;
    const pName = targetPatient.name || "Patient";
    const problem = targetPatient.firstVisitReason || targetPatient.reasonForVisit || targetPatient.lastDiagnosis || targetPatient.complaint || "health condition";
    const updatedPatient = {
      ...targetPatient,
      status: "Completed",
      treatmentCompletedDate: getTodayISTIso(),
      recoveredCondition: problem,
      recoveryMessage: `Your treatment is over and you are recovered from ${problem}!`
    };

    try {
      await api.updatePatient(targetPatient.patientId, updatedPatient);
      setSelectedPatient(prev => (prev && prev.patientId === targetPatient.patientId ? updatedPatient : prev));
      setPatients((prev) => prev.map((p) => (p.patientId === targetPatient.patientId ? updatedPatient : p)));
      setTodayVisits((prev) => prev.filter((v) => !doesVisitBelongToPatient(v, updatedPatient)));

      // Resolve and mark appointments for this completed patient as Completed
      const cleanPhone = String(targetPatient.phone || "").replace(/\D/g, "").slice(-10);
      setEnquiries((prev) =>
        prev.map((e) => {
          const match =
            e.linkedPatientId === targetPatient.patientId ||
            e.patientId === targetPatient.patientId ||
            (cleanPhone && e.phone && String(e.phone).replace(/\D/g, "").slice(-10) === cleanPhone);
          if (match && e.status !== "Completed") {
            api.updateEnquiryStatus(e.id || e.enquiryId, "Completed", targetPatient.patientId).catch(() => { });
            return { ...e, status: "Completed" };
          }
          return e;
        })
      );

      await Promise.all([fetchStats(), fetchTodayVisits()]);
      setLeadActionToast(`🎉 Treatment for ${pName} marked as COMPLETED & RECOVERED!`);
      setShareFeedback(`🎉 Treatment for ${pName} marked as COMPLETED & RECOVERED!`);
      setTimeout(() => { setShareFeedback(""); setLeadActionToast(""); }, 4500);
    } catch (err) {
      setLeadActionToast(`❌ Could not update status: ${err.message}`);
      setTimeout(() => setLeadActionToast(""), 4500);
    }
  };

  const handleCompletePatient = (patientOverride = null) => {
    const targetPatient = (patientOverride && patientOverride.patientId) ? patientOverride : selectedPatient;
    if (!targetPatient) return;
    const pName = targetPatient.name || "Patient";
    setConfirmActionModal({
      type: "complete",
      title: `🎉 Mark Treatment as Completed?`,
      message: `Complete and discharge ${pName} (${targetPatient.patientId})?\n\n• Patient will move to the "✓ Completed" directory section and be removed from Today's Visits.\n• Their Patient Portal will show the official Completed & Recovered badge with full receipt history.`,
      confirmLabel: "🎉 Yes, Mark Completed",
      confirmColor: "linear-gradient(135deg, #10b981, #059669)",
      onConfirm: () => executeCompletePatient(targetPatient)
    });
  };

  const executeReactivatePatient = async (targetPatient) => {
    if (!targetPatient) return;
    const pName = targetPatient.name || "Patient";
    const updatedPatient = {
      ...targetPatient,
      status: "Active"
    };

    try {
      await api.updatePatient(targetPatient.patientId, updatedPatient);
      setSelectedPatient(prev => (prev && prev.patientId === targetPatient.patientId ? updatedPatient : prev));
      setPatients((prev) => prev.map((p) => (p.patientId === targetPatient.patientId ? updatedPatient : p)));
      await Promise.all([fetchStats(), fetchTodayVisits()]);
      setLeadActionToast(`🔄 Patient ${pName} reactivated to Active Treatment.`);
      setShareFeedback(`🔄 Patient ${pName} reactivated to Active Treatment.`);
      setTimeout(() => { setShareFeedback(""); setLeadActionToast(""); }, 3500);
    } catch (err) {
      setLeadActionToast(`❌ Could not reactivate patient: ${err.message}`);
      setTimeout(() => setLeadActionToast(""), 4000);
    }
  };

  const handleReactivatePatient = (patientOverride = null) => {
    const targetPatient = (patientOverride && patientOverride.patientId) ? patientOverride : selectedPatient;
    if (!targetPatient) return;
    const pName = targetPatient.name || "Patient";
    setConfirmActionModal({
      type: "reactivate",
      title: "🔄 Reactivate Active Treatment?",
      message: `Move ${pName} (${targetPatient.patientId}) back to Active Treatment sessions?`,
      confirmLabel: "🔄 Yes, Reactivate",
      confirmColor: "linear-gradient(135deg, #0284c7, #0369a1)",
      onConfirm: () => executeReactivatePatient(targetPatient)
    });
  };

  const openEditReceiptModal = (visit) => {
    if (!visit) return;
    setEditingReceiptVisit(visit);
    setEditReceiptError("");

    // Resolve existing fee with clean fallback to 200 (not 500)
    let initialFee = "200";
    if (visit.fee !== undefined && visit.fee !== null && String(visit.fee).trim() !== "") {
      initialFee = cleanFeeAmount(visit.fee, "200");
    } else if (selectedPatient && selectedPatient.lastFee) {
      initialFee = cleanFeeAmount(selectedPatient.lastFee, "200");
    } else if (selectedPatient && selectedPatient.packagePerSessionFee) {
      initialFee = String(selectedPatient.packagePerSessionFee);
    }

    setEditReceiptForm({
      visitNumber: parseInt(String(visit.visitNumber || 1).replace(/\D/g, ""), 10) || 1,
      date: visit.date || getTodayISTIso(),
      time: cleanTimeOnly(visit.time) || getNowISTTimeStr(),
      fee: initialFee,
      paymentMode: normalizePaymentMode(visit.paymentMode || selectedPatient?.paymentMode),
      reason: visit.reason || visit.treatmentGiven || "",
      diagnosis: visit.diagnosis || selectedPatient?.lastDiagnosis || selectedPatient?.firstVisitReason || "",
      treatmentNotes: visit.treatmentNotes || "",
      followUpDate: visit.followUpDate || "",
      followUpTime: visit.followUpTime || (visit.followUpDate ? "10:30 AM" : "")
    });
  };

  const handleSaveReceiptEdit = async (e) => {
    if (e) e.preventDefault();
    if (!editingReceiptVisit || !editingReceiptVisit.visitId) return;

    const parsedVisitNum = parseInt(String(editReceiptForm.visitNumber).replace(/\D/g, ""), 10);
    if (!parsedVisitNum || parsedVisitNum < 1) {
      setEditReceiptError("Please enter a valid visit number (e.g. 1, 2, 3...)");
      return;
    }

    setEditReceiptSaving(true);
    setEditReceiptError("");
    try {
      const cleanFeeNum = cleanFeeAmount(editReceiptForm.fee, "200");
      const isPkgOrFree = cleanFeeNum === "0" || String(editReceiptForm.fee).toLowerCase().includes("pkg") || String(editReceiptForm.fee).toLowerCase().includes("package");
      const feeFormatted = isPkgOrFree ? "₹0" : `₹${cleanFeeNum}`;

      const updates = {
        visitNumber: parsedVisitNum,
        date: editReceiptForm.date,
        time: editReceiptForm.time,
        fee: feeFormatted,
        paymentMode: normalizePaymentMode(editReceiptForm.paymentMode),
        reason: editReceiptForm.reason || "Physiotherapy Treatment",
        diagnosis: editReceiptForm.diagnosis || "Under Active Physiotherapy Management",
        treatmentNotes: editReceiptForm.treatmentNotes || "",
        followUpDate: editReceiptForm.followUpDate || "",
        followUpTime: editReceiptForm.followUpTime || (editReceiptForm.followUpDate ? "10:30 AM" : "")
      };

      const res = await api.updateVisit(editingReceiptVisit.visitId, updates);
      if (res && res.ok) {
        const updatedV = res.visit || { ...editingReceiptVisit, ...updates };

        // 1. Update patientVisits state immediately
        setPatientVisits(prev => prev.map(v => v.visitId === editingReceiptVisit.visitId ? updatedV : v));

        // 2. Update activeReceipt if open
        if (activeReceipt && activeReceipt.visit?.visitId === editingReceiptVisit.visitId) {
          setActiveReceipt({
            patient: activeReceipt.patient || selectedPatient,
            visit: updatedV
          });
        }

        // 3. Update selectedPatient in local state
        if (selectedPatient) {
          setSelectedPatient(prev => prev ? {
            ...prev,
            lastFee: feeFormatted,
            lastDiagnosis: updates.diagnosis,
            lastVisitDate: updates.date,
            followUpDate: updates.followUpDate || prev.followUpDate,
            followUpTime: updates.followUpTime || prev.followUpTime
          } : prev);
        }

        // 4. Update patients list
        setPatients(prev => prev.map(p => {
          if (selectedPatient && p.patientId === selectedPatient.patientId) {
            return {
              ...p,
              lastFee: feeFormatted,
              lastDiagnosis: updates.diagnosis,
              lastVisitDate: updates.date,
              followUpDate: updates.followUpDate || p.followUpDate,
              followUpTime: updates.followUpTime || p.followUpTime
            };
          }
          return p;
        }));

        setEditingReceiptVisit(null);
        setLeadActionToast(`✅ Receipt #${parsedVisitNum} successfully updated! Changes saved everywhere.`);
        setTimeout(() => setLeadActionToast(""), 4000);

        if (selectedPatient) {
          await openPatientProfile(selectedPatient.patientId);
        }
        await fetchStats();
        await fetchPatients();
        await fetchTodayVisits();
        await fetchAllVisits();
      } else {
        setEditReceiptError(res?.error || "Failed to update receipt.");
      }
    } catch (err) {
      setEditReceiptError("Error updating receipt: " + err.message);
    } finally {
      setEditReceiptSaving(false);
    }
  };

  const handleDeleteVisit = async (visit) => {
    if (!visit || !visit.visitId) return;
    const visitNumStr = visit.visitNumber ? `Visit #${visit.visitNumber}` : "this visit";
    const confirmMsg = `Are you sure you want to delete ${visitNumStr}? This will permanently remove this visit record and its receipt slip.`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await api.deleteVisit(visit.visitId);
      if (res && res.ok) {
        if (selectedPatient) {
          await openPatientProfile(selectedPatient.patientId);
        }
        await fetchStats();
        await fetchPatients();
        await fetchTodayVisits();
      } else {
        alert(res?.error || "Failed to delete visit.");
      }
    } catch (err) {
      alert("Error deleting visit: " + err.message);
    }
  };

  const handleFinalizeAndIssueReceipt = (patient, visit) => {
    setActiveReceipt({ patient, visit });
  };

  const handleRestoreFromSheets = async () => {
    if (!confirm("Restore all patient records, visits, and bookings from Google Sheets into the website?")) return;
    setRestoreLoading(true);
    try {
      const data = await restoreFromGoogleSheets();
      alert(data.message || "Data restored successfully from Google Sheets!");
      fetchStats();
      fetchPatients();
      fetchTodayVisits();
      fetchEnquiries();
    } catch (err) {
      alert("Restore failed: " + err.message);
    } finally {
      setRestoreLoading(false);
    }
  };

  const handleCleanAndRestoreFromSheets = async () => {
    if (!window.confirm("This will clear any old test data and pull real patients & visits directly from your Google Sheet. Proceed?")) {
      return;
    }
    setRestoreLoading(true);
    try {
      clearLocalPatientsCache();
      const res = await restoreFromGoogleSheets();
      fetchPatients();
      fetchTodayVisits();
      fetchEnquiries();
      fetchStats();
      if (res && res.ok) {
        alert(`✅ Success! Synced ${res.patientsCount || 0} patients and ${res.visitsCount || 0} visits from your Google Sheet.`);
      } else {
        alert("✅ Cache reset. Data will sync directly from your active Google Sheet.");
      }
    } catch (err) {
      alert("Error pulling from Google Sheets. Please check your Webhook URL in Cloud Settings.");
    } finally {
      setRestoreLoading(false);
    }
  };

  const handleManualSync = async () => {
    setSyncLoading(true);
    try {
      const webhookUrl = getWebhookUrl();
      if (!webhookUrl) return;
      // Trigger sync for all current patients and visits in background
      patients.forEach(p => syncToGoogleSheets("sync_patient", p));
      todayVisits.forEach(v => syncToGoogleSheets("sync_visit", v));
      await Promise.all([
        fetchStats(),
        fetchPatients(),
        fetchEnquiries()
      ]);
    } catch (err) {
      console.warn("Sync error:", err);
    } finally {
      setSyncLoading(false);
    }
  };

  const handleSaveCustomWebhook = async (e) => {
    e.preventDefault();
    const cleanUrl = (customWebhookInput || "").trim();
    if (!cleanUrl) {
      setWebhookUrl("");
      setWebhookSavedMsg("Webhook URL cleared.");
      setTimeout(() => setWebhookSavedMsg(""), 3000);
      return;
    }
    setWebhookUrl(cleanUrl);
    setWebhookSavedMsg("⏳ Connecting to Google Sheets Cloud Database and pulling records...");
    try {
      setRestoreLoading(true);
      const res = await restoreFromGoogleSheets();
      setWebhookSavedMsg(`✅ Connected! Auto-restored ${res.patientsCount} patients and ${res.visitsCount} visits.`);
      fetchStats();
      fetchPatients();
      fetchTodayVisits();
      fetchEnquiries();
    } catch (err) {
      setWebhookSavedMsg(`⚠️ Webhook saved! (${err.message})`);
    } finally {
      setRestoreLoading(false);
      setTimeout(() => setWebhookSavedMsg(""), 6000);
    }
  };

  // Note: buildReceiptPDF and downloadReceiptPDF are imported from ./receiptUtils

  const handleDownloadPDF = (receipt) => {
    if (!receipt || !receipt.patient || !receipt.visit) return;
    const doc = buildReceiptPDF(receipt);
    const fileName = `Vindhy_Receipt_${receipt.patient.name.replace(/\s+/g, "_")}_${receipt.patient.patientId}_Visit${receipt.visit.visitNumber || 1}.pdf`;
    doc.save(fileName);
    setShareFeedback(`✅ PDF Receipt downloaded successfully as "${fileName}"`);
  };

  const handleViewPDF = (receipt) => {
    if (!receipt || !receipt.patient || !receipt.visit) return;
    const doc = buildReceiptPDF(receipt);
    const pdfBlob = doc.output("blob");
    const blobUrl = URL.createObjectURL(pdfBlob);
    window.open(blobUrl, "_blank");
  };

  // Direct WhatsApp PDF & Prescription Sharing Workflow
  const handleWhatsAppDirectShare = async (receipt) => {
    if (!receipt || !receipt.patient || !receipt.visit) return;
    const { patient, visit } = receipt;
    let cleanDigits = String(patient.phone || "").replace(/\D/g, "");
    if (cleanDigits.startsWith("0")) cleanDigits = cleanDigits.substring(1);
    const patientPhone = cleanDigits.startsWith("91") && cleanDigits.length > 10 ? cleanDigits : `91${cleanDigits}`;
    const fileName = `Vindhy_Receipt_${patient.name.replace(/\s+/g, "_")}_${patient.patientId}_Visit${visit.visitNumber || 1}.pdf`;
    const doc = buildReceiptPDF(receipt);
    const pdfBlob = doc.output("blob");

    const followUpSummary = visit.followUpDate
      ? `${visit.followUpDate}${visit.followUpTime ? ` (${visit.followUpTime})` : ""}`
      : "None Required (Only Today Consultation Completed / SOS)";

    const cleanFeeDisplay = `₹${String(visit.fee || "200").replace(/[^0-9]/g, "")}`;

    // Clean, highly professional WhatsApp receipt message
    const receiptSummary =
      `🏥 *VINDHY PHYSIOTHERAPY & REHAB CENTER*
*Official Patient Consultation & Clinical Receipt*
--------------------------------------------
👤 *Patient Name:* ${patient.name}
🆔 *Patient ID:* ${patient.patientId}
📅 *Visit Date & Time:* ${cleanDateOnly(visit.date)}${cleanTimeOnly(visit.time) ? ` (${cleanTimeOnly(visit.time)})` : ""}
🩺 *Reason / Diagnosis:* ${visit.diagnosis || visit.reason || "Physiotherapy Rehabilitation"}
💊 *Treatment Done:* ${visit.treatmentNotes || "Comprehensive physical evaluation & exercise guidance"}
💰 *Consultation Fee:* ${cleanFeeDisplay} (Paid & Settled)
🗓️ *Next Follow-up:* ${followUpSummary}
--------------------------------------------
👨‍⚕️ *Consultant:* Dr. Satyam Vishwakarma
📍 *Clinic Address:* Atal Chauraha (Amravati), Vindhyachal, Mirzapur (U.P.)
📞 *Helpline:* +91 9793093316 | WhatsApp: +91 9793093316
--------------------------------------------
📄 *Official Digital Clinical Receipt*
_(Saved in patient clinic records)_`;

    // 1. Directly open WhatsApp synchronously within click handler (prevents mobile popup blocker)
    const whatsappUrl = `https://api.whatsapp.com/send?phone=${patientPhone}&text=${encodeURIComponent(receiptSummary)}`;
    window.open(whatsappUrl, "_blank", "noopener,noreferrer");

    setShareFeedback(`✅ Opening WhatsApp chat for ${patient.name} (+91 ${patient.phone}) & downloading PDF...`);

    // 2. Download official PDF document & copy text summary
    try {
      doc.save(fileName);
    } catch (e) {
      console.log("PDF download:", e);
    }

    try {
      navigator.clipboard?.writeText(receiptSummary).catch(() => { });
    } catch (e) { }
  };

  const handleCopyPhoneNumber = async (phone) => {
    if (!phone) return;
    let cleanDigits = String(phone).replace(/\D/g, "");
    if (cleanDigits.startsWith("0")) cleanDigits = cleanDigits.substring(1);
    const formatted = cleanDigits.startsWith("91") && cleanDigits.length > 10 ? cleanDigits : `91${cleanDigits}`;
    try {
      await navigator.clipboard.writeText(formatted);
      setShareFeedback(`✅ Phone number +${formatted} copied to clipboard!`);
    } catch {
      setShareFeedback(`Phone: +${formatted}`);
    }
    setTimeout(() => setShareFeedback(""), 3500);
  };

  const executeDeletePatient = async (patientId, patientName) => {
    const targetPatientObj = patients.find((p) => p.patientId === patientId) || (selectedPatient && selectedPatient.patientId === patientId ? selectedPatient : { patientId });
    try {
      // Immediately remove from all React UI collections
      setPatients((prev) => prev.filter((p) => p.patientId !== patientId));
      setTodayVisits((prev) => prev.filter((v) => v.patientId !== patientId && !doesVisitBelongToPatient(v, targetPatientObj)));
      setAllVisits((prev) => prev.filter((v) => v.patientId !== patientId && !doesVisitBelongToPatient(v, targetPatientObj)));
      setReviewQueue((prev) => prev.filter((q) => q.patientId !== patientId));
      if (selectedPatient && selectedPatient.patientId === patientId) {
        setSelectedPatient(null);
      }

      await api.deletePatient(patientId);

      // Refresh counts cleanly in background (UI collections above were already purged instantly)
      fetchStats();
      fetchPatients();
      fetchTodayVisits();
      fetchAllVisits();
      setLeadActionToast(`🗑️ Patient "${patientName}" (${patientId}) permanently deleted from app & Google Sheet.`);
      setShareFeedback(`🗑️ Patient "${patientName}" (${patientId}) permanently deleted.`);
      setTimeout(() => { setShareFeedback(""); setLeadActionToast(""); }, 4500);
    } catch (err) {
      fetchPatients();
      setLeadActionToast(`❌ Could not delete patient: ${err.message}`);
      setTimeout(() => setLeadActionToast(""), 4500);
    }
  };

  const handleDeletePatient = (patientId, patientName) => {
    if (!patientId) return;
    setConfirmActionModal({
      type: "delete",
      title: "🗑️ Permanently Delete Patient?",
      message: `Are you sure you want to PERMANENTLY delete patient "${patientName || "Patient"}" (${patientId}) and all associated visits/receipts from the app and Google Sheet?\n\nThis action cannot be undone.`,
      confirmLabel: "🗑️ Yes, Delete Permanently",
      confirmColor: "linear-gradient(135deg, #ef4444, #dc2626)",
      onConfirm: () => executeDeletePatient(patientId, patientName || "Patient")
    });
  };

  const handleExportCSV = (type = "visits") => {
    api.exportCSV(type);
  };

  // ==========================================
  // RENDER: LOGIN VIEW (FORCED DARK THEME)
  // ==========================================
  if (!token) {
    return (
      <div className="doctor-portal-modal-overlay doctor-login-forced-dark" data-theme="dark">
        <div className="doctor-login-card doctor-login-card-dark" data-theme="dark">
          <div className="login-header">
            <img
              src={CLINIC_LOGO_B64 || "/vindhy-receipt-logo.png"}
              alt="Vindhy Physiotherapy & Rehab Center"
              className="login-logo-img prominent-landing-logo"
            />
            <h2>Doctor Portal Login</h2>
            <p>Authorized access for Dr. Satyam Vishwakarma</p>
          </div>

          <form onSubmit={handleLogin} className="login-form">
            {authError && <div className="auth-alert error">{authError}</div>}

            <label>
              Authorized Email
              <input
                type="email"
                required
                value={loginForm.email}
                onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                placeholder="shivamupsc8@gmail.com"
                autoComplete="username"
              />
            </label>

            <label>
              Password
              <input
                type="password"
                required
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                placeholder="Enter doctor password"
                autoComplete="current-password"
              />
            </label>

            <div className="login-links">
              <button
                type="button"
                className="text-link-btn"
                onClick={() => setShowForgotModal(true)}
              >
                Forgot Password?
              </button>
            </div>

            <button type="submit" className="primary-btn full-btn" disabled={authLoading}>
              {authLoading ? "Authenticating Doctor..." : "Login to Doctor Portal"}
            </button>

            <button type="button" className="secondary-btn full-btn close-modal-btn" onClick={onClose}>
              Back to Website
            </button>
          </form>

          {showForgotModal && (
            <div className="inner-modal-overlay doctor-inner-modal-overlay" data-theme="dark">
              <div className="inner-modal-card doctor-inner-modal-dark" data-theme="dark">
                <h3>Reset Doctor Password</h3>
                <p>Verify authorized doctor email to generate a secure reset token.</p>

                <form onSubmit={handleForgotSubmit}>
                  <label>
                    Authorized Email
                    <input
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      required
                    />
                  </label>
                  <button type="submit" className="primary-btn full-btn">Generate Reset Token</button>
                </form>

                {forgotStatus.message && (
                  <div className={`status-box ${forgotStatus.isError ? "error" : "success"}`}>
                    {forgotStatus.message}
                    {forgotStatus.token && (
                      <div className="token-display">
                        <strong>Token:</strong> <code>{forgotStatus.token}</code>
                      </div>
                    )}
                  </div>
                )}

                {forgotStatus.token && (
                  <form onSubmit={handleResetSubmit} className="reset-confirm-form">
                    <label>
                      Reset Token
                      <input
                        type="text"
                        value={resetTokenInput}
                        onChange={(e) => setResetTokenInput(e.target.value)}
                        required
                      />
                    </label>
                    <label>
                      New Password (min 6 chars)
                      <input
                        type="password"
                        value={newPasswordInput}
                        onChange={(e) => setNewPasswordInput(e.target.value)}
                        required
                        minLength={6}
                      />
                    </label>
                    <button type="submit" className="primary-btn full-btn">Confirm New Password</button>
                  </form>
                )}

                <button
                  type="button"
                  className="secondary-btn full-btn"
                  style={{ marginTop: "10px" }}
                  onClick={() => setShowForgotModal(false)}
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // RENDER: DOCTOR DASHBOARD & CLINIC MANAGEMENT
  // ==========================================
  return (
    <div className="doctor-portal-fullscreen">
      <header className="doctor-navbar">
        <div className="doctor-nav-top-row">
          <div className="doctor-nav-brand">
            <img
              src={CLINIC_LOGO_B64 || "/vindhy-logo.png"}
              alt="Vindhy Physiotherapy & Rehab Center"
              className="doctor-nav-logo doctor-nav-logo-desktop"
            />
            <img
              src={CLINIC_LOGO_B64 || "/vindhy-logo-light.png"}
              alt="Vindhy Physiotherapy & Rehab Center"
              className="doctor-nav-logo doctor-nav-logo-mobile"
            />
            <div className="doctor-brand-text">
              <strong>Dr. Satyam Vishwakarma</strong>
              <span>Consultant Physiotherapist (D.P.T., B.P.T.)</span>
            </div>
          </div>

          <div className="doctor-nav-actions">
            {(() => {
              const isInstalledApp = typeof window !== "undefined" && (
                window.matchMedia("(display-mode: standalone)").matches ||
                window.navigator.standalone === true ||
                localStorage.getItem("vindhy_app_installed") === "true"
              );
              const isMobileScreen = typeof window !== "undefined" && (
                /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) || window.innerWidth <= 768
              );
              if (!isMobileScreen || isInstalledApp) return null;
              return (
                <button
                  className="download-app-icon-btn doctor-download-icon-btn"
                  onClick={() => {
                    if (window.deferredPWAInstallPrompt) {
                      window.deferredPWAInstallPrompt.prompt();
                    } else {
                      alert("To install the Vindhy Physiotherapy App on your phone, tap your browser's menu (⋮ or Share icon) and select 'Add to Home Screen' or 'Install App'.");
                    }
                  }}
                  title="Download / Install App on Phone"
                  aria-label="Download App"
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                </button>
              );
            })()}
            <button
              type="button"
              className="doctor-notif-bell-btn"
              onClick={() => setShowDoctorNotifModal((prev) => !prev)}
              title="Notifications: Booking Leads & Patient Appointment Requests"
              style={{
                position: "relative",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: doctorNotifications.length > 0 ? "#fef3c7" : "#f1f5f9",
                border: doctorNotifications.length > 0 ? "1.5px solid #f59e0b" : "1.5px solid #cbd5e1",
                color: doctorNotifications.length > 0 ? "#92400e" : "#334155",
                padding: "6px 11px",
                borderRadius: "10px",
                fontSize: "12px",
                fontWeight: "800",
                cursor: "pointer"
              }}
            >
              <span style={{ fontSize: "14px", lineHeight: 1 }}>🔔</span>
              <span>Alerts</span>
              {doctorNotifications.length > 0 && (
                <span style={{
                  background: "#ef4444",
                  color: "#ffffff",
                  borderRadius: "999px",
                  minWidth: "18px",
                  height: "18px",
                  padding: "0 5px",
                  fontSize: "11px",
                  fontWeight: "900",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  {doctorNotifications.length}
                </span>
              )}
            </button>
            <button
              className={`doctor-refresh-btn vindhy-refresh-btn ${isDoctorRefreshing ? "is-syncing" : ""} ${doctorRefreshDone ? "is-refresh-done" : ""}`}
              onClick={handleDoctorFullRefresh}
              disabled={isDoctorRefreshing}
              title="Refresh clinic data directly from Google Sheets"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: doctorRefreshDone
                  ? "linear-gradient(135deg, #10b981 0%, #059669 100%)"
                  : isDoctorRefreshing
                    ? "rgba(46, 108, 246, 0.16)"
                    : "rgba(46, 108, 246, 0.12)",
                border: doctorRefreshDone ? "1.5px solid #10b981" : "1.5px solid rgba(46, 108, 246, 0.45)",
                color: doctorRefreshDone ? "#ffffff" : "#1D56E0",
                padding: "6px 12px",
                borderRadius: "10px",
                fontSize: "12px",
                fontWeight: "800",
                cursor: isDoctorRefreshing ? "wait" : "pointer",
                transition: "all 0.2s ease",
                boxShadow: doctorRefreshDone ? "0 4px 14px rgba(16, 185, 129, 0.35)" : "none"
              }}
            >
              <RefreshCircleIcon syncing={isDoctorRefreshing} done={doctorRefreshDone} size={15} />
              <span>{isDoctorRefreshing ? "Syncing..." : (doctorRefreshDone ? "Synced!" : "Refresh")}</span>
            </button>
            <button className="logout-btn" onClick={handleLogout} title="Logout">
              Logout
            </button>
            <button className="close-portal-btn" onClick={onClose} title="Return to public website">
              ✕ Exit
            </button>
          </div>
        </div>

        <nav className="doctor-nav-tabs">
          <button className={activeTab === "dashboard" ? "active" : ""} onClick={() => selectDoctorTab("dashboard")}>
            <span className="nav-tab-desktop">🏠 1. Dashboard</span>
            <span className="nav-tab-mobile">🏠 Dashboard</span>
          </button>
          <button className={activeTab === "new-patient" ? "active" : ""} onClick={() => selectDoctorTab("new-patient")}>
            <span className="nav-tab-desktop">➕ 2. Intake Patient</span>
            <span className="nav-tab-mobile">➕ Intake</span>
          </button>
          <button className={activeTab === "waiting" ? "active" : ""} onClick={() => selectDoctorTab("waiting")}>
            <span className="nav-tab-desktop">⏳ 3. Waiting Queue</span>
            <span className="nav-tab-mobile">⏳ Waiting</span>
            {patients.filter(p => !isDummyPatient(p) && isWaitingPatient(p)).length > 0 && (
              <span className="enq-badge" style={{ background: "#f59e0b" }}>
                {patients.filter(p => !isDummyPatient(p) && isWaitingPatient(p)).length}
              </span>
            )}
          </button>
          <button className={activeTab === "patients" ? "active" : ""} onClick={() => { selectDoctorTab("patients"); fetchPatients(); }}>
            <span className="nav-tab-desktop">👥 4. Enrolled Patients ({patients.filter(p => !isDummyPatient(p) && isEnrolledPatient(p)).length})</span>
            <span className="nav-tab-mobile">👥 Enrolled ({patients.filter(p => !isDummyPatient(p) && isEnrolledPatient(p)).length})</span>
          </button>
          <button className={activeTab === "today" ? "active" : ""} onClick={() => { selectDoctorTab("today"); fetchTodayVisits(); }}>
            <span className="nav-tab-desktop">📅 5. Today's Visits ({todayVisits.length})</span>
            <span className="nav-tab-mobile">📅 Today ({todayVisits.length})</span>
          </button>
          <button className={activeTab === "enquiries" ? "active" : ""} onClick={() => { selectDoctorTab("enquiries"); fetchEnquiries(true); }}>
            <span className="nav-tab-desktop">📩 6. Online Bookings</span>
            <span className="nav-tab-mobile">📩 Bookings</span>
            {enquiries.filter(e => isWebsiteConsultationLead(e) && e.status !== "Hidden" && e.status !== "Hidden / Spam" && e.status !== "Completed" && !isEnquiryEnrolled(e)).length > 0 && (
              <span className="enq-badge">
                {enquiries.filter(e => isWebsiteConsultationLead(e) && e.status !== "Hidden" && e.status !== "Hidden / Spam" && e.status !== "Completed" && !isEnquiryEnrolled(e)).length}
              </span>
            )}
          </button>
          <button className={activeTab === "followups" ? "active" : ""} onClick={() => { selectDoctorTab("followups"); fetchPatients(); fetchAllVisits(); fetchTodayVisits(); fetchEnquiries(); }}>
            <span className="nav-tab-desktop">🔔 7. Due Follow-Ups ({todayExpectedList.length})</span>
            <span className="nav-tab-mobile">🔔 Follow-Ups ({todayExpectedList.length})</span>
            {todayExpectedList.length > 0 && <span className="enq-badge" style={{ background: "#ea580c" }}>{todayExpectedList.length}</span>}
          </button>
        </nav>
      </header>

      {doctorInfo?.isTemporaryPassword && (
        <div className="temp-password-banner">
          ⚠️ <strong>Security Notice:</strong> You are using the temporary password. Please set your private password in Settings.
          <button onClick={() => setActiveTab("settings")}>Change Password</button>
        </div>
      )}



      <main className="doctor-main-content">

        {/* ================= 1. DASHBOARD VIEW ================= */}
        {activeTab === "dashboard" && (
          <div className="dashboard-view mobile-app-home-view">
            {/* Mobile App Doctor Greeting with Sleek Control Dock */}
            <div className="mobile-app-greeting-card doctor-greeting" style={{ position: "relative" }}>
              {/* Sleek Pill Control Bar: Unlocked Status + Refresh + Lock (Mobile Hero Only) */}
              <div className="mobile-hero-controls-dock" style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                marginBottom: "8px",
                padding: "5px 8px",
                background: "rgba(30, 58, 95, 0.42)",
                border: "1px solid rgba(147, 197, 253, 0.35)",
                borderRadius: "14px"
              }}>
                <button
                  type="button"
                  onClick={() => setShowDoctorNotifModal(true)}
                  title="Notifications: Booking Leads & Patient Appointments"
                  aria-label="Doctor Notifications"
                  style={{
                    position: "relative",
                    background: doctorNotifications.length > 0
                      ? "rgba(245, 158, 11, 0.25)"
                      : "rgba(255, 255, 255, 0.14)",
                    border: doctorNotifications.length > 0
                      ? "1.5px solid #fbbf24"
                      : "1px solid rgba(255, 255, 255, 0.3)",
                    color: "#ffffff",
                    borderRadius: "10px",
                    padding: "5px 11px",
                    minHeight: "30px",
                    fontSize: "12px",
                    fontWeight: "800",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px"
                  }}
                >
                  <span style={{ fontSize: "14px", lineHeight: 1 }}>🔔</span>
                  <span>{doctorNotifications.length > 0 ? `${doctorNotifications.length} New` : "Alerts"}</span>
                </button>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <button
                    type="button"
                    className={`vindhy-refresh-btn ${isDoctorRefreshing ? "is-syncing" : ""} ${doctorRefreshDone ? "is-refresh-done" : ""}`}
                    onClick={handleDoctorFullRefresh}
                    disabled={isDoctorRefreshing}
                    style={{
                      background: doctorRefreshDone
                        ? "linear-gradient(135deg, #10b981 0%, #059669 100%)"
                        : "linear-gradient(135deg, #1E3A8A, #2563EB)",
                      color: "#ffffff",
                      border: doctorRefreshDone ? "1.5px solid #6EE7B7" : "1px solid rgba(255,255,255,0.35)",
                      borderRadius: "10px",
                      padding: "5px 12px",
                      minHeight: "30px",
                      fontSize: "11.5px",
                      fontWeight: "800",
                      cursor: isDoctorRefreshing ? "wait" : "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      boxShadow: doctorRefreshDone ? "0 4px 14px rgba(16, 185, 129, 0.42)" : "0 2px 8px rgba(2, 132, 199, 0.35)"
                    }}
                    title="Fast sync clinic records & check app updates"
                  >
                    <RefreshCircleIcon syncing={isDoctorRefreshing} done={doctorRefreshDone} size={14} />
                    <span>{isDoctorRefreshing ? "Syncing..." : (doctorRefreshDone ? "Synced!" : "Refresh")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    style={{
                      background: "#ef4444",
                      color: "#ffffff",
                      border: "1px solid #dc2626",
                      borderRadius: "10px",
                      padding: "5px 10px",
                      minHeight: "30px",
                      fontSize: "11.5px",
                      fontWeight: "800",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      boxShadow: "0 2px 8px rgba(239, 68, 68, 0.3)"
                    }}
                    title="Manually lock Doctor Portal"
                  >
                    <span>🔒</span>
                    <span>Lock</span>
                  </button>
                </div>
              </div>

              <div className="mobile-hero-brand">
                <img
                  src={CLINIC_LOGO_B64}
                  alt="Vindhy Physiotherapy & Rehab Center"
                  className="mobile-hero-logo"
                />
              </div>

              <div className="greeting-text">
                <h1 className="greeting-title" style={{ color: "#ffffff", fontWeight: 900, marginTop: "2px" }}>
                  👋 Hello, Dr. Satyam!
                </h1>
                <p className="desktop-hero-sub" style={{ display: "none", margin: "4px 0 0 0", fontSize: "13px", color: "#a5f3fc", fontWeight: 600 }}>
                  Vindhy Physiotherapy &amp; Rehab Center • Vindhyachal, Mirzapur
                </p>
              </div>
              <div className="desktop-hero-live-stats" style={{ display: "none" }}>
                <span className="desktop-hero-stat-chip">
                  <strong>{patients.filter(p => isEnrolledPatient(p)).length}</strong> Enrolled
                </span>
                <span className="desktop-hero-stat-chip">
                  <strong>{todayVisits.length}</strong> Today's Visits
                </span>
                <span className="desktop-hero-stat-chip">
                  <strong>{todayExpectedList.length}</strong> Follow-Ups
                </span>
              </div>
            </div>

            {/* 6 Primary Live-Count Cards Grid */}
            <div className="mobile-app-grid-6">
              <div className="mobile-app-card" onClick={() => selectDoctorTab("new-patient")}>
                <div className="card-icon-bubble blue">➕</div>
                <strong className="card-title">Intake Patient</strong>
                <span className="card-caption">New Registration</span>
              </div>

              <div className="mobile-app-card" onClick={() => selectDoctorTab("waiting")}>
                <div className="card-icon-bubble amber">⏳</div>
                <strong className="card-title">Waiting Queue</strong>
                <span className="card-count-badge amber">
                  {patients.filter(p => isWaitingPatient(p)).length} Waiting
                </span>
              </div>

              <div className="mobile-app-card" onClick={() => { selectDoctorTab("patients"); fetchPatients(); }}>
                <div className="card-icon-bubble teal">👥</div>
                <strong className="card-title">Enrolled Patients</strong>
                <span className="card-count-badge teal">
                  {patients.filter(p => isEnrolledPatient(p)).length} Patients
                </span>
              </div>

              <div className="mobile-app-card" onClick={() => { selectDoctorTab("today"); fetchTodayVisits(); }}>
                <div className="card-icon-bubble green">📅</div>
                <strong className="card-title">Today's Visits</strong>
                <span className="card-count-badge green">{todayVisits.length} Today</span>
              </div>

              <div className="mobile-app-card" onClick={() => { selectDoctorTab("enquiries"); fetchEnquiries(true); }}>
                <div className="card-icon-bubble purple">📩</div>
                <strong className="card-title">Online Bookings</strong>
                <span className="card-count-badge purple">
                  {enquiries.filter(e => isWebsiteConsultationLead(e) && e.status !== "Hidden" && e.status !== "Hidden / Spam" && e.status !== "Completed" && !isEnquiryEnrolled(e)).length} Leads
                </span>
              </div>

              <div className="mobile-app-card" onClick={() => { selectDoctorTab("followups"); fetchPatients(); fetchAllVisits(); fetchTodayVisits(); fetchEnquiries(); }}>
                <div className="card-icon-bubble orange">🔔</div>
                <strong className="card-title">Today's Follow-Ups</strong>
                <span className="card-count-badge orange" style={{ fontSize: "11px", fontWeight: "800", padding: "2px 8px" }}>
                  {todayExpectedList.length} Due
                </span>
              </div>
            </div>

            {/* Split view: Today's Queue & Recent Patients */}
            <div className="dashboard-split desktop-only-widget">
              <div className="dash-panel today-queue-compact-card">
                <div className="panel-header">
                  <div>
                    <h3 style={{ margin: 0, fontSize: "15px", fontWeight: "700" }}>Today's Patient Queue</h3>
                    <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{todayVisits.length} visits registered today</span>
                  </div>
                  <button className="text-link-btn" onClick={() => { setActiveTab("today"); fetchTodayVisits(); }}>View All →</button>
                </div>
                <div className="today-visits-list">
                  {todayVisits.slice(0, 4).map(v => (
                    <div className="today-visit-item" key={v.visitId} onClick={() => openPatientProfile(v.patientId)}>
                      <div className="visit-time-box">{cleanTimeOnly(v.time) || "Today"}</div>
                      <div className="visit-item-info">
                        <strong>{v.patientName}</strong> <span className="text-muted">({v.patientId})</span>
                        <p>{v.reason} • Visit #{v.visitNumber}</p>
                      </div>
                      <span className={`visit-badge ${v.status === "Completed" ? "green" : "orange"}`}>
                        {v.status || "Completed"}
                      </span>
                    </div>
                  ))}
                  {todayVisits.length === 0 && (
                    <p className="empty-state" style={{ padding: "16px 0", textAlign: "center" }}>No visits recorded for today yet.</p>
                  )}
                </div>
              </div>

              <div className="dash-panel">
                <div className="panel-header">
                  <div>
                    <h3 style={{ margin: 0, fontSize: "15px", fontWeight: "700" }}>Recent Patients</h3>
                    <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{patients.filter(p => isEnrolledPatient(p)).length} total enrolled</span>
                  </div>
                  <button className="text-link-btn" onClick={() => { setActiveTab("patients"); fetchPatients(); }}>View All →</button>
                </div>
                <div className="table-responsive">
                  <table className="doctor-table">
                    <thead>
                      <tr>
                        <th>Patient ID</th>
                        <th>Name</th>
                        <th>Phone</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {patients.filter(p => isEnrolledPatient(p)).slice(0, 5).map(p => (
                        <tr key={p.patientId}>
                          <td><span className="patient-id-badge">{p.patientId}</span></td>
                          <td><strong>{p.name}</strong> ({p.age}y/{p.gender?.[0] || ""})</td>
                          <td style={{ whiteSpace: "nowrap" }}>+91 {p.phone}</td>
                          <td>
                            <button className="table-action-btn" onClick={() => openPatientProfile(p.patientId)}>Profile & Records</button>
                          </td>
                        </tr>
                      ))}
                      {patients.filter(p => isEnrolledPatient(p)).length === 0 && (
                        <tr>
                          <td colSpan="4" className="empty-cell">No enrolled patients yet. Consult patients from Waiting Queue to build clinical records.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= 1. PATIENT INTAKE (STEP 1) ================= */}
        {activeTab === "new-patient" && (
          <div className="enroll-view">
            <div className="section-header-row">
              <div>
                <h2 style={{ color: "#ffffff", fontWeight: "800", fontSize: "20px", margin: 0, textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>Step 1: Patient Intake &amp; Registration</h2>
              </div>
            </div>

            {enrollError && (
              <div className="auth-alert error" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                <span>{enrollError}</span>
                {duplicateExistingPatient && (
                  <button
                    type="button"
                    className="primary-btn"
                    style={{ padding: "6px 14px", fontSize: "12.5px", borderRadius: "8px", fontWeight: "800" }}
                    onClick={() => openPatientProfile(duplicateExistingPatient.patientId)}
                  >
                    Open Existing Profile ({duplicateExistingPatient.patientId}) ➔
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleEnrollPatient} className="enroll-form-card">
              <h3 className="form-section-title">1. Patient Personal & Contact Information</h3>
              <div className="form-row-3">
                <label>
                  Full Name *
                  <input
                    type="text"
                    required
                    value={newPatientForm.name}
                    onChange={(e) => setNewPatientForm({ ...newPatientForm, name: e.target.value })}
                    placeholder="e.g. Ramesh Kumar"
                  />
                </label>
                <label>
                  Age (Years) *
                  <input
                    type="number"
                    required
                    value={newPatientForm.age}
                    onChange={(e) => setNewPatientForm({ ...newPatientForm, age: e.target.value })}
                    placeholder="e.g. 45"
                  />
                </label>
                <label>
                  Gender *
                  <select
                    value={newPatientForm.gender}
                    onChange={(e) => setNewPatientForm({ ...newPatientForm, gender: e.target.value })}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
              </div>

              <div className="form-row-3">
                <label>
                  Primary Phone Number (10 Digits) *
                  <div className="phone-prefix-input">
                    <span>+91</span>
                    <input
                      type="tel"
                      required
                      maxLength="10"
                      value={newPatientForm.phone}
                      onChange={(e) => {
                        setEnrollError("");
                        setDuplicateExistingPatient(null);
                        setNewPatientForm({ ...newPatientForm, phone: e.target.value });
                      }}
                      placeholder="9876543210"
                    />
                  </div>
                  {(() => {
                    const typedPh = String(newPatientForm.phone || "").replace(/\D/g, "").slice(-10);
                    if (typedPh.length !== 10) return null;
                    const dupPt = patients.find(p => String(p.phone || "").replace(/\D/g, "").slice(-10) === typedPh);
                    if (!dupPt) return null;
                    return (
                      <div style={{ marginTop: "6px", padding: "6px 10px", background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: "8px", fontSize: "12px", color: "#b91c1c", fontWeight: "700", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span>⚠️ Already registered: {dupPt.name} ({dupPt.patientId})</span>
                        <button
                          type="button"
                          onClick={() => openPatientProfile(dupPt.patientId)}
                          style={{ background: "#dc2626", color: "#fff", border: "none", borderRadius: "6px", padding: "3px 8px", fontSize: "11px", fontWeight: "800", cursor: "pointer" }}
                        >
                          Open Profile ➔
                        </button>
                      </div>
                    );
                  })()}
                </label>
                <label>
                  Alternate Phone (Optional)
                  <div className="phone-prefix-input">
                    <span>+91</span>
                    <input
                      type="tel"
                      maxLength="10"
                      value={newPatientForm.altPhone}
                      onChange={(e) => setNewPatientForm({ ...newPatientForm, altPhone: e.target.value })}
                      placeholder="Alternate phone"
                    />
                  </div>
                </label>
                <label>
                  Emergency Contact (Optional)
                  <input
                    type="text"
                    value={newPatientForm.emergencyContact}
                    onChange={(e) => setNewPatientForm({ ...newPatientForm, emergencyContact: e.target.value })}
                    placeholder="Relation & Phone"
                  />
                </label>
              </div>

              <div className="form-row-2">
                <label>
                  Address / City
                  <input
                    type="text"
                    value={newPatientForm.address}
                    onChange={(e) => setNewPatientForm({ ...newPatientForm, address: e.target.value })}
                    placeholder="e.g. Amravati Chauraha, Vindhyachal"
                  />
                </label>
                <label>
                  Referred By
                  <select
                    value={newPatientForm.referredBySelect || "Self / Walk-in"}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewPatientForm({
                        ...newPatientForm,
                        referredBySelect: val,
                        referredBy: val === "Custom" ? "" : val
                      });
                    }}
                  >
                    <option value="Self / Walk-in">Self / Walk-in</option>
                    <option value="Friend / Relative Referral">Friend / Relative Referral</option>
                    <option value="Old Patient Reference">Old Patient Reference</option>
                    <option value="Hospital / Clinic Reference">Hospital / Clinic Reference</option>
                    <option value="Google / Social Media / Online">Google / Social Media / Online</option>
                    <option value="Custom">✏️ Other / Custom Referrer...</option>
                  </select>
                </label>
              </div>

              {newPatientForm.referredBySelect === "Custom" && (
                <div className="form-row-1" style={{ marginTop: "8px" }}>
                  <label>
                    Type Referrer / Doctor Name
                    <input
                      type="text"
                      required
                      value={newPatientForm.referredBy}
                      onChange={(e) => setNewPatientForm({ ...newPatientForm, referredBy: e.target.value })}
                      placeholder="Enter referrer name (doctor, hospital, relative, etc.)"
                    />
                  </label>
                </div>
              )}

              <h3 className="form-section-title" style={{ marginTop: "24px" }}>2. Problem, Symptoms & History</h3>
              <div className="form-row-3">
                <label>
                  First Time Visiting Clinic? *
                  <select
                    value={newPatientForm.isFirstTime}
                    onChange={(e) => setNewPatientForm({ ...newPatientForm, isFirstTime: e.target.value })}
                  >
                    <option value="Yes">Yes (First Time Patient)</option>
                    <option value="No">No (Returning Patient)</option>
                  </select>
                </label>

                <label>
                  Primary Problem / Pain Area *
                  <select
                    value={newPatientForm.reasonForVisitSelect || newPatientForm.reasonForVisit}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewPatientForm({
                        ...newPatientForm,
                        reasonForVisitSelect: val,
                        reasonForVisit: val === "Custom" ? "" : val
                      });
                    }}
                  >
                    <optgroup label="Spine & Lower Back">
                      <option value="Spine & Back Pain">Spine & Lower Back Pain (L4-L5 / Disc Bulge)</option>
                      <option value="Sciatica & Nerve Pain">Sciatica & Shooting Leg Nerve Pain</option>
                      <option value="Ankylosing Spondylitis">Ankylosing Spondylitis (Stiff Spine)</option>
                      <option value="Spinal Canal Stenosis">Spinal Canal Stenosis / Spondylolisthesis</option>
                    </optgroup>
                    <optgroup label="Neck, Shoulder & Upper Limb">
                      <option value="Neck & Cervical Spondylosis">Neck & Cervical Spondylosis (Radiculopathy)</option>
                      <option value="Frozen Shoulder">Frozen Shoulder (Adhesive Capsulitis)</option>
                      <option value="Tennis Elbow">Tennis Elbow / Golfer's Elbow</option>
                      <option value="Carpal Tunnel Syndrome">Carpal Tunnel Syndrome / Wrist Pain</option>
                    </optgroup>
                    <optgroup label="Knee, Hip & Lower Limb">
                      <option value="Knee & Joint Arthritis">Knee Osteoarthritis & Joint Arthritis</option>
                      <option value="Heel Pain / Plantar Fasciitis">Heel Pain / Plantar Fasciitis / Calcaneal Spur</option>
                      <option value="Hip Joint Pain">Hip Joint Pain / Avascular Necrosis (AVN)</option>
                      <option value="Ankle Sprain & Ligament Injury">Ankle Sprain & Ligament Injury</option>
                    </optgroup>
                    <optgroup label="Neurological & Paralysis">
                      <option value="Neuro Rehabilitation">Neuro Rehabilitation (Spinal / Brain)</option>
                      <option value="Paralysis Rehabilitation">Paralysis & Hemiplegia Rehabilitation</option>
                      <option value="Stroke Recovery">Stroke Recovery & Motor Re-education</option>
                      <option value="Bell's Palsy / Facial Palsy">Bell's Palsy / Facial Nerve Paralysis</option>
                      <option value="CP (Child) Therapy">CP (Child) Therapy / Cerebral Palsy</option>
                    </optgroup>
                    <optgroup label="Specialized Care & Rehabilitation">
                      <option value="Cup Therapy">Cup Therapy (Hijama / Dry & Wet Cupping)</option>
                      <option value="Sports Injury Rehab">Sports Injury Rehab (ACL / Meniscus)</option>
                      <option value="Post-Surgical Rehab">Post-Surgical Rehab & Fracture Stiffness</option>
                      <option value="Muscle Spasm & Trigger Points">Muscle Spasm & Myofascial Trigger Points</option>
                      <option value="Posture Correction">Posture Correction & Ergonomic Strain</option>
                      <option value="General Physiotherapy">General Physiotherapy & Pain Relief</option>
                    </optgroup>
                    <option value="Custom">✏️ Other / Custom Problem...</option>
                  </select>
                </label>

                <label>
                  How Long / How Many Times Occurred? *
                  <select
                    value={newPatientForm.durationSelect || "1 to 2 Weeks"}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewPatientForm({
                        ...newPatientForm,
                        durationSelect: val,
                        duration: val === "Custom" ? "" : val
                      });
                    }}
                  >
                    <option value="Less than 1 Week (Acute)">Less than 1 Week (Acute)</option>
                    <option value="1 to 2 Weeks">1 to 2 Weeks</option>
                    <option value="2 to 4 Weeks (1 Month)">2 to 4 Weeks (1 Month)</option>
                    <option value="1 to 3 Months">1 to 3 Months</option>
                    <option value="3 to 6 Months (Sub-acute)">3 to 6 Months (Sub-acute)</option>
                    <option value="6 Months to 1 Year (Chronic)">6 Months to 1 Year (Chronic)</option>
                    <option value="More than 1 Year / Recurring">More than 1 Year / Recurring</option>
                    <option value="Happened 2-3 times earlier">Happened 2-3 times earlier</option>
                    <option value="Custom">✏️ Other / Custom Duration...</option>
                  </select>
                </label>
              </div>

              {newPatientForm.durationSelect === "Custom" && (
                <div className="form-row-1" style={{ marginTop: "8px" }}>
                  <label>
                    Type Custom Duration / Frequency *
                    <input
                      type="text"
                      required
                      value={newPatientForm.duration}
                      onChange={(e) => setNewPatientForm({ ...newPatientForm, duration: e.target.value })}
                      placeholder="e.g. Happened 3 times after gym / Chronic 2 years"
                    />
                  </label>
                </div>
              )}

              {newPatientForm.reasonForVisitSelect === "Custom" && (
                <div className="form-row-1" style={{ marginTop: "8px" }}>
                  <label>
                    Type Custom Problem / Pain Area *
                    <input
                      type="text"
                      required
                      value={newPatientForm.reasonForVisit}
                      onChange={(e) => setNewPatientForm({ ...newPatientForm, reasonForVisit: e.target.value })}
                      placeholder="e.g. Ankle Ligament Tear, Plantar Fasciitis, Tennis Elbow, Heel Spur..."
                    />
                  </label>
                </div>
              )}

              <div className="form-row-1" style={{ marginTop: "12px" }}>
                <TimePickerSelector
                  value={newPatientForm.visitTime || getNowTimeStr()}
                  onChange={(val) => setNewPatientForm({ ...newPatientForm, visitTime: val })}
                  label="Intake / Arrival Time *"
                  sublabel="(Choose below or auto-sync with live clock)"
                  allowLive={true}
                />
              </div>

              {/* Patient's Reported Symptoms with AI Translation Button */}
              <div className="form-row-1" style={{ marginTop: "16px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px", flexWrap: "wrap", gap: "8px" }}>
                  <label style={{ margin: 0, fontWeight: "700", color: "var(--heading)" }}>
                    Patient's Reported Symptoms & Complaints
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newPatientForm.complaint.trim()) {
                        alert("Please type something in Hindi or Hinglish first.");
                        return;
                      }
                      const translated = translateSymptomsToEnglish(newPatientForm.complaint);
                      setNewPatientForm({ ...newPatientForm, complaint: translated });
                    }}
                    disabled={!newPatientForm.complaint}
                    style={{
                      background: "linear-gradient(135deg, #8b5cf6, #6d28d9)",
                      color: "#ffffff",
                      border: "1px solid #a78bfa",
                      borderRadius: "6px",
                      padding: "6px 12px",
                      fontSize: "12px",
                      fontWeight: "700",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      boxShadow: "0 2px 8px rgba(139, 92, 246, 0.35)"
                    }}
                    title="Instant smart translation from Hindi/Hinglish to clinical English"
                  >
                    ✨ Convert Hindi / Hinglish ➔ English
                  </button>
                </div>
                <textarea
                  rows="3"
                  value={newPatientForm.complaint}
                  onChange={(e) => setNewPatientForm({ ...newPatientForm, complaint: e.target.value })}
                  placeholder="Type in Hindi (जैसे: कमर में दर्द है और पैर में झनझनाहट होती है), Hinglish (e.g. kamar dard chalne me dikkat), or English. Click 'Convert' to auto-translate into medical English."
                />
              </div>

              {/* Consultation & Therapy Fee Selection with 1-Tap Chips */}
              <div style={{
                background: "#f0fdf4",
                border: "1.5px solid #86efac",
                borderRadius: "12px",
                padding: "14px 16px",
                marginBottom: "16px"
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", flexWrap: "wrap", gap: "6px" }}>
                  <label style={{ margin: 0, color: "#065f46", fontWeight: "800", fontSize: "13.5px" }}>
                    💰 Intake Consultation / Session Fee (₹) <span style={{ color: "#e11d48" }}>*</span>
                  </label>
                  <span style={{ fontSize: "12px", color: "#047857", fontWeight: "700" }}>
                    Tap amount to select in 1 tap
                  </span>
                </div>
                <PaymentModeSlider
                  value={newPatientForm.paymentMode || "Cash"}
                  onChange={(mode) => setNewPatientForm({ ...newPatientForm, paymentMode: mode })}
                />
                <div style={{ display: "flex", gap: "8px", marginBottom: "10px", flexWrap: "wrap" }}>
                  {[
                    { val: "200", label: "₹200 (Default)" },
                    { val: "300", label: "₹300" },
                    { val: "500", label: "₹500" },
                    { val: "700", label: "₹700" },
                    { val: "1000", label: "₹1000" },
                    { val: "0", label: "₹0 (Pkg / Free)" }
                  ].map((chip) => {
                    const isSelected = String(newPatientForm.fee || "200") === chip.val;
                    return (
                      <button
                        key={chip.val}
                        type="button"
                        onClick={() => setNewPatientForm({ ...newPatientForm, fee: chip.val })}
                        style={{
                          padding: "8px 14px",
                          borderRadius: "8px",
                          fontSize: "13px",
                          fontWeight: "800",
                          cursor: "pointer",
                          border: isSelected ? "2px solid #047857" : "1.5px solid #94a3b8",
                          background: isSelected ? "#059669" : "#ffffff",
                          color: isSelected ? "#ffffff" : "#0f172a",
                          boxShadow: isSelected ? "0 3px 8px rgba(5, 150, 105, 0.4)" : "0 1px 2px rgba(0,0,0,0.05)",
                          transition: "all 0.15s ease"
                        }}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  maxWidth: "240px",
                  background: "#ffffff",
                  border: "2px solid #86efac",
                  borderRadius: "10px",
                  overflow: "hidden",
                  boxShadow: "0 2px 5px rgba(0,0,0,0.04)"
                }}>
                  <span style={{
                    padding: "9px 14px",
                    background: "#ecfdf5",
                    color: "#065f46",
                    fontWeight: "900",
                    fontSize: "17px",
                    borderRight: "1.5px solid #86efac",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    userSelect: "none"
                  }}>
                    ₹
                  </span>
                  <input
                    type="number"
                    required
                    min="0"
                    step="50"
                    value={String(newPatientForm.fee !== undefined ? newPatientForm.fee : "200").replace(/[^0-9]/g, "")}
                    onChange={(e) => setNewPatientForm({ ...newPatientForm, fee: e.target.value })}
                    placeholder="200"
                    style={{
                      flex: 1,
                      border: "none",
                      outline: "none",
                      padding: "9px 12px",
                      fontSize: "16px",
                      fontWeight: "800",
                      color: "#0f172a",
                      background: "transparent",
                      width: "100%",
                      minWidth: 0
                    }}
                  />
                </div>
              </div>

              <div className="form-actions-bar">
                <button type="submit" className="primary-btn" disabled={enrollLoading} style={{ minHeight: "46px", fontSize: "14px", fontWeight: "700" }}>
                  {enrollLoading ? "Enrolling Patient..." : "📥 Save & Add Patient to Waiting Queue"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ================= 2. WAITING QUEUE / DOCTOR CONSULTATION ROOM ================= */}
        {activeTab === "waiting" && (() => {
          const allWaitingList = patients.filter(p => !isDummyPatient(p) && isWaitingPatient(p));
          const wq = waitingSearchQuery.trim().toLowerCase();
          const filteredWaitingList = (allWaitingList.length > 5 && wq)
            ? allWaitingList.filter(p =>
              (p.name || "").toLowerCase().includes(wq) ||
              (p.patientId || "").toLowerCase().includes(wq) ||
              (p.phone || "").includes(wq) ||
              (p.firstVisitReason || "").toLowerCase().includes(wq)
            )
            : allWaitingList;

          return (
            <div className="waiting-queue-view">
              <div className="section-header-row">
                <div>
                  <h2 style={{ color: "#ffffff", fontWeight: "800", fontSize: "20px", margin: 0, textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>
                    ⏳ Clinic Waiting Room ({allWaitingList.length})
                  </h2>
                </div>
                <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className={`secondary-btn vindhy-refresh-btn ${isDoctorRefreshing ? "is-syncing" : ""} ${doctorRefreshDone ? "is-refresh-done" : ""}`}
                    onClick={handleDoctorFullRefresh}
                    disabled={isDoctorRefreshing}
                    style={{
                      padding: "8px 13px",
                      fontSize: "12.5px",
                      fontWeight: "800",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      background: doctorRefreshDone ? "linear-gradient(135deg, #10b981 0%, #059669 100%)" : undefined,
                      color: doctorRefreshDone ? "#ffffff" : undefined,
                      borderColor: doctorRefreshDone ? "#6EE7B7" : undefined
                    }}
                  >
                    <RefreshCircleIcon syncing={isDoctorRefreshing} done={doctorRefreshDone} size={15} />
                    <span>{doctorRefreshDone ? "Synced!" : isDoctorRefreshing ? "Syncing..." : "Refresh"}</span>
                  </button>
                  <button className="primary-btn" onClick={() => setActiveTab("new-patient")}>
                    ➕ Intake Patient
                  </button>
                </div>
              </div>

              {allWaitingList.length > 5 && (
                <div
                  className="waiting-search-bar"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    background: "#ffffff",
                    border: "1.5px solid #cbd5e1",
                    borderRadius: "12px",
                    padding: "6px 12px",
                    boxSizing: "border-box",
                    boxShadow: "0 2px 8px rgba(15, 23, 42, 0.06)"
                  }}
                >
                  <span style={{ fontSize: "16px", flexShrink: 0 }}>🔍</span>
                  <input
                    type="search"
                    value={waitingSearchQuery}
                    onChange={(e) => setWaitingSearchQuery(e.target.value)}
                    placeholder={`Search ${allWaitingList.length} waiting patients by name, phone, VPR ID...`}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      border: "none",
                      outline: "none",
                      background: "transparent",
                      color: "#0f172a",
                      fontSize: "16px",
                      fontWeight: "600",
                      height: "36px"
                    }}
                  />
                  {waitingSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setWaitingSearchQuery("")}
                      style={{
                        background: "#f1f5f9",
                        color: "#475569",
                        border: "1px solid #cbd5e1",
                        borderRadius: "8px",
                        padding: "4px 10px",
                        fontSize: "12px",
                        fontWeight: "800",
                        cursor: "pointer",
                        flexShrink: 0
                      }}
                    >
                      ✕ Clear
                    </button>
                  )}
                </div>
              )}

              <div className="waiting-patients-grid">
                {filteredWaitingList.map(p => (
                  <div className="waiting-patient-card" key={p.patientId}>
                    <div className="waiting-card-header">
                      <div className="waiting-badge-row">
                        <span className="status-pill warning">⏳ Waiting</span>
                        <span className="patient-id-badge">{p.patientId}</span>
                      </div>
                      <span className="waiting-time-tag" style={{ background: "#e0f2fe", color: "#0369a1", border: "1px solid #7dd3fc", fontWeight: "700" }}>
                        🕒 {cleanTimeOnly(p.intakeTime || p.visitTime) || "Just now"}
                      </span>
                    </div>

                    <div className="waiting-card-body" style={{ cursor: "pointer" }} onClick={() => openPatientProfile(p.patientId)} title="Tap to open patient overview">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                        <h3 className="waiting-patient-name" style={{ margin: 0 }}>{p.name}</h3>
                        <button
                          type="button"
                          className="waiting-overview-pill-btn"
                          onClick={(e) => { e.stopPropagation(); openPatientProfile(p.patientId); }}
                          style={{ fontSize: "11.5px", fontWeight: "800", color: "#1D4ED8", background: "#EFF6FF", border: "1px solid #BFDBFE", padding: "3px 9px", borderRadius: "999px", whiteSpace: "nowrap", cursor: "pointer" }}
                        >
                          👁️ Overview
                        </button>
                      </div>
                      <p className="waiting-patient-sub">
                        {p.age} Yrs • {p.gender} • <strong>Phone:</strong> +91 {p.phone}
                      </p>

                      <div className="waiting-problem-box">
                        <strong>🩺 Concern:</strong> {p.firstVisitReason || "Physiotherapy Consultation"}
                        {p.duration && <span> • ⏱️ {p.duration}</span>}
                        {p.isFirstTime && <span className="first-time-tag"> • First Visit</span>}
                      </div>

                      <div style={{ marginTop: "8px" }}>
                        <PaymentModeSlider
                          compact
                          label={`Fee ${p.lastFee || (p.fee ? `₹${String(p.fee).replace(/[^\d]/g, "")}` : "₹200")}`}
                          value={p.paymentMode || "Cash"}
                          onChange={(mode) => handleUpdatePatientPaymentMode(p, mode)}
                        />
                      </div>

                      {p.complaint && (
                        <p className="waiting-complaint-snippet">
                          <em>"{p.complaint}"</em>
                        </p>
                      )}
                    </div>

                    <div className="waiting-card-actions" style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "12px", width: "100%" }}>
                      <button
                        type="button"
                        className="primary-btn consult-start-btn"
                        disabled={processingQueuePatientId === p.patientId}
                        style={{ width: "100%", minHeight: "42px", height: "auto", padding: "10px 14px", fontSize: "13.5px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center", gap: "7px", borderRadius: "10px", background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)", border: "none", color: "#FFFFFF" }}
                        onClick={() => handleOpenConsultationModal(p)}
                      >
                        Consult &amp; Issue Receipt →
                      </button>
                      <div className="waiting-secondary-row" style={{ display: "flex", gap: "8px", width: "100%", alignItems: "stretch" }}>
                        <button
                          type="button"
                          className="secondary-btn"
                          disabled={processingQueuePatientId === p.patientId}
                          style={{ flex: "1 1 auto", minWidth: 0, minHeight: "38px", height: "auto", background: "#ECFDF5", color: "#047857", border: "1.5px solid #86EFAC", fontSize: "12.5px", fontWeight: "800", padding: "7px 12px", borderRadius: "10px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "5px", opacity: processingQueuePatientId === p.patientId ? 0.6 : 1 }}
                          onClick={() => handleDirectEnrollFromQueue(p)}
                          title="Directly mark enrolled & active"
                        >
                          {processingQueuePatientId === p.patientId ? "⏳ Processing..." : "✅ Mark Active"}
                        </button>
                        <button
                          type="button"
                          className="secondary-btn delete-action"
                          disabled={processingQueuePatientId === p.patientId}
                          style={{ flex: "0 0 42px", width: "42px", minHeight: "38px", height: "auto", background: "#FEF2F2", color: "#DC2626", border: "1.5px solid #FECACA", fontSize: "15px", fontWeight: "900", padding: "0", borderRadius: "10px", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
                          onClick={() => handleDeletePatient(p.patientId, p.name)}
                          title="Cancel / Delete Intake"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {allWaitingList.length === 0 && (
                  <div className="empty-waiting-card">
                    <span style={{ fontSize: "40px" }}>🎉</span>
                    <h3>Waiting Room is Empty!</h3>
                    <p>All enrolled patients have completed their doctor consultations.</p>
                    <button className="primary-btn" onClick={() => setActiveTab("new-patient")} style={{ marginTop: "12px" }}>
                      ➕ Intake New Patient
                    </button>
                  </div>
                )}

                {allWaitingList.length > 0 && filteredWaitingList.length === 0 && (
                  <div className="empty-waiting-card">
                    <span style={{ fontSize: "34px" }}>🔍</span>
                    <h3>No Matching Patient in Waiting Queue</h3>
                    <p>No waiting patient matched "{waitingSearchQuery}".</p>
                    <button type="button" className="secondary-btn" onClick={() => setWaitingSearchQuery("")} style={{ marginTop: "10px" }}>
                      Show All {allWaitingList.length} Waiting Patients
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* ================= 2.5. POST-CONSULTATION REVIEWS ================= */}
        {activeTab === "reviews" && (
          <div className="reviews-view">
            <div className="section-header-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "16px" }}>
              <div>
                <h2 style={{ color: "#ffffff", fontWeight: "800", fontSize: "20px", margin: 0, textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>
                  ⭐ Post-Consultation Reviews
                </h2>
              </div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                {pendingReviews.length > 0 && (
                  <span style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    background: readyReviews.length > 0 ? "#10b981" : "#0284c7",
                    color: "#ffffff",
                    fontSize: "12px",
                    fontWeight: "800",
                    padding: "6px 12px",
                    borderRadius: "999px",
                    whiteSpace: "nowrap",
                    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.25)"
                  }}>
                    {readyReviews.length > 0 ? `✅ ${readyReviews.length} Ready` : `⏰ ${pendingReviews.length} Scheduled`}
                  </span>
                )}
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => selectDoctorTab("dashboard")}
                  style={{ background: "rgba(255,255,255,0.14)", color: "#ffffff", border: "1px solid rgba(255,255,255,0.28)", borderRadius: "8px", padding: "7px 14px", fontWeight: "700", fontSize: "13px", whiteSpace: "nowrap" }}
                >
                  ← Back to Dashboard
                </button>
              </div>
            </div>

            {/* ⭐ Clean High-Contrast 2-Hour Post-Consultation Review Hub (Have to Send vs Already Sent) */}
            <div className="review-queue-panel" style={{ background: "#ffffff", border: "1.5px solid #cbd5e1", borderRadius: "16px", padding: "16px", boxShadow: "0 6px 20px rgba(15, 23, 42, 0.08)", color: "#0f172a" }}>
              {/* Header with Title and Control Buttons */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px", paddingBottom: "12px", borderBottom: "1px solid #e2e8f0" }}>
                <div>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: "#dcfce7", border: "1px solid #86efac", padding: "2px 9px", borderRadius: "999px", fontSize: "11px", fontWeight: "800", color: "#15803d", marginBottom: "4px" }}>
                    ⭐ 2-HOUR GOOGLE REVIEW AUTOMATION
                  </span>
                  <h3 style={{ margin: 0, fontSize: "17px", fontWeight: "900", color: "#0f172a" }}>
                    Post-Consultation Review Queue
                  </h3>
                </div>

                <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    style={{ fontSize: "12px", padding: "7px 12px", background: "#dc2626", color: "#ffffff", border: "1.5px solid #b91c1c", borderRadius: "8px", fontWeight: "800", cursor: "pointer" }}
                    onClick={handleDismissAllReviews}
                    title="Clear all pending review reminders"
                  >
                    ✕ Clear Pending
                  </button>
                  <button
                    type="button"
                    style={{ fontSize: "12px", padding: "7px 12px", borderRadius: "8px", fontWeight: "800", background: "#eff6ff", color: "#0284c7", border: "1.5px solid #bae6fd", cursor: "pointer" }}
                    onClick={() => setActiveTab("settings")}
                  >
                    ⚙️ Link Settings
                  </button>
                </div>
              </div>

              {/* Compact 1-Line Active Review Link Bar */}
              <div style={{
                background: "#f8fafc",
                border: "1.5px solid #cbd5e1",
                borderRadius: "10px",
                padding: "9px 12px",
                marginBottom: "14px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "8px"
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0, flex: "1 1 220px" }}>
                  <span style={{ fontSize: "16px" }}>🔗</span>
                  <div style={{ minWidth: 0 }}>
                    <span style={{ fontSize: "10.5px", fontWeight: "800", color: "#0369a1", textTransform: "uppercase", display: "block" }}>Google Review Link</span>
                    <span style={{ fontSize: "12px", color: reviewUrlInput ? "#0f172a" : "#64748b", fontWeight: "700", wordBreak: "break-all" }}>
                      {reviewUrlInput || "No link set yet — tap ⚙️ Link Settings to add"}
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {reviewUrlInput ? (
                    <>
                      <button
                        type="button"
                        style={{ padding: "6px 11px", fontSize: "11.5px", fontWeight: "800", borderRadius: "7px", background: "#0284c7", color: "#ffffff", border: "none", cursor: "pointer" }}
                        onClick={() => {
                          navigator.clipboard?.writeText(reviewUrlInput);
                          alert("✅ Review link copied to clipboard!");
                        }}
                      >
                        📋 Copy Link
                      </button>
                      <a
                        href={reviewUrlInput}
                        target="_blank"
                        rel="noreferrer"
                        style={{ padding: "6px 11px", fontSize: "11.5px", fontWeight: "800", borderRadius: "7px", textDecoration: "none", background: "#dcfce7", color: "#15803d", border: "1px solid #86efac" }}
                      >
                        🚀 Test Link
                      </a>
                    </>
                  ) : (
                    <button
                      type="button"
                      style={{ padding: "6px 11px", fontSize: "11.5px", fontWeight: "800", borderRadius: "7px", background: "#0284c7", color: "#ffffff", border: "none", cursor: "pointer" }}
                      onClick={() => setActiveTab("settings")}
                    >
                      ➕ Add Link in Settings
                    </button>
                  )}
                </div>
              </div>

              {/* Clean 3-Section Switcher: Have to Send (All Patients) | 2h Complete & New | Already Sent */}
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: "4px",
                marginBottom: "12px",
                background: "#f1f5f9",
                padding: "4px",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                width: "100%",
                boxSizing: "border-box"
              }}>
                <button
                  type="button"
                  style={{
                    minWidth: 0,
                    width: "100%",
                    padding: "8px 4px",
                    borderRadius: "9px",
                    fontSize: "clamp(10px, 2.7vw, 12px)",
                    fontWeight: "800",
                    cursor: "pointer",
                    border: "none",
                    background: reviewFilterTab === "pending" ? "#0284c7" : "transparent",
                    color: reviewFilterTab === "pending" ? "#ffffff" : "#475569",
                    boxShadow: reviewFilterTab === "pending" ? "0 2px 8px rgba(2, 132, 199, 0.3)" : "none",
                    transition: "all 150ms ease",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    lineHeight: "1.2",
                    whiteSpace: "normal",
                    overflowWrap: "anywhere"
                  }}
                  onClick={() => setReviewFilterTab("pending")}
                >
                  📤 Have to Send ({haveToSendList.length})
                </button>
                <button
                  type="button"
                  style={{
                    minWidth: 0,
                    width: "100%",
                    padding: "8px 4px",
                    borderRadius: "9px",
                    fontSize: "clamp(10px, 2.7vw, 12px)",
                    fontWeight: "800",
                    cursor: "pointer",
                    border: "none",
                    background: reviewFilterTab === "two_hour" ? "#ea580c" : "transparent",
                    color: reviewFilterTab === "two_hour" ? "#ffffff" : "#475569",
                    boxShadow: reviewFilterTab === "two_hour" ? "0 2px 8px rgba(234, 88, 12, 0.3)" : "none",
                    transition: "all 150ms ease",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    lineHeight: "1.2",
                    whiteSpace: "normal",
                    overflowWrap: "anywhere"
                  }}
                  onClick={() => setReviewFilterTab("two_hour")}
                >
                  ⏰ 2h &amp; New ({twoHourAndNewList.length})
                </button>
                <button
                  type="button"
                  style={{
                    minWidth: 0,
                    width: "100%",
                    padding: "8px 4px",
                    borderRadius: "9px",
                    fontSize: "clamp(10px, 2.7vw, 12px)",
                    fontWeight: "800",
                    cursor: "pointer",
                    border: "none",
                    background: reviewFilterTab === "sent" ? "#059669" : "transparent",
                    color: reviewFilterTab === "sent" ? "#ffffff" : "#475569",
                    boxShadow: reviewFilterTab === "sent" ? "0 2px 8px rgba(5, 150, 105, 0.3)" : "none",
                    transition: "all 150ms ease",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    lineHeight: "1.2",
                    whiteSpace: "normal",
                    overflowWrap: "anywhere"
                  }}
                  onClick={() => setReviewFilterTab("sent")}
                >
                  ✅ Already Sent ({alreadySentList.length})
                </button>
              </div>

              {/* Search Bar Right on Top so Doctor Can Search & Send Any Specific Patient */}
              <div style={{ position: "relative", marginBottom: "12px" }}>
                <input
                  type="text"
                  value={reviewSearchQuery}
                  onChange={(e) => setReviewSearchQuery(e.target.value)}
                  placeholder="🔍 Search patient name, phone, or VPR ID to send..."
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    minHeight: "42px",
                    padding: "0 36px 0 12px",
                    borderRadius: "10px",
                    border: "1.5px solid #cbd5e1",
                    fontSize: "13.5px",
                    fontWeight: "600",
                    background: "#f8fafc",
                    color: "#0f172a"
                  }}
                />
                {reviewSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setReviewSearchQuery("")}
                    style={{
                      position: "absolute",
                      right: "10px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "#e2e8f0",
                      border: "none",
                      borderRadius: "50%",
                      width: "22px",
                      height: "22px",
                      fontSize: "12px",
                      fontWeight: "900",
                      color: "#475569",
                      cursor: "pointer"
                    }}
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Compact Patient Name Strips with Send Arrow Below (Saves Space & Fast to Tap) */}
              {displayedReviews.length === 0 ? (
                <div style={{ padding: "24px 16px", background: "#f8fafc", border: "1.5px dashed #cbd5e1", borderRadius: "12px", textAlign: "center" }}>
                  <span style={{ fontSize: "28px", display: "block", marginBottom: "6px" }}>
                    {reviewSearchQuery ? "🔎" : reviewFilterTab === "sent" ? "📲" : reviewFilterTab === "two_hour" ? "⏰" : "✅"}
                  </span>
                  <h4 style={{ margin: "0 0 4px 0", color: "#0f172a", fontSize: "14.5px", fontWeight: "800" }}>
                    {reviewSearchQuery
                      ? `No patient matching "${reviewSearchQuery}"`
                      : reviewFilterTab === "sent"
                        ? "No Reviews Sent Yet"
                        : reviewFilterTab === "two_hour"
                          ? "No 2h Ready or New Patients Right Now"
                          : "All Patients Sent!"}
                  </h4>
                  <p style={{ margin: 0, fontSize: "12px", color: "#64748b" }}>
                    {reviewFilterTab === "sent"
                      ? "Patients you tap Send on will appear here automatically."
                      : reviewFilterTab === "two_hour"
                        ? "Newly registered patients and patients completing 2 hours after consult appear here automatically."
                        : "Register or consult patients to see them listed here."}
                  </p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {displayedReviews.map((q) => {
                    const isSent = q.status === "sent";

                    return (
                      <div
                        key={q.queueId}
                        style={{
                          background: isSent ? "#f0fdf4" : "#f8fafc",
                          border: isSent ? "1px solid #86efac" : "1px solid #cbd5e1",
                          borderLeft: isSent ? "4px solid #059669" : q.twoHourElapsed ? "4px solid #f59e0b" : q.isNewReg ? "4px solid #0ea5e9" : "4px solid #0284c7",
                          borderRadius: "10px",
                          padding: "9px 12px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "7px",
                          color: "#0f172a"
                        }}
                      >
                        {/* Compact Top Line: Patient Name + ID + Phone + Status Pill */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap", minWidth: 0 }}>
                            <strong style={{ fontSize: "14px", color: "#0f172a" }}>{q.patientName}</strong>
                            {q.patientId && (
                              <span style={{ fontSize: "10.5px", fontWeight: "800", color: "#0284c7", background: "#e0f2fe", padding: "1px 6px", borderRadius: "5px" }}>
                                {q.patientId}
                              </span>
                            )}
                            <span style={{ fontSize: "11.5px", color: "#475569", fontWeight: "600" }}>
                              +91 {q.phone}
                            </span>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            {isSent ? (
                              <span style={{ background: "#dcfce7", color: "#15803d", border: "1px solid #86efac", fontWeight: "800", fontSize: "10.5px", padding: "2px 7px", borderRadius: "999px", whiteSpace: "nowrap" }}>
                                ✅ Sent {q.sentTimeStr || ""}
                              </span>
                            ) : q.twoHourElapsed ? (
                              <span style={{ background: "#fef3c7", color: "#b45309", border: "1px solid #fcd34d", fontWeight: "800", fontSize: "10.5px", padding: "2px 7px", borderRadius: "999px", whiteSpace: "nowrap" }}>
                                🔔 2h Complete
                              </span>
                            ) : q.isNewReg ? (
                              <span style={{ background: "#e0f2fe", color: "#0369a1", border: "1px solid #7dd3fc", fontWeight: "800", fontSize: "10.5px", padding: "2px 7px", borderRadius: "999px", whiteSpace: "nowrap" }}>
                                🆕 New Patient
                              </span>
                            ) : q.minsLeft > 0 ? (
                              <span style={{ background: "#f1f5f9", color: "#475569", border: "1px solid #cbd5e1", fontWeight: "700", fontSize: "10.5px", padding: "2px 7px", borderRadius: "999px", whiteSpace: "nowrap" }}>
                                ⏳ {q.minsLeft}m left
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* Compact Action Strip Directly Below Patient Name: Direct WhatsApp Link + Quick Mark / Remove */}
                        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                          <a
                            href={getReviewWhatsAppUrl(q.phone, q.patientName, reviewUrlInput)}
                            target="_blank"
                            rel="noreferrer"
                            className="review-send-wa-btn"
                            onClick={(e) => {
                              const cleanPh = String(q.phone || "").replace(/\D/g, "").slice(-10);
                              if (cleanPh.length < 10) {
                                e.preventDefault();
                              }
                              handleSendReviewWhatsApp(q);
                            }}
                            style={{
                              flex: 1,
                              minHeight: "34px",
                              padding: "6px 12px",
                              borderRadius: "8px",
                              border: "none",
                              background: isSent ? "#059669" : "#16a34a",
                              color: "#ffffff",
                              fontSize: "12px",
                              fontWeight: "800",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "8px",
                              textDecoration: "none",
                              boxSizing: "border-box"
                            }}
                          >
                            <span>💬 {isSent ? "Re-Send Review" : "Send Review Link on WhatsApp"}</span>
                            <span style={{ fontSize: "14px", fontWeight: "900" }}>➔</span>
                          </a>

                          {!isSent && (
                            <button
                              type="button"
                              onClick={() => handleMarkReviewSent(q)}
                              style={{
                                minHeight: "32px",
                                padding: "5px 10px",
                                borderRadius: "8px",
                                background: "#e0f2fe",
                                color: "#0369a1",
                                border: "1px solid #7dd3fc",
                                fontSize: "11.5px",
                                fontWeight: "800",
                                cursor: "pointer",
                                whiteSpace: "nowrap"
                              }}
                              title="Mark as Already Sent"
                            >
                              ✓ Sent
                            </button>
                          )}

                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => handleDismissReview(q)}
                            style={{
                              minHeight: "32px",
                              padding: "5px 10px",
                              borderRadius: "8px",
                              background: "#dc2626",
                              color: "#ffffff",
                              border: "1px solid #b91c1c",
                              fontSize: "12px",
                              fontWeight: "900",
                              cursor: "pointer"
                            }}
                            title="Remove from list"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

            </div>
          </div>
        )}

        {/* ================= 3. ENROLLED PATIENTS DIRECTORY ================= */}
        {activeTab === "patients" && (
          <div className="patients-directory-view">
            <div className="section-header-row">
              <div>
                <h2 style={{ color: "#ffffff", fontWeight: "800", fontSize: "20px", margin: 0, textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>Enrolled Patients Directory &amp; Clinical Profiles</h2>
              </div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className={`secondary-btn vindhy-refresh-btn ${isDoctorRefreshing ? "is-syncing" : ""} ${doctorRefreshDone ? "is-refresh-done" : ""}`}
                  onClick={handleDoctorFullRefresh}
                  disabled={isDoctorRefreshing}
                  style={{
                    padding: "8px 13px",
                    fontSize: "12.5px",
                    fontWeight: "800",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    background: doctorRefreshDone ? "linear-gradient(135deg, #10b981 0%, #059669 100%)" : undefined,
                    color: doctorRefreshDone ? "#ffffff" : undefined,
                    borderColor: doctorRefreshDone ? "#6EE7B7" : undefined
                  }}
                >
                  <RefreshCircleIcon syncing={isDoctorRefreshing} done={doctorRefreshDone} size={15} />
                  <span>{doctorRefreshDone ? "Synced!" : isDoctorRefreshing ? "Syncing..." : "Refresh"}</span>
                </button>
                <button
                  className="primary-btn"
                  onClick={() => setActiveTab("new-patient")}
                  style={{
                    background: "linear-gradient(135deg, #2E6CF6 0%, #1D56E0 100%)",
                    color: "#ffffff",
                    fontWeight: "800",
                    padding: "8px 16px",
                    borderRadius: "10px",
                    border: "1px solid rgba(255,255,255,0.22)",
                    boxShadow: "0 4px 12px rgba(29, 86, 224, 0.3)",
                    whiteSpace: "nowrap",
                    fontSize: "13px"
                  }}
                >
                  ➕ Intake New Patient
                </button>
              </div>
            </div>

            <div className="search-bar-container" style={{ width: "100%", marginBottom: "14px" }}>
              <input
                type="text"
                className="search-input full-width-search"
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  minHeight: "44px",
                  padding: "0 14px",
                  borderRadius: "10px",
                  border: "1.5px solid #cbd5e1",
                  fontSize: "14px",
                  marginBottom: "10px",
                  background: "#ffffff",
                  color: "#0f172a"
                }}
                placeholder="🔍 Search by Patient ID, Name, or 10-digit Phone..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  fetchPatients(e.target.value);
                }}
              />
              <div className="search-actions-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <button
                  className="secondary-btn"
                  onClick={() => handleExportCSV("patients")}
                  style={{ minHeight: "42px", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700", fontSize: "13px", padding: "8px 12px" }}
                >
                  📥 Export Patients (CSV)
                </button>
                <button
                  className="secondary-btn"
                  style={{ minHeight: "42px", background: "#e0f2fe", color: "#0284c7", borderColor: "#7dd3fc", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", padding: "8px 12px" }}
                  onClick={handleCleanAndRestoreFromSheets}
                  disabled={restoreLoading}
                  title="Clear local test cache and pull latest records from connected Google Sheet"
                >
                  {restoreLoading ? "⏳ Syncing..." : "🔄 Sync Fresh from Sheet"}
                </button>
              </div>
            </div>

            <div className="directory-controls-bar">
              <div className="directory-filter-pills">
                <button
                  className={`filter-pill ${patientFilter === "all" ? "active" : ""}`}
                  onClick={() => setPatientFilter("all")}
                >
                  Enrolled ({patients.filter(p => isEnrolledPatient(p)).length})
                </button>
                <button
                  className={`filter-pill ${patientFilter === "today" ? "active" : ""}`}
                  onClick={() => setPatientFilter("today")}
                >
                  📅 Today ({patients.filter(p => isPatientVisitedToday(p)).length})
                </button>
                <button
                  className={`filter-pill ${patientFilter === "active" ? "active" : ""}`}
                  onClick={() => setPatientFilter("active")}
                >
                  Active ({patients.filter(p => isEnrolledPatient(p) && !(p.status || "").toLowerCase().includes("complete")).length})
                </button>
                <button
                  className={`filter-pill ${patientFilter === "waiting" ? "active" : ""}`}
                  onClick={() => setPatientFilter("waiting")}
                >
                  ⏳ Waiting ({patients.filter(p => isWaitingPatient(p)).length})
                </button>
                <button
                  className={`filter-pill ${patientFilter === "completed" ? "active" : ""}`}
                  onClick={() => setPatientFilter("completed")}
                >
                  ✓ Completed ({patients.filter(p => (p.status || "").toLowerCase().includes("complete")).length})
                </button>
              </div>

              <div className="directory-sort-box">
                <label>Sort:</label>
                <select
                  value={patientSort}
                  onChange={(e) => setPatientSort(e.target.value)}
                  className="sort-select"
                >
                  <option value="newest">Newest First</option>
                  <option value="name">Name (A–Z)</option>
                  <option value="visits">Most Visits</option>
                </select>
              </div>
            </div>

            {/* Desktop Scannable Table (Visible on Tablets & Desktops) */}
            <div className="table-responsive hide-on-mobile">
              <table className="doctor-table">
                <thead>
                  <tr>
                    <th>Patient ID</th>
                    <th>Patient Name</th>
                    <th>Age/Gender</th>
                    <th>Phone</th>
                    <th>Address</th>
                    <th>Primary Concern</th>
                    <th>Status</th>
                    <th>Total Visits</th>
                    <th>Last Visit</th>
                    <th style={{ minWidth: "260px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPatients.map(p => {
                    const isWaiting = isWaitingPatient(p);
                    const isCompleted = (p.status || "").toLowerCase().includes("complete");
                    const pendingReqCount = getPatientPendingApptCount(p);

                    return (
                      <tr
                        key={p.patientId}
                        style={{ cursor: "pointer" }}
                        onClick={(e) => {
                          // If clicking inside a button, don't trigger row click
                          if (e.target.closest("button") || e.target.closest("a")) return;
                          openPatientProfile(p.patientId);
                        }}
                      >
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                            <span className="patient-id-badge">{p.patientId}</span>
                            {pendingReqCount > 0 && (
                              <button
                                type="button"
                                className="patient-appt-blink-badge"
                                onClick={(ev) => { ev.stopPropagation(); openPatientProfile(p.patientId); }}
                                title="New appointment request — click to open & respond"
                              >
                                🔔 {pendingReqCount}
                              </button>
                            )}
                          </div>
                        </td>
                        <td><strong>{p.name}</strong></td>
                        <td>{p.age}y / {p.gender}</td>
                        <td>+91 {p.phone}</td>
                        <td>{p.address || "Vindhyachal"}</td>
                        <td>{p.firstVisitReason}</td>
                        <td>
                          <span className={`status-badge ${isWaiting ? 'waiting-for-doctor' : isCompleted ? 'completed-badge' : (p.status || "Active").toLowerCase().replace(/\s+/g, '-')}`} style={isCompleted ? { background: "#dcfce7", color: "#15803d", border: "1px solid #86efac", fontWeight: "800" } : {}}>
                            {isWaiting ? "⏳ Waiting for Doctor" : isCompleted ? "🎉 Completed & Recovered" : (p.status || "Active")}
                          </span>
                        </td>
                        <td>
                          <span className="visit-count-tag">
                            {isWaiting ? "0 Visits (Waiting)" : `${p.totalVisits || 0} Visits`}
                          </span>
                        </td>
                        <td>{cleanDateOnly(p.lastVisitDate || p.registrationDate)}</td>
                        <td>
                          {isWaiting ? (
                            <div className="patient-table-actions-grid" style={{ display: "flex", gap: "8px" }}>
                              <button
                                className="table-action-btn"
                                style={{ background: "#0284c7", color: "#ffffff", fontWeight: "700", padding: "6px 12px", border: "none", borderRadius: "6px", flex: 1 }}
                                onClick={() => handleOpenConsultationModal(p)}
                                title="Patient is waiting in queue. Click to consult."
                              >
                                🩺 Start Consult
                              </button>
                              <button
                                className="table-action-btn btn-delete"
                                onClick={() => handleDeletePatient(p.patientId, p.name)}
                                title="Cancel / Delete intake record"
                              >
                                ✕ Delete
                              </button>
                            </div>
                          ) : isCompleted ? (
                            <div className="patient-table-actions-grid" style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                              <button
                                className="table-action-btn btn-profile"
                                style={{ background: "#0284c7", color: "#ffffff", border: "none", fontWeight: "800", flex: "1 1 120px" }}
                                onClick={() => openPatientProfile(p.patientId)}
                                title="View all completed visits, receipts, and clinical history"
                              >
                                📜 Profile & Receipts
                              </button>
                              <button
                                className="table-action-btn btn-whatsapp"
                                onClick={() => {
                                  const latestV = getLatestVisitForPatient(p);
                                  handleWhatsAppDirectShare({ patient: p, visit: latestV });
                                }}
                                title="Send Latest Receipt PDF to WhatsApp"
                              >
                                💬 WhatsApp
                              </button>
                              <button
                                className="table-action-btn"
                                style={{ background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe", fontWeight: "800" }}
                                onClick={() => {
                                  setSelectedPatient(p);
                                  handleReactivatePatient();
                                }}
                                title="Reactivate treatment for this patient"
                              >
                                🔄 Reactivate
                              </button>
                              <button
                                className="table-action-btn btn-delete"
                                onClick={() => handleDeletePatient(p.patientId, p.name)}
                                title="Permanently delete patient record"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <div className="patient-table-actions-grid">
                              <button className="table-action-btn btn-profile" onClick={() => openPatientProfile(p.patientId)} title="Open Full Profile">
                                👤 Profile
                              </button>
                              <button
                                className="table-action-btn"
                                style={{ background: "#f0f9ff", color: "#0369a1", border: "1px solid #bae6fd", fontWeight: "800" }}
                                onClick={() => openPatientProfile(p.patientId, true)}
                                title="Open Patient Receipts Hub & Generate/Download/Send Receipt"
                              >
                                🧾 Receipts
                              </button>
                              <button
                                className="table-action-btn"
                                style={{ background: "#ecfdf5", color: "#059669", border: "1px solid #a7f3d0", fontWeight: "800" }}
                                onClick={() => openQuickDailyVisitModal(p)}
                                title="1-Tap Quick Daily Session Entry"
                              >
                                ⚡ +1 Daily Visit
                              </button>
                              <button
                                className="table-action-btn btn-consult"
                                onClick={() => openQuickDailyVisitModal(p)}
                                title="Record Consultation / Visit"
                              >
                                ➕ Consult
                              </button>
                              <button
                                className="table-action-btn btn-whatsapp"
                                onClick={() => {
                                  const latestV = getLatestVisitForPatient(p);
                                  handleWhatsAppDirectShare({ patient: p, visit: latestV });
                                }}
                                title="Send Latest Receipt PDF to WhatsApp"
                              >
                                💬 WhatsApp
                              </button>
                              <button
                                className="table-action-btn btn-delete"
                                onClick={() => handleDeletePatient(p.patientId, p.name)}
                                title="Permanently delete patient record"
                              >
                                ✕ Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredPatients.length === 0 && (
                    <tr>
                      <td colSpan="10" className="empty-cell">No matching patient records found for the selected filter.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Patient Cards (No horizontal overflow, compact & touch-friendly) */}
            <div className="mobile-patient-cards hide-on-desktop">
              {filteredPatients.map(p => {
                const isWaiting = isWaitingPatient(p);
                const isCompleted = (p.status || "").toLowerCase().includes("complete");
                const pendingReqCount = getPatientPendingApptCount(p);

                return (
                  <article
                    className="mobile-patient-card"
                    key={p.patientId}
                    style={{ cursor: "pointer" }}
                    onClick={(e) => {
                      if (e.target.closest("button") || e.target.closest("a")) return;
                      openPatientProfile(p.patientId);
                    }}
                  >
                    <div className="mobile-patient-top">
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginBottom: "2px" }}>
                          <span className="patient-id-badge">{p.patientId}</span>
                          {pendingReqCount > 0 && (
                            <button
                              type="button"
                              className="patient-appt-blink-badge"
                              onClick={(ev) => { ev.stopPropagation(); openPatientProfile(p.patientId); }}
                              title="Pending appointment request — tap to respond"
                            >
                              🔔 {pendingReqCount} Req
                            </button>
                          )}
                        </div>
                        <h3 className="mobile-patient-name" style={{ color: "#0f172a" }}>{p.name || p.patientName || "Patient"}</h3>
                        <p className="mobile-patient-sub" style={{ color: "#0f172a" }}>{p.age}y • {p.gender} • +91 {p.phone}</p>
                      </div>
                      <span className={`status-badge ${isWaiting ? 'waiting-for-doctor' : isCompleted ? 'completed-badge' : (p.status || "Active").toLowerCase().replace(/\s+/g, '-')}`} style={isCompleted ? { background: "#dcfce7", color: "#15803d", border: "1px solid #86efac", fontWeight: "800" } : {}}>
                        {isWaiting ? "⏳ Waiting for Doctor" : isCompleted ? "🎉 Completed & Recovered" : (p.status || "Active")}
                      </span>
                    </div>
                    <div className="mobile-patient-info">
                      <span className="patient-concern-pill">🩺 {p.firstVisitReason}</span>
                      <span className="visit-count-tag">{isWaiting ? "0 Visits (Waiting)" : `${p.totalVisits || 0} Visits`}</span>
                    </div>
                    {isWaiting ? (
                      <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
                        <button
                          className="primary-btn"
                          style={{ flex: 1, padding: "10px", fontSize: "13px", fontWeight: "700" }}
                          onClick={() => handleOpenConsultationModal(p)}
                        >
                          🩺 Start Doctor Consultation
                        </button>
                        <button
                          className="secondary-btn btn-delete"
                          style={{ background: "#dc2626", color: "#ffffff", borderColor: "#b91c1c", fontWeight: "800", padding: "10px 14px", borderRadius: "8px" }}
                          onClick={() => handleDeletePatient(p.patientId, p.name)}
                        >
                          ✕
                        </button>
                      </div>
                    ) : isCompleted ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "10px" }}>
                        <button
                          className="table-action-btn btn-profile"
                          style={{ width: "100%", padding: "9px 12px", background: "#0284c7", color: "#ffffff", fontWeight: "800", borderRadius: "8px", border: "none", fontSize: "13px" }}
                          onClick={() => openPatientProfile(p.patientId)}
                        >
                          📜 View All Receipts & Clinical History
                        </button>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            className="table-action-btn btn-whatsapp"
                            style={{ flex: 1, padding: "8px 10px", fontSize: "12px", fontWeight: "700" }}
                            onClick={() => {
                              const latestV = getLatestVisitForPatient(p);
                              handleWhatsAppDirectShare({ patient: p, visit: latestV });
                            }}
                          >
                            💬 WhatsApp
                          </button>
                          <button
                            className="table-action-btn"
                            style={{ flex: 1, padding: "8px 10px", fontSize: "12px", fontWeight: "800", background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe", borderRadius: "8px" }}
                            onClick={() => handleReactivatePatient(p)}
                          >
                            🔄 Reactivate
                          </button>
                          <button
                            className="table-action-btn btn-delete"
                            style={{ background: "#ef4444", color: "#ffffff", border: "1.5px solid #dc2626", padding: "8px 12px", borderRadius: "8px", fontWeight: "900" }}
                            onClick={() => handleDeletePatient(p.patientId, p.name)}
                            title="Permanently Delete Patient"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mobile-patient-actions-2x2">
                        <div className="mobile-actions-row">
                          <button className="table-action-btn btn-profile" onClick={() => openPatientProfile(p.patientId)}>
                            👤 Profile
                          </button>
                          <button
                            className="table-action-btn"
                            style={{ background: "#f0f9ff", color: "#0369a1", border: "1.5px solid #bae6fd", fontWeight: "800" }}
                            onClick={() => openPatientProfile(p.patientId, true)}
                          >
                            🧾 Receipts
                          </button>
                        </div>
                        <div className="mobile-actions-row">
                          <button
                            className="table-action-btn btn-daily"
                            style={{ background: "#bae6fd", color: "#0c4a6e", border: "1.5px solid #38bdf8", fontWeight: "800" }}
                            onClick={() => openQuickDailyVisitModal(p)}
                          >
                            ⚡ +1 New Receipt
                          </button>
                          <button
                            className="table-action-btn btn-whatsapp"
                            onClick={() => setSendReceiptPickerPatient(p)}
                          >
                            💬 Send Receipt
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
              {filteredPatients.length === 0 && (
                <div className="mobile-empty-card">
                  <p>No matching patient records found for the selected filter.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= 4. TODAY'S VISITS ================= */}
        {activeTab === "today" && (
          <div className="today-visits-view">
            <div className="section-header-row">
              <div>
                <h2 style={{ color: "#ffffff", fontWeight: "800", fontSize: "20px", margin: 0, textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>Clinical Schedule &amp; Visits ({todayVisits.length})</h2>
              </div>
              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className={`secondary-btn ${todayViewMode === "calendar" ? "active" : ""}`}
                  style={{
                    background: todayViewMode === "calendar" ? "var(--stitch-blue, #2563EB)" : "rgba(255,255,255,0.12)",
                    color: "#ffffff",
                    border: todayViewMode === "calendar" ? "1px solid #60a5fa" : "1px solid rgba(255,255,255,0.25)",
                    borderRadius: "10px",
                    padding: "6px 14px",
                    fontWeight: "700",
                    fontSize: "12.5px",
                    cursor: "pointer"
                  }}
                  onClick={() => setTodayViewMode("calendar")}
                >
                  📅 Calendar View
                </button>
                <button
                  type="button"
                  className={`secondary-btn ${todayViewMode === "queue" ? "active" : ""}`}
                  style={{
                    background: todayViewMode === "queue" ? "var(--stitch-blue, #2563EB)" : "rgba(255,255,255,0.12)",
                    color: "#ffffff",
                    border: todayViewMode === "queue" ? "1px solid #60a5fa" : "1px solid rgba(255,255,255,0.25)",
                    borderRadius: "10px",
                    padding: "6px 14px",
                    fontWeight: "700",
                    fontSize: "12.5px",
                    cursor: "pointer"
                  }}
                  onClick={() => setTodayViewMode("queue")}
                >
                  📋 Today's Queue ({todayVisits.length})
                </button>
                <button className="secondary-btn" onClick={() => handleExportCSV("visits")}>
                  📥 Export (CSV)
                </button>
              </div>
            </div>

            {todayViewMode === "calendar" && (
              <PatientVisitCalendar
                visits={todayVisits}
                isDoctorView={true}
                onSelectVisit={(v) => openPatientProfile(v.patientId)}
                onScheduleAppointment={() => selectDoctorTab("new-patient")}
              />
            )}

            {todayViewMode === "queue" && (
              <>
                {/* Mobile Single-Strip Compact Layout */}
                <div className="today-visits-mobile-list hide-on-desktop">
                  {todayVisits.map(v => (
                    <div
                      key={v.visitId}
                      className="today-visit-strip-card"
                      onClick={() => openPatientProfile(v.patientId)}
                    >
                      <div className="today-visit-strip-left">
                        <div className="today-visit-strip-top">
                          <span className="today-visit-strip-time">🕒 {cleanTimeOnly(v.time) || "Scheduled"}</span>
                          <span className="visit-count-tag">Visit #{v.visitNumber}</span>
                          <span className="patient-id-badge">{v.patientId}</span>
                        </div>
                        <div className="today-visit-strip-name">{v.patientName || "Patient"}</div>
                        <div className="today-visit-strip-meta">
                          <span>📞 +91 {v.phone}</span>
                          {v.fee && <span style={{ color: "#059669", fontWeight: "800" }}>• {String(v.fee).startsWith("₹") ? v.fee : `₹${v.fee}`}</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="table-action-btn"
                        style={{ flexShrink: 0, background: "#0284c7", color: "#ffffff", border: "none", borderRadius: "8px", padding: "8px 12px", fontWeight: "800", fontSize: "12px" }}
                        onClick={(e) => {
                          e.stopPropagation();
                          openPatientProfile(v.patientId);
                        }}
                      >
                        Open ➔
                      </button>
                    </div>
                  ))}
                  {todayVisits.length === 0 && (
                    <div style={{ background: "#ffffff", borderRadius: "12px", padding: "18px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                      No visits recorded for today yet.
                    </div>
                  )}
                </div>

                {/* Desktop Table Layout */}
                <div className="table-responsive hide-on-mobile">
                  <table className="doctor-table">
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Patient ID</th>
                        <th>Patient Name</th>
                        <th>Phone</th>
                        <th>Visit No</th>
                        <th>Reason / Treatment</th>
                        <th>Doctor</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {todayVisits.map(v => (
                        <tr key={v.visitId}>
                          <td className="nowrap-cell"><strong>{cleanTimeOnly(v.time) || "Scheduled"}</strong></td>
                          <td className="nowrap-cell"><span className="patient-id-badge">{v.patientId}</span></td>
                          <td>{v.patientName}</td>
                          <td className="nowrap-cell">+91 {v.phone}</td>
                          <td className="nowrap-cell"><span className="visit-count-tag">Visit #{v.visitNumber}</span></td>
                          <td>{v.reason}</td>
                          <td>Dr. Satyam Vishwakarma</td>
                          <td className="nowrap-cell">
                            <button className="table-action-btn" onClick={() => openPatientProfile(v.patientId)}>
                              Open Profile
                            </button>
                          </td>
                        </tr>
                      ))}
                      {todayVisits.length === 0 && (
                        <tr>
                          <td colSpan="8" className="empty-cell">No visits recorded for today yet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}


        {/* ================= 6. ONLINE BOOKINGS & ENQUIRIES ================= */}
        {activeTab === "enquiries" && (
          <div className="enquiries-view">
            <div className="section-header-row enquiries-modern-banner">
              {(() => {
                const firstTimeLeads = enquiries.filter(e => isWebsiteConsultationLead(e));
                const activeCount = firstTimeLeads.filter(e => e.status !== "Hidden" && e.status !== "Hidden / Spam" && e.status !== "Completed" && !isEnquiryEnrolled(e)).length;
                return (
                  <div className="enq-banner-copy">
                    <span className="enq-banner-eyebrow">FIRST-TIME ONLINE BOOKING LEADS • GOOGLE SHEET SYNCED</span>
                    <h2>Website Consultation Leads</h2>
                    <div className="enq-banner-counts">
                      <span className="enq-count-pill active">{activeCount} Active</span>
                      <span className="enq-count-pill total">{firstTimeLeads.length} Total</span>
                    </div>
                  </div>
                );
              })()}
              <div className="enq-banner-actions">
                <button
                  type="button"
                  className={`secondary-btn enq-banner-btn vindhy-refresh-btn ${isDoctorRefreshing ? "is-syncing" : ""} ${doctorRefreshDone ? "is-refresh-done" : ""}`}
                  onClick={handleDoctorFullRefresh}
                  disabled={isDoctorRefreshing}
                >
                  <RefreshCircleIcon syncing={isDoctorRefreshing} done={doctorRefreshDone} size={15} />
                  <span>{isDoctorRefreshing ? "Syncing..." : doctorRefreshDone ? "Synced!" : "Sync Sheet"}</span>
                </button>
                <button className="secondary-btn enq-banner-btn" onClick={() => handleExportCSV("enquiries")}>
                  📥 Export CSV
                </button>
              </div>
            </div>

            {leadActionToast && (
              <div className="doctor-toast-alert" style={{ background: "linear-gradient(135deg, #2E6CF6 0%, #1D56E0 100%)", color: "#ffffff", padding: "12px 18px", borderRadius: "12px", marginBottom: "16px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "space-between", boxShadow: "0 6px 18px rgba(29, 86, 224, 0.3)" }}>
                <span>{leadActionToast}</span>
                <button onClick={() => setLeadActionToast("")} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer", fontSize: "16px" }}>✕</button>
              </div>
            )}

            {/* Segmented Leads Navigation Sub-Tabs */}
            <div className="enquiry-subtabs-bar">
              {(() => {
                const firstTimeLeads = enquiries.filter(e => isWebsiteConsultationLead(e));
                const activeCount = firstTimeLeads.filter(e => e.status !== "Hidden" && e.status !== "Hidden / Spam" && e.status !== "Completed" && !isEnquiryEnrolled(e)).length;
                const convertedCount = firstTimeLeads.filter(e => isEnquiryEnrolled(e) || e.status === "Completed").length;
                const hiddenCount = firstTimeLeads.filter(e => e.status === "Hidden" || e.status === "Hidden / Spam").length;
                const allCount = firstTimeLeads.length;
                return (
                  <>
                    <button
                      type="button"
                      className={`subtab-btn enq-subtab-pill ${enquirySubTab === "active" ? "active" : ""}`}
                      onClick={() => setEnquirySubTab("active")}
                    >
                      📌 Active ({activeCount})
                    </button>
                    <button
                      type="button"
                      className={`subtab-btn enq-subtab-pill tone-green ${enquirySubTab === "converted" ? "active" : ""}`}
                      onClick={() => setEnquirySubTab("converted")}
                    >
                      ✅ Converted ({convertedCount})
                    </button>
                    <button
                      type="button"
                      className={`subtab-btn enq-subtab-pill tone-amber ${enquirySubTab === "hidden" ? "active" : ""}`}
                      onClick={() => setEnquirySubTab("hidden")}
                    >
                      👁️ Hidden ({hiddenCount})
                    </button>
                    <button
                      type="button"
                      className={`subtab-btn enq-subtab-pill tone-slate ${enquirySubTab === "all" ? "active" : ""}`}
                      onClick={() => setEnquirySubTab("all")}
                    >
                      📑 All ({allCount})
                    </button>
                  </>
                );
              })()}
            </div>

            {/* Leads Search Bar */}
            <div className="enq-search-wrap">
              <span className="enq-search-icon" aria-hidden="true">🔍</span>
              <input
                type="search"
                className="enq-search-input"
                placeholder="Search leads by Patient Name, Phone, Pain Area, or Symptoms..."
                value={enquirySearchQuery}
                onChange={(e) => setEnquirySearchQuery(e.target.value)}
              />
              {enquirySearchQuery && (
                <button type="button" className="enq-search-clear" onClick={() => setEnquirySearchQuery("")}>✕</button>
              )}
            </div>

            {/* Clean, Separated Cards Grid */}
            {(() => {
              const filteredLeads = enquiries.filter(e => {
                if (!isWebsiteConsultationLead(e)) return false;
                const isHidden = e.status === "Hidden" || e.status === "Hidden / Spam";
                const isConverted = isEnquiryEnrolled(e) || e.status === "Completed";

                if (enquirySubTab === "active" && (isHidden || isConverted || e.status === "Completed")) return false;
                if (enquirySubTab === "converted" && !isConverted) return false;
                if (enquirySubTab === "hidden" && !isHidden) return false;

                const q = (enquirySearchQuery || "").trim().toLowerCase();
                if (!q) return true;
                const cleanPhone = String(e.phone || "").replace(/\D/g, "");
                const nameMatch = (e.name || e.patientName || "").toLowerCase().includes(q);
                const phoneMatch = cleanPhone.includes(q);
                const painMatch = (e.painArea || "").toLowerCase().includes(q);
                const concernMatch = (e.concern || "").toLowerCase().includes(q);
                const dateMatch = (e.date || "").includes(q);
                return nameMatch || phoneMatch || painMatch || concernMatch || dateMatch;
              });

              if (filteredLeads.length === 0) {
                return (
                  <div className="empty-state-box" style={{ padding: "40px 20px", textAlign: "center", background: "var(--card-bg, #ffffff)", borderRadius: "12px", border: "1px dashed var(--border-color, #cbd5e1)" }}>
                    <div style={{ fontSize: "36px", marginBottom: "10px" }}>
                      {enquirySubTab === "hidden" ? "👁️" : enquirySubTab === "converted" ? "✅" : "📭"}
                    </div>
                    <h3 style={{ margin: "0 0 6px 0", color: "var(--text-primary)" }}>
                      {enquirySubTab === "hidden"
                        ? "No Hidden Leads"
                        : enquirySubTab === "converted"
                          ? "No Converted Leads Yet"
                          : enquirySearchQuery
                            ? "No matching leads found"
                            : "No active website consultation requests"}
                    </h3>
                    <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "14px" }}>
                      {enquirySubTab === "hidden"
                        ? "Any leads you hide will appear here for reference or restoration."
                        : "Website consultation bookings will appear here in real-time."}
                    </p>
                  </div>
                );
              }

              return (
                <div className="leads-cards-container leads-cards-modern-grid">
                  {filteredLeads.map(e => {
                    const isHidden = e.status === "Hidden" || e.status === "Hidden / Spam";
                    const isConverted = e.status === "Converted";
                    const isLinked = String(e.status || "").startsWith("Linked:");
                    const isExistingAppt = isExistingPatientBooking(e);
                    const isApptPending = e.status === "Pending Approval" || e.status === "Pending" || e.status === "Requested";
                    const isApptApproved = e.status === "Approved" || e.status === "Confirmed" || e.status === "Booked";
                    const isApptRejected = e.status === "Rejected";
                    const cleanPhone = String(e.phone || "").replace(/\D/g, "").slice(-10);
                    const matchedExistingPt = patients.find(
                      (p) =>
                        (e.patientId && p.patientId === e.patientId) ||
                        (e.linkedPatientId && p.patientId === e.linkedPatientId) ||
                        (cleanPhone && p.phone && String(p.phone).replace(/\D/g, "").slice(-10) === cleanPhone)
                    );
                    const patientName = (
                      e.name ||
                      e.patientName ||
                      e.fullName ||
                      matchedExistingPt?.name ||
                      "Patient (Online Lead)"
                    ).trim();
                    const { age: leadAge, gender: leadGender } = parseLeadAgeGender(e, matchedExistingPt);
                    const matchedPatient = matchedExistingPt || patients.find(
                      (p) =>
                        (e.patientId && p.patientId === e.patientId) ||
                        (cleanPhone && p.phone && String(p.phone).replace(/\D/g, "").slice(-10) === cleanPhone) ||
                        (p.name && patientName && p.name.trim().toLowerCase() === patientName.trim().toLowerCase())
                    );

                    return (
                      <div
                        key={e.id}
                        className={`lead-card-premium lead-card-modern ${isApptRejected ? "is-rejected" : isApptApproved || isConverted ? "is-approved" : isApptPending ? "is-pending" : isHidden ? "is-hidden" : ""}`}
                      >
                        {/* Top Meta Bar */}
                        <div className="lead-card-top-bar">
                          <div className="lead-date-meta">
                            <span>📅 {cleanDateOnly(e.date)}</span>
                            {e.time && <span>• ⏰ {cleanTimeOnly(e.time) || e.time}</span>}
                          </div>

                          <span
                            className="lead-status-badge"
                            style={{
                              background: isApptRejected ? "#fee2e2" : isApptApproved ? "#dcfce7" : isApptPending ? "#EFF6FF" : isHidden ? "#fef3c7" : isConverted ? "#dcfce7" : isLinked ? "#f3e8ff" : "#DBEAFE",
                              color: isApptRejected ? "#991b1b" : isApptApproved ? "#166534" : isApptPending ? "#1E40AF" : isHidden ? "#92400e" : isConverted ? "#166534" : isLinked ? "#6b21a8" : "#1E40AF",
                              border: isApptPending ? "1px solid #93C5FD" : "1px solid rgba(29, 86, 224, 0.16)"
                            }}
                          >
                            {isApptRejected
                              ? "❌ Rejected"
                              : isApptApproved
                                ? "✅ Approved Appointment"
                                : isApptPending
                                  ? `⏳ ${matchedExistingPt ? `Existing (${matchedExistingPt.patientId})` : "Appointment"} • Pending`
                                  : isHidden
                                    ? "👁️ Hidden"
                                    : isConverted
                                      ? "✅ Converted"
                                      : isLinked
                                        ? e.status
                                        : "⚡ New Lead"}
                          </span>
                        </div>

                        {/* Patient Name, Age, Gender & Contact Header */}
                        <div className="lead-card-identity">
                          <div className="lead-identity-left">
                            <h3>👤 {patientName}</h3>
                            <div className="lead-age-gender-row">
                              <span>🎂 {leadAge ? `${leadAge} Yrs` : "Age pending"} • ⚧️ {leadGender}</span>
                              {cleanPhone && <span>• 📞 +91 {cleanPhone}</span>}
                            </div>
                          </div>

                          {cleanPhone && (
                            <div className="lead-quick-contact-row">
                              <a href={`tel:${cleanPhone}`} className="lead-qc-btn call">📞 Call</a>
                              <a
                                href={`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hello ${patientName}, thank you for contacting Vindhy Physiotherapy & Rehab Center. Dr. Satyam Vishwakarma is reviewing your consultation booking for ${e.painArea || "Physiotherapy"}.`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="lead-qc-btn wa"
                              >
                                💬 WhatsApp
                              </a>
                            </div>
                          )}
                        </div>

                        {/* Clinical Details */}
                        <div className="lead-clinical-grid">
                          <div className="lead-clinical-item">
                            <span className="lci-label">Pain / Condition</span>
                            <span className="lci-val pill">🩺 {e.painArea || "General Physiotherapy"}</span>
                          </div>
                          <div className="lead-clinical-item">
                            <span className="lci-label">Preferred Date</span>
                            <span className="lci-val">📅 {cleanDateOnly(e.appointmentDate) || "Flexible"}</span>
                          </div>
                          {e.concern && (
                            <div className="lead-concern-quote">"{e.concern}"</div>
                          )}
                        </div>

                        {/* Pending / Approved / Rejected Banner Toolbar if applicable */}
                        {(isApptPending || isExistingAppt) && !isApptApproved && !isApptRejected && (
                          <div className="lead-approval-row">
                            <button
                              type="button"
                              className="lead-grid-btn btn-approve"
                              onClick={() => openTimingApprovalModal({ ...e, name: patientName, phone: cleanPhone, patientId: matchedExistingPt?.patientId || e.patientId || e.linkedPatientId })}
                            >
                              ✅ Approve
                            </button>
                            <button
                              type="button"
                              className="lead-grid-btn btn-reject"
                              onClick={() => openRejectAppointmentModal({ ...e, name: patientName, phone: cleanPhone, patientId: matchedExistingPt?.patientId || e.patientId || e.linkedPatientId })}
                            >
                              ❌ Reject
                            </button>
                          </div>
                        )}

                        {(isApptApproved || isApptRejected) && (
                          <div className="lead-informed-box">
                            {isApptRejected && e.rejectionReason && (
                              <div className="lead-rejection-reason">📝 Reason: {e.rejectionReason}</div>
                            )}
                            <div className="lead-approval-row">
                              {cleanPhone && (
                                <a
                                  href={getAppointmentWhatsAppUrl({ ...e, name: patientName, phone: cleanPhone }, isApptRejected ? "rejected" : "approved")}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="appt-inform-wa-btn lead-grid-btn btn-wa-inform"
                                >
                                  💬 Inform WhatsApp
                                </a>
                              )}
                              <button
                                type="button"
                                className="lead-grid-btn btn-done"
                                onClick={() => {
                                  setEnquiries(prev => prev.map(item => item.id === e.id ? { ...item, status: "Completed" } : item));
                                  setLeadActionToast(`✓ Appointment for ${patientName} moved to Completed archive.`);
                                  setTimeout(() => setLeadActionToast(""), 3500);
                                  api.updateEnquiryStatus(e.id, "Completed");
                                }}
                              >
                                ✓ Done
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Clean 2x2 Action Buttons Grid (All 4 buttons visible & matched in height) */}
                        <div className="lead-actions-grid-2x2">
                          {matchedPatient ? (
                            <button
                              type="button"
                              className="lead-grid-btn btn-primary-intake"
                              onClick={() => openQuickDailyVisitModal(matchedPatient)}
                              title={`Log session for enrolled patient ${matchedPatient.name}`}
                            >
                              🩺 Visit #{(matchedPatient.totalVisits || 0) + 1}
                            </button>
                          ) : !isConverted ? (
                            <button
                              type="button"
                              className="lead-grid-btn btn-primary-intake"
                              onClick={() => openQuickConvertModal(e)}
                            >
                              📥 Direct Intake
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="lead-grid-btn btn-converted-ok"
                              disabled
                            >
                              ✅ Enrolled
                            </button>
                          )}

                          {!isConverted && !isLinked ? (
                            <button
                              type="button"
                              className="lead-grid-btn btn-link-pt"
                              onClick={() => {
                                if (patients.length === 0) fetchPatients();
                                setLinkingEnquiry(e);
                                setLinkSearchQuery("");
                              }}
                              title="Link to an existing registered patient record"
                            >
                              🔗 Link Patient
                            </button>
                          ) : (
                            <a
                              href={`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hello ${patientName}, reminder from Vindhy Physiotherapy & Rehab Center.`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="lead-grid-btn btn-wa-inform"
                            >
                              💬 Message
                            </a>
                          )}

                          <button
                            type="button"
                            className={`lead-grid-btn ${isHidden ? "btn-unhide" : "btn-hide"}`}
                            onClick={() => isHidden ? handleUnhideEnquiry(e) : handleHideEnquiry(e)}
                            title={isHidden ? "Restore to Active Leads" : "Hide this lead into separate Hidden section"}
                          >
                            {isHidden ? "↩️ Unhide" : "👁️ Hide"}
                          </button>

                          <button
                            type="button"
                            className="lead-grid-btn btn-delete"
                            onClick={() => handleDeleteEnquiry(e)}
                            title="Permanently delete lead from Google Sheet & all devices"
                          >
                            ✕ Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            {/* Interactive Direct Intake Modal (Website Lead -> Waiting Queue with ₹200 Default) */}
            {convertingLead && (
              <div className="patient-submodal-overlay" onClick={() => setConvertingLead(null)}>
                <div className="patient-submodal-card direct-intake-modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "560px", width: "95%" }}>
                  <div className="direct-intake-hero-head">
                    <div>
                      <span className="direct-intake-badge" style={{ color: "#FFFFFF" }}>⏳ WEBSITE LEAD → WAITING QUEUE</span>
                      <h3 style={{ color: "#FFFFFF" }}>📥 Direct Intake Patient</h3>
                      <p style={{ color: "#DBEAFE" }}>Review details below, set consultation fee (Default ₹200), and send directly to Waiting Queue.</p>
                    </div>
                    <button type="button" className="direct-intake-close-btn" onClick={() => setConvertingLead(null)} aria-label="Close Direct Intake">✕</button>
                  </div>

                  <form onSubmit={handleDirectEnrollSubmit} className="direct-intake-form-body">
                    <div className="di-two-col">
                      <label className="di-field-label">
                        <span>Patient Full Name *</span>
                        <input
                          type="text"
                          required
                          value={convertingLeadForm.name}
                          onChange={(e) => setConvertingLeadForm({ ...convertingLeadForm, name: e.target.value })}
                          placeholder="Full name"
                        />
                      </label>

                      <label className="di-field-label">
                        <span>Mobile Number *</span>
                        <input
                          type="tel"
                          required
                          maxLength="10"
                          value={convertingLeadForm.phone}
                          onChange={(e) => setConvertingLeadForm({ ...convertingLeadForm, phone: e.target.value.replace(/\D/g, "").slice(-10) })}
                          placeholder="10-digit mobile"
                        />
                      </label>
                    </div>

                    <div className="di-two-col">
                      <label className="di-field-label">
                        <span className="di-label-row">
                          <span>Age (Years)</span>
                          {convertingLeadForm.age && (
                            <span className="di-prefill-pill">✓ Prefilled</span>
                          )}
                        </span>
                        <input
                          type="number"
                          min="1"
                          max="120"
                          placeholder="e.g. 35"
                          value={convertingLeadForm.age}
                          onChange={(e) => setConvertingLeadForm({ ...convertingLeadForm, age: e.target.value })}
                        />
                      </label>

                      <div className="di-field-label">
                        <span>Gender *</span>
                        <div className="di-chip-row">
                          {["Male", "Female", "Other"].map((gOpt) => (
                            <button
                              key={gOpt}
                              type="button"
                              className={`di-choice-chip ${convertingLeadForm.gender === gOpt ? "active" : ""}`}
                              onClick={() => setConvertingLeadForm({ ...convertingLeadForm, gender: gOpt })}
                            >
                              {gOpt}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="di-two-col">
                      <label className="di-field-label">
                        <span>Pain Area / Condition *</span>
                        <input
                          type="text"
                          required
                          value={convertingLeadForm.reasonForVisit}
                          onChange={(e) => setConvertingLeadForm({ ...convertingLeadForm, reasonForVisit: e.target.value })}
                          placeholder="e.g. Lower Back & Sciatica"
                        />
                      </label>

                      <label className="di-field-label">
                        <span>Address / City</span>
                        <input
                          type="text"
                          value={convertingLeadForm.address}
                          onChange={(e) => setConvertingLeadForm({ ...convertingLeadForm, address: e.target.value })}
                          placeholder="Vindhyachal, Mirzapur"
                        />
                      </label>
                    </div>

                    <div className="di-fee-box">
                      <div className="di-fee-top">
                        <span>💳 Consultation Fee (₹)</span>
                        <strong className="di-fee-preview">₹{String(convertingLeadForm.fee ?? "200").replace(/[^\d]/g, "") || "200"}</strong>
                      </div>
                      <PaymentModeSlider
                        compact
                        label="Payment Mode"
                        value={convertingLeadForm.paymentMode || "Cash"}
                        onChange={(mode) => setConvertingLeadForm({ ...convertingLeadForm, paymentMode: mode })}
                      />
                      <div className="di-chip-row">
                        {[
                          { val: "200", label: "₹200 (Default)" },
                          { val: "300", label: "₹300" },
                          { val: "500", label: "₹500" },
                          { val: "0", label: "₹0 (Free)" }
                        ].map((chip) => {
                          const numericCur = String(convertingLeadForm.fee ?? "").replace(/[^\d]/g, "");
                          return (
                            <button
                              key={chip.val}
                              type="button"
                              className={`di-choice-chip ${numericCur === chip.val ? "active" : ""}`}
                              onClick={() => setConvertingLeadForm({ ...convertingLeadForm, fee: chip.val })}
                            >
                              {chip.label}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="number"
                        min="0"
                        max="50000"
                        value={String(convertingLeadForm.fee ?? "").replace(/[^\d]/g, "")}
                        onChange={(e) => setConvertingLeadForm({ ...convertingLeadForm, fee: e.target.value.replace(/[^\d]/g, "") })}
                        placeholder="200"
                        className="di-fee-input"
                      />
                    </div>

                    <div className="di-actions-row">
                      <button
                        type="button"
                        className="di-cancel-btn"
                        onClick={() => setConvertingLead(null)}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="di-submit-btn"
                        disabled={convertLoading}
                      >
                        {convertLoading ? "⏳ Adding to Waiting Queue..." : "📥 Confirm & Add to Waiting Queue →"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Link Enquiry to Patient Modal */}
            {linkingEnquiry && (
              <div className="patient-submodal-overlay doctor-link-overlay" onClick={() => setLinkingEnquiry(null)}>
                <div className="patient-submodal-card doctor-link-modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "540px", width: "94%" }}>
                  <div className="submodal-head">
                    <h3>Link Enquiry to Existing Patient</h3>
                    <button className="submodal-close" onClick={() => setLinkingEnquiry(null)}>✕</button>
                  </div>
                  <p className="submodal-desc" style={{ marginTop: "4px", fontSize: "13px", color: "#64748b" }}>
                    Link enquiry from <strong>{linkingEnquiry.name}</strong> (+91 {linkingEnquiry.phone}) to an existing patient file to prevent duplicate patient IDs.
                  </p>

                  <div style={{ margin: "14px 0 10px 0" }}>
                    <input
                      type="text"
                      placeholder="Search patient by Name, ID, or Phone..."
                      value={linkSearchQuery}
                      onChange={(e) => setLinkSearchQuery(e.target.value)}
                      style={{ width: "100%", padding: "10px 14px", borderRadius: "10px", border: "1.5px solid #cbd5e1", fontSize: "14px", boxSizing: "border-box" }}
                      autoFocus
                    />
                  </div>

                  <div style={{ maxHeight: "280px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "8px", paddingRight: "4px" }}>
                    {patients
                      .filter(p => {
                        const q = (linkSearchQuery || "").trim().toLowerCase();
                        if (!q) return true;
                        const matchName = (p.name || "").toLowerCase().includes(q);
                        const matchId = (p.patientId || "").toLowerCase().includes(q);
                        const matchPhone = (p.phone ? String(p.phone) : "").includes(q);
                        return matchName || matchId || matchPhone;
                      })
                      .slice(0, 15)
                      .map(p => (
                        <div
                          key={p.patientId}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            padding: "10px 14px",
                            borderRadius: "10px",
                            background: "#f8fafc",
                            border: "1px solid #e2e8f0",
                            gap: "10px"
                          }}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              <strong style={{ color: "#0f172a", fontSize: "14px" }}>{p.name}</strong>
                              <span className="patient-id-badge" style={{ fontSize: "11px", fontWeight: "700" }}>{p.patientId}</span>
                            </div>
                            <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                              +91 {p.phone} • {p.age || "—"} Yrs • {p.gender || "Patient"}
                            </div>
                          </div>
                          <button
                            className="primary-btn"
                            style={{ fontSize: "12px", padding: "7px 14px", borderRadius: "8px", whiteSpace: "nowrap", flexShrink: 0 }}
                            onClick={() => handleLinkEnquiryToPatient(linkingEnquiry, p)}
                          >
                            🔗 Link Here
                          </button>
                        </div>
                      ))}

                    {patients.length === 0 && (
                      <div style={{ textAlign: "center", padding: "20px", color: "#64748b", fontSize: "13.5px" }}>
                        No existing patients found in registry yet.
                      </div>
                    )}

                    {patients.length > 0 && patients.filter(p => {
                      const q = (linkSearchQuery || "").trim().toLowerCase();
                      if (!q) return true;
                      return (p.name || "").toLowerCase().includes(q) || (p.patientId || "").toLowerCase().includes(q) || (p.phone && String(p.phone).includes(q));
                    }).length === 0 && (
                        <div style={{ textAlign: "center", padding: "20px", color: "#64748b", fontSize: "13.5px" }}>
                          No patients matching "<strong>{linkSearchQuery}</strong>".
                        </div>
                      )}
                  </div>

                  <div className="submodal-actions" style={{ marginTop: "16px", display: "flex", justifyContent: "flex-end" }}>
                    <button className="secondary-btn" onClick={() => setLinkingEnquiry(null)} style={{ padding: "8px 18px" }}>
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= 6. TODAY'S FOLLOW-UPS & SELF-BOOKED PATIENTS ================= */}
        {activeTab === "followups" && (
          <div className="followups-view">
            <div className="section-header-row">
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <h2 style={{ color: "#ffffff", fontWeight: "800", fontSize: "20px", margin: 0, textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>
                    🔔 Today's Expected Follow-Ups &amp; Self-Bookings
                  </h2>
                  <span style={{ background: "#ea580c", color: "#ffffff", padding: "3px 8px", borderRadius: "6px", fontSize: "11.5px", fontWeight: "800" }}>
                    📅 {todayKey}
                  </span>
                </div>
              </div>
              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => selectDoctorTab("dashboard")}
                  style={{ background: "rgba(255,255,255,0.12)", color: "#ffffff", border: "1px solid rgba(255,255,255,0.25)", borderRadius: "8px", padding: "6px 14px", fontWeight: "700", fontSize: "12.5px" }}
                >
                  ← Dashboard
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => { selectDoctorTab("today"); fetchTodayVisits(); }}
                  style={{ background: "rgba(255,255,255,0.12)", color: "#ffffff", border: "1px solid rgba(255,255,255,0.25)", borderRadius: "8px", padding: "6px 14px", fontWeight: "700", fontSize: "12.5px" }}
                >
                  📅 Clinical Calendar
                </button>
                <button
                  type="button"
                  className={`primary-btn vindhy-refresh-btn ${isDoctorRefreshing ? "is-syncing" : ""} ${doctorRefreshDone ? "is-refresh-done" : ""}`}
                  onClick={handleDoctorFullRefresh}
                  disabled={isDoctorRefreshing}
                  style={{
                    padding: "7px 14px",
                    fontSize: "12.5px",
                    fontWeight: "800",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    background: doctorRefreshDone ? "linear-gradient(135deg, #10b981 0%, #059669 100%)" : undefined
                  }}
                >
                  <RefreshCircleIcon syncing={isDoctorRefreshing} done={doctorRefreshDone} size={15} />
                  <span>{doctorRefreshDone ? "Synced!" : isDoctorRefreshing ? "Syncing..." : "Refresh"}</span>
                </button>
              </div>
            </div>

            {leadActionToast && (
              <div className="doctor-toast-alert" style={{ background: "#0878C9", color: "#ffffff", padding: "12px 18px", borderRadius: "10px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "space-between", boxShadow: "0 4px 14px rgba(8,120,201,0.3)" }}>
                <span>{leadActionToast}</span>
                <button onClick={() => setLeadActionToast("")} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer", fontSize: "16px" }}>✕</button>
              </div>
            )}

            {/* KPI Summary Cards */}
            <div className="followups-stats-grid">
              <div
                className={`followup-stat-card ${followupFilter === "all" ? "active" : ""}`}
                onClick={() => setFollowupFilter("all")}
              >
                <div className="followup-stat-icon blue">📋</div>
                <div className="followup-stat-info">
                  <span className="followup-stat-value">{todayExpectedList.length}</span>
                  <span className="followup-stat-label">Total Expected</span>
                  <span className="followup-stat-sub">Scheduled for Today</span>
                </div>
              </div>

              <div
                className={`followup-stat-card ${followupFilter === "pending" ? "active" : ""}`}
                onClick={() => setFollowupFilter("pending")}
              >
                <div className="followup-stat-icon orange">⏳</div>
                <div className="followup-stat-info">
                  <span className="followup-stat-value">{todayExpectedList.filter(i => !i.hasAttendedToday).length}</span>
                  <span className="followup-stat-label">Pending Arrival</span>
                  <span className="followup-stat-sub">Yet to check in</span>
                </div>
              </div>

              <div
                className={`followup-stat-card ${followupFilter === "doctor" ? "active" : ""}`}
                onClick={() => setFollowupFilter("doctor")}
              >
                <div className="followup-stat-icon orange">🔔</div>
                <div className="followup-stat-info">
                  <span className="followup-stat-value">{todayExpectedList.filter(i => i.isFollowUp).length}</span>
                  <span className="followup-stat-label">Doctor Follow-Ups</span>
                  <span className="followup-stat-sub">Set by Doctor</span>
                </div>
              </div>

              <div
                className={`followup-stat-card ${followupFilter === "self-booked" ? "active" : ""}`}
                onClick={() => setFollowupFilter("self-booked")}
              >
                <div className="followup-stat-icon purple">📱</div>
                <div className="followup-stat-info">
                  <span className="followup-stat-value">{todayExpectedList.filter(i => i.isSelfBooked).length}</span>
                  <span className="followup-stat-label">Self-Booked</span>
                  <span className="followup-stat-sub">Via Portal / Online</span>
                </div>
              </div>

              <div
                className={`followup-stat-card ${followupFilter === "attended" ? "active" : ""}`}
                onClick={() => setFollowupFilter("attended")}
              >
                <div className="followup-stat-icon green">✅</div>
                <div className="followup-stat-info">
                  <span className="followup-stat-value">{todayExpectedList.filter(i => i.hasAttendedToday).length}</span>
                  <span className="followup-stat-label">Visited Today</span>
                  <span className="followup-stat-sub">Completed visit</span>
                </div>
              </div>
            </div>

            {/* Controls Bar */}
            <div className="followups-controls-bar">
              <div className="followup-search-box">
                <span>🔍</span>
                <input
                  type="text"
                  placeholder="Search expected patients by name, phone, or condition..."
                  value={followupSearchQuery}
                  onChange={(e) => setFollowupSearchQuery(e.target.value)}
                />
                {followupSearchQuery && (
                  <button
                    onClick={() => setFollowupSearchQuery("")}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", fontSize: "14px" }}
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="followup-filter-pills">
                <button
                  type="button"
                  className={`followup-filter-pill ${followupFilter === "all" ? "active" : ""}`}
                  onClick={() => setFollowupFilter("all")}
                >
                  All ({todayExpectedList.length})
                </button>
                <button
                  type="button"
                  className={`followup-filter-pill ${followupFilter === "pending" ? "active" : ""}`}
                  onClick={() => setFollowupFilter("pending")}
                >
                  ⏳ Pending ({todayExpectedList.filter(i => !i.hasAttendedToday).length})
                </button>
                <button
                  type="button"
                  className={`followup-filter-pill ${followupFilter === "doctor" ? "active" : ""}`}
                  onClick={() => setFollowupFilter("doctor")}
                >
                  🔔 Doctor Follow-Ups ({todayExpectedList.filter(i => i.isFollowUp).length})
                </button>
                <button
                  type="button"
                  className={`followup-filter-pill ${followupFilter === "self-booked" ? "active" : ""}`}
                  onClick={() => setFollowupFilter("self-booked")}
                >
                  📱 Self-Booked ({todayExpectedList.filter(i => i.isSelfBooked).length})
                </button>
                <button
                  type="button"
                  className={`followup-filter-pill ${followupFilter === "attended" ? "active" : ""}`}
                  onClick={() => setFollowupFilter("attended")}
                >
                  ✅ Visited ({todayExpectedList.filter(i => i.hasAttendedToday).length})
                </button>
              </div>
            </div>

            {/* Patients List Grid */}
            <div className="followups-grid">
              {filteredExpectedList.map((item, idx) => {
                const cleanPhone = String(item.phone || "").replace(/\D/g, "").slice(-10);
                const initials = (item.patientName || "PT")
                  .split(" ")
                  .map(n => n[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase();

                const waMessage = `Namaste ${item.patientName} ji 🙏,\nThis is a gentle reminder from Dr. Satyam Vishwakarma at Vindhy Physiotherapy & Rehab Center.\n\nYour ${item.isSelfBooked ? "appointment" : "follow-up session"} is scheduled for TODAY (${todayKey}) at ${item.time || "10:30 AM"}.\nFocus: ${item.diagnosis || "Physical Therapy Rehabilitation"}\n\nPlease let us know your expected arrival time so we can keep your treatment bed ready.\nClinic: Vindhy Physiotherapy & Rehab Center, Atal Chauraha (Amravati), Vindhyachal, Mirzapur.\nSee you soon! 🏥✨`;

                return (
                  <div
                    key={`${item.patientId || item.appointmentId || idx}`}
                    className={`followup-card ${item.hasAttendedToday ? "attended" : item.isInWaitingQueue ? "in-queue" : ""}`}
                  >
                    <div>
                      {/* Card Header */}
                      <div className="followup-card-header">
                        <div className="followup-card-title-group">
                          <div className="followup-avatar">{initials}</div>
                          <div>
                            <h3 className="followup-patient-name">{item.patientName}</h3>
                            <div className="followup-patient-meta">
                              {item.patientId && item.patientId !== "New Booking" && (
                                <span className="patient-id-badge">{item.patientId}</span>
                              )}
                              {item.age && <span>{item.age} Yrs</span>}
                              {item.gender && <span>• {item.gender}</span>}
                              {cleanPhone && <span>• 📞 +91 {cleanPhone}</span>}
                            </div>
                          </div>
                        </div>

                        <div className="followup-time-badge">
                          <span>🕒 {item.time || "Scheduled"}</span>
                        </div>
                      </div>

                      {/* Expected Reason Tags */}
                      <div className="followup-type-tags" style={{ marginTop: "12px" }}>
                        {item.types.map((t, tIdx) => (
                          <span
                            key={tIdx}
                            className={`followup-type-tag ${t.includes("Self-Booked")
                              ? "self-booked"
                              : t.includes("Daily")
                                ? "daily"
                                : "doctor"
                              }`}
                          >
                            {t}
                          </span>
                        ))}
                      </div>

                      {/* Clinical Reason / Concern */}
                      <div className="followup-condition-box" style={{ marginTop: "10px" }}>
                        <div>
                          <strong>🩺 Treatment Focus / Reason:</strong>
                          <div style={{ marginTop: "2px", fontWeight: "600" }}>{item.diagnosis}</div>
                        </div>
                        {item.isSelfBooked && item.bookingStatus && (
                          <div style={{ fontSize: "11.5px", color: "var(--text-secondary)" }}>
                            <strong>Booking Status:</strong> {item.bookingStatus}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Status Strip & Actions */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      {item.hasAttendedToday ? (
                        <div className="followup-status-strip attended">
                          <span>✅ Visited Today</span>
                          <span>Visit #{item.attendedVisit?.visitNumber || "Recorded"}</span>
                        </div>
                      ) : item.isInWaitingQueue ? (
                        <div className="followup-status-strip in-queue">
                          <span>⏳ In Clinic Waiting Queue</span>
                          <span style={{ fontSize: "11px" }}>Ready for Doctor</span>
                        </div>
                      ) : (
                        <div className="followup-status-strip pending">
                          <span>🕒 Scheduled for Today</span>
                          <span style={{ fontSize: "11px" }}>Pending Arrival</span>
                        </div>
                      )}

                      {/* Self-Booked Pending Approval / Approved / Rejected Actions */}
                      {item.isSelfBooked && item.appointmentId && (item.bookingStatus === "Pending Approval" || item.bookingStatus === "Pending") && (
                        <div style={{ display: "flex", gap: "6px" }}>
                          <button
                            type="button"
                            onClick={() => openTimingApprovalModal({ ...item, appointmentId: item.appointmentId, id: item.appointmentId, date: todayKey, phone: cleanPhone })}
                            style={{
                              flex: 1,
                              background: "#16a34a",
                              color: "#ffffff",
                              border: "none",
                              borderRadius: "8px",
                              padding: "8px 10px",
                              fontSize: "12px",
                              fontWeight: "800",
                              cursor: "pointer",
                              boxShadow: "0 2px 6px rgba(22, 163, 74, 0.25)"
                            }}
                          >
                            ✅ Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => openRejectAppointmentModal({ ...item, appointmentId: item.appointmentId, id: item.appointmentId, date: todayKey, phone: cleanPhone })}
                            style={{
                              background: "#fee2e2",
                              color: "#dc2626",
                              border: "1px solid #f87171",
                              borderRadius: "8px",
                              padding: "8px 10px",
                              fontSize: "12px",
                              fontWeight: "800",
                              cursor: "pointer"
                            }}
                          >
                            ❌ Reject
                          </button>
                        </div>
                      )}
                      {item.isSelfBooked && item.appointmentId && item.bookingStatus === "Approved" && cleanPhone && (
                        <a
                          href={getAppointmentWhatsAppUrl({ ...item, date: todayKey, phone: cleanPhone }, "approved")}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "6px",
                            background: "#16a34a",
                            color: "#ffffff",
                            borderRadius: "8px",
                            padding: "8px 12px",
                            fontSize: "12px",
                            fontWeight: "800",
                            textDecoration: "none"
                          }}
                        >
                          💬 Inform Approved on WhatsApp
                        </a>
                      )}

                      {/* Card Action Buttons */}
                      <div className="followup-card-actions">
                        {cleanPhone && (
                          <a
                            href={`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(waMessage)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="whatsapp-action-btn"
                            title="Send WhatsApp Follow-up Reminder"
                          >
                            💬 WhatsApp Reminder
                          </a>
                        )}

                        {cleanPhone && (
                          <a
                            href={`tel:+91${cleanPhone}`}
                            className="profile-action-btn"
                            style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}
                            title="Call Patient"
                          >
                            📞 Call
                          </a>
                        )}

                        {item.patientRef ? (
                          <>
                            <button
                              type="button"
                              className="profile-action-btn"
                              onClick={() => openPatientProfile(item.patientId)}
                            >
                              👤 Profile
                            </button>
                            {!item.hasAttendedToday && (
                              <button
                                type="button"
                                className="visit-action-btn"
                                onClick={() => openQuickDailyVisitModal(item.patientRef)}
                                title="Record today's visit for this patient"
                              >
                                ⚡ +1 Record Visit
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            className="visit-action-btn"
                            onClick={() => {
                              setNewPatientForm({
                                name: item.patientName,
                                phone: cleanPhone,
                                age: item.age || "",
                                gender: item.gender || "Male",
                                complaint: item.diagnosis || "",
                                firstVisitReason: item.diagnosis || "Physical Therapy",
                                duration: "1 week",
                                isFirstTime: true
                              });
                              selectDoctorTab("new-patient");
                            }}
                          >
                            ➕ Enroll Patient
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredExpectedList.length === 0 && (
                <div className="followup-empty-card">
                  <div className="followup-empty-icon">🔔</div>
                  <h3 style={{ margin: "0 0 6px", color: "var(--heading)", fontSize: "16px", fontWeight: "700" }}>
                    {todayExpectedList.length === 0
                      ? `No Follow-Ups or Online Bookings Due Today (${todayKey})`
                      : `No matching patients found`}
                  </h3>
                  <p style={{ margin: 0, fontSize: "13px", color: "var(--text-secondary)" }}>
                    {todayExpectedList.length === 0
                      ? "Patients with a scheduled follow-up on today's date or who book via the patient portal will automatically show up here."
                      : "Try changing your filter pills or search terms to see all expected patients."}
                  </p>
                  {todayExpectedList.length > 0 && (
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() => { setFollowupFilter("all"); setFollowupSearchQuery(""); }}
                      style={{ marginTop: "14px", padding: "8px 18px", fontSize: "13px" }}
                    >
                      Show All Expected Patients ({todayExpectedList.length})
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= 7. SETTINGS & SYNC ================= */}
        {activeTab === "settings" && (
          <div className="settings-view">
            <div className="section-header-row">
              <div>
                <h2 style={{ color: "#ffffff", fontWeight: "800", fontSize: "20px", margin: 0, textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>Settings &amp; Cloud Synchronization</h2>
              </div>
            </div>

            <div className="settings-grid">
              <div className="settings-card">
                <h3>Change Doctor Password</h3>
                {passwordMsg.text && (
                  <div className={`status-box ${passwordMsg.isError ? "error" : "success"}`}>
                    {passwordMsg.text}
                  </div>
                )}
                <form onSubmit={handleChangePassword}>
                  <label>
                    Current Password
                    <input
                      type="password"
                      required
                      value={passwordForm.currentPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                    />
                  </label>
                  <label>
                    New Password (min 6 characters)
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                    />
                  </label>
                  <label>
                    Confirm New Password
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                    />
                  </label>
                  <button type="submit" className="primary-btn">Update Doctor Password</button>
                </form>
              </div>

              <div className="settings-card">
                <h3>Google Sheets Cloud Database</h3>
                <p>Authorized Doctor Account: <strong>{doctorInfo?.email || "shivamupsc8@gmail.com"}</strong></p>
                <div className="sync-status-indicator">
                  <div className="status-row">
                    <span>Connection Status:</span>
                    <strong className={stats.syncStatus === "Connected" ? "text-green" : "text-orange"}>
                      {stats.syncStatus}
                    </strong>
                  </div>
                  <div className="status-row">
                    <span>Active Database Engine:</span>
                    <strong className="text-green">
                      🟢 100% Google Sheets Real-Time Only
                    </strong>
                  </div>
                  <div className="status-row">
                    <span>External Databases:</span>
                    <span>Removed (Google Sheet + Drive Backup Only)</span>
                  </div>
                </div>

                {/* Google Sheet Only Mode Banner */}
                <div style={{
                  marginTop: "12px",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  background: "rgba(16, 185, 129, 0.1)",
                  border: "1.5px solid #10b981",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "10px",
                  flexWrap: "wrap"
                }}>
                  <div style={{ flex: "1 1 200px" }}>
                    <strong style={{ fontSize: "13px", display: "block", color: "var(--heading)" }}>
                      📊 100% Google Sheets Live Mode Active
                    </strong>
                    <span style={{ fontSize: "11.5px", color: "var(--text-secondary)" }}>
                      All adds, edits &amp; deletes update your Google Sheet in real time. Google Drive backup runs read-only at 11:40 PM IST for safety and never brings back deleted data.
                    </span>
                  </div>
                </div>

                {/* Automatic Nightly 11:40 PM IST Google Drive Backup Card */}
                <div style={{
                  marginTop: "12px",
                  padding: "12px 14px",
                  borderRadius: "12px",
                  background: "linear-gradient(135deg, rgba(14, 165, 233, 0.1), rgba(16, 185, 129, 0.08))",
                  border: "1.5px solid #0ea5e9"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "6px" }}>
                    <strong style={{ fontSize: "13.5px", color: "#0284c7" }}>
                      ☁️ Daily Google Drive Safety Backup (11:40 PM IST)
                    </strong>
                    <span style={{
                      fontSize: "11px",
                      fontWeight: "800",
                      padding: "2px 8px",
                      borderRadius: "999px",
                      background: driveBackupConfig.enabled ? "#dcfce7" : "#f1f5f9",
                      color: driveBackupConfig.enabled ? "#15803d" : "#64748b"
                    }}>
                      {driveBackupConfig.enabled ? "⏰ Auto 11:40 PM IST ON" : "⏸ Paused"}
                    </span>
                  </div>
                  <p style={{ margin: "0 0 10px 0", fontSize: "12px", color: "var(--text-secondary)", lineHeight: "1.45" }}>
                    Smart one-way safety snapshot at <strong>11:40 PM IST</strong> into Google Drive folder (<strong>{driveBackupConfig.folderName}</strong>). Runs automatically <strong>only if any new patient, visit, edit, or delete happened</strong> since the previous backup — skips on no-change days.
                  </p>

                  {(() => {
                    const st = String(driveBackupConfig.lastBackupStatus || "");
                    const isErr = /error|permission|failed/i.test(st);
                    if (isErr) {
                      return (
                        <div style={{ background: "#fef2f2", border: "1.5px solid #fca5a5", borderRadius: "10px", padding: "9px 11px", fontSize: "11.5px", color: "#991b1b", fontWeight: "700", marginBottom: "8px", lineHeight: "1.4" }}>
                          <div>⚠️ Drive Backup Blocked: {st.replace(/^ERROR:\s*/i, "")}</div>
                          {/permission|driveapp/i.test(st) && (
                            <div style={{ marginTop: "4px", fontWeight: "600", color: "#7f1d1d" }}>
                              1-Time Fix: Open Apps Script → Select <strong>enableNightlyDriveBackupTrigger</strong> → Click <strong>Run</strong> → <strong>Allow Drive</strong> → <strong>Deploy (New version)</strong>.
                            </div>
                          )}
                        </div>
                      );
                    }
                    if (driveBackupConfig.lastBackupAt) {
                      return (
                        <div style={{ fontSize: "11.5px", color: "#059669", fontWeight: "700", marginBottom: "8px" }}>
                          ✅ Last Backup: {driveBackupConfig.lastBackupAt} {st ? `• ${st}` : ""}
                        </div>
                      );
                    }
                    return null;
                  })()}

                  {driveBackupMsg && (
                    <div style={{ fontSize: "12px", color: driveBackupMsg.startsWith("❌") || driveBackupMsg.startsWith("⚠️") ? "#dc2626" : "#0284c7", fontWeight: "700", marginBottom: "8px" }}>
                      {driveBackupMsg}
                    </div>
                  )}

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className={driveBackupConfig.enabled ? "secondary-btn" : "primary-btn"}
                      disabled={driveBackupLoading}
                      style={{ flex: "1 1 150px", minHeight: "38px", fontSize: "12px", fontWeight: "800" }}
                      onClick={async () => {
                        setDriveBackupLoading(true);
                        const nextEnabled = !driveBackupConfig.enabled;
                        const res = await toggleNightlyDriveBackupIST(nextEnabled);
                        setDriveBackupConfig(res.config);
                        setDriveBackupMsg(
                          res.ok
                            ? (nextEnabled ? "✅ Nightly 11:40 PM IST Google Drive backup enabled!" : "⏸ Auto nightly Drive backup paused.")
                            : `❌ ${res.error || "Apps Script permission error"}`
                        );
                        setDriveBackupLoading(false);
                        setTimeout(() => setDriveBackupMsg(""), 7000);
                      }}
                    >
                      {driveBackupConfig.enabled ? "⏸ Pause 11:40 PM Auto" : "⏰ Enable 11:40 PM Auto"}
                    </button>
                    <button
                      type="button"
                      className="primary-btn"
                      disabled={driveBackupLoading}
                      style={{ flex: "1 1 170px", minHeight: "38px", fontSize: "12px", fontWeight: "800", background: "linear-gradient(135deg, #2E6CF6, #1D56E0)" }}
                      onClick={async () => {
                        setDriveBackupLoading(true);
                        setDriveBackupMsg("⏳ Creating Google Drive backup snapshot...");
                        const res = await triggerGoogleDriveBackupNow("MANUAL_BUTTON");
                        setDriveBackupConfig(res.config);
                        setDriveBackupMsg(
                          res.ok
                            ? (res.skipped ? "ℹ️ Skipped backup — no new changes since last snapshot." : "✅ Backed up cleanly to Google Drive!")
                            : `❌ ${res.error || "Backup failed in Apps Script"}`
                        );
                        setDriveBackupLoading(false);
                        setTimeout(() => setDriveBackupMsg(""), 7000);
                      }}
                    >
                      {driveBackupLoading ? "⏳ Backing Up..." : "💾 Backup to Drive Now"}
                    </button>
                    {driveBackupConfig.folderUrl && (
                      <a
                        href={driveBackupConfig.folderUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="secondary-btn"
                        style={{ minHeight: "38px", fontSize: "12px", fontWeight: "800", display: "inline-flex", alignItems: "center", textDecoration: "none", padding: "0 12px" }}
                      >
                        📂 Open Drive Folder ↗
                      </a>
                    )}
                  </div>
                </div>

                <form onSubmit={handleSaveCustomWebhook} style={{ marginTop: "15px" }}>
                  <label>
                    Google Sheets Webhook URL
                    <input
                      type="url"
                      placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                      value={customWebhookInput}
                      onChange={(e) => setCustomWebhookInput(e.target.value)}
                      style={{ fontSize: "12px" }}
                    />
                  </label>
                  {webhookSavedMsg && (
                    <div style={{ color: "#10b981", fontSize: "12px", marginBottom: "8px", fontWeight: "600" }}>
                      {webhookSavedMsg}
                    </div>
                  )}
                  <button type="submit" className="secondary-btn full-btn" style={{ marginBottom: "10px" }}>
                    💾 Save Webhook URL
                  </button>
                </form>

                <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "10px" }}>
                  <button
                    className="primary-btn full-btn"
                    style={{ background: "linear-gradient(135deg, #059669 0%, #047857 100%)", minHeight: "46px", fontSize: "14px", fontWeight: "800", boxShadow: "0 4px 12px rgba(5, 150, 105, 0.35)" }}
                    onClick={handleCleanAndRestoreFromSheets}
                    disabled={restoreLoading}
                    title="Pull all live records directly from your Google Sheets database into the website"
                  >
                    {restoreLoading ? "⏳ Pulling All Data from Sheet..." : "🔄 Sync & Pull All Live Records from Google Sheets"}
                  </button>
                  <button
                    className="secondary-btn full-btn"
                    onClick={handleManualSync}
                    disabled={syncLoading}
                    title="Manually push current local records to your Google Sheet"
                  >
                    {syncLoading ? "⏳ Sending to Google Sheets..." : "📤 Push Local Records to Google Sheets"}
                  </button>
                  <button
                    type="button"
                    className="secondary-btn full-btn"
                    style={{ background: "rgba(234, 179, 8, 0.08)", color: "#ca8a04", borderColor: "rgba(234, 179, 8, 0.3)" }}
                    onClick={async () => {
                      const defaultUrl = DEFAULT_WEBHOOK_URL;
                      setCustomWebhookInput(defaultUrl);
                      setWebhookUrl(defaultUrl);
                      setWebhookSavedMsg("⏳ Restoring clinic records from official Google Sheets database...");
                      setRestoreLoading(true);
                      try {
                        const res = await restoreFromGoogleSheets();
                        setWebhookSavedMsg(`✅ Connected! Synced with official Sheets database.`);
                        fetchStats();
                        fetchPatients();
                        fetchTodayVisits();
                      } catch (err) {
                        setWebhookSavedMsg("✅ Official Webhook Configured.");
                      } finally {
                        setRestoreLoading(false);
                        setTimeout(() => setWebhookSavedMsg(""), 5000);
                      }
                    }}
                  >
                    ⚡ Reset to Official Google Sheets Webhook
                  </button>
                </div>
              </div>

              {/* ⭐ Google Review & Patient Feedback Automation Settings */}
              <div className="settings-card" style={{ border: "1.5px solid #059669", background: "linear-gradient(180deg, rgba(5, 150, 105, 0.06) 0%, var(--bg-card, #1e293b) 100%)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
                  <span style={{ fontSize: "22px" }}>⭐</span>
                  <h3 style={{ margin: 0, color: "#10b981" }}>Google Review &amp; Patient Feedback WhatsApp Link</h3>
                </div>
                <p style={{ fontSize: "13px", color: "var(--text-secondary, #94a3b8)", margin: "0 0 14px 0" }}>
                  When any <strong>new patient</strong> completes their initial consultation, the system automatically schedules a personalized WhatsApp review request to be sent <strong>2 hours after consultation</strong> with Dr. Satyam Vishwakarma (PT).
                </p>

                <form onSubmit={handleSaveReviewUrl}>
                  <label>
                    Google Review Link / App #reviews URL
                    <input
                      type="url"
                      placeholder="https://vindhyaphysio.netlify.app/#reviews"
                      value={reviewUrlInput}
                      onChange={(e) => setReviewUrlInput(e.target.value)}
                      style={{ fontSize: "13px" }}
                    />
                  </label>
                  {reviewSavedMsg && (
                    <div style={{ color: "#10b981", fontSize: "12px", marginBottom: "8px", fontWeight: "700" }}>
                      {reviewSavedMsg}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "10px" }}>
                    <button type="submit" className="primary-btn" style={{ background: "linear-gradient(135deg, #059669 0%, #047857 100%)", flex: 1, minHeight: "42px" }}>
                      💾 Save Review Link
                    </button>
                    <a
                      href={getReviewWhatsAppUrl("9793093316", "Satyam (Test)", reviewUrlInput)}
                      target="_blank"
                      rel="noreferrer"
                      className="secondary-btn"
                      style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", minHeight: "42px" }}
                      title="Test how the message looks on WhatsApp"
                    >
                      📲 Test Message on My WhatsApp
                    </a>
                  </div>
                </form>

                {/* Live Message Preview */}
                <div style={{ marginTop: "16px", background: "rgba(0, 0, 0, 0.25)", border: "1px solid rgba(255, 255, 255, 0.1)", borderRadius: "10px", padding: "14px" }}>
                  <div style={{ fontSize: "12px", fontWeight: "700", color: "#38bdf8", marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
                    <span>💬</span> WhatsApp Message Preview (Auto-Personalized for Each Patient):
                  </div>
                  <pre
                    style={{
                      whiteSpace: "pre-wrap",
                      fontSize: "12px",
                      lineHeight: "1.5",
                      color: "var(--text, #f1f5f9)",
                      fontFamily: "inherit",
                      margin: 0,
                      background: "rgba(255,255,255,0.03)",
                      padding: "10px 12px",
                      borderRadius: "6px",
                      border: "1px solid rgba(255,255,255,0.06)"
                    }}
                  >
                    {generateReviewWhatsAppMessage("Rahul Kumar", reviewUrlInput)}
                  </pre>
                </div>
              </div>


              <div className="settings-card">
                <h3>Export Clinic Database (CSV / Excel)</h3>
                <p>Download comprehensive records of all registered patients, visit history, and website enquiries.</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "15px" }}>
                  <button className="secondary-btn" onClick={() => handleExportCSV("patients")}>
                    📥 Patients (CSV)
                  </button>
                  <button className="secondary-btn" onClick={() => handleExportCSV("visits")}>
                    📥 Visits (CSV)
                  </button>
                  <button className="secondary-btn" onClick={() => handleExportCSV("enquiries")}>
                    📥 Enquiries (CSV)
                  </button>
                </div>
              </div>

              {/* Clinic Map Location & Pin Assignment Card */}
              <div className="settings-card" style={{ gridColumn: "1 / -1" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "8px" }}>
                  <h3 style={{ margin: 0 }}>📍 Clinic Map Location & Geo-Pin</h3>
                  <span style={{ fontSize: "12px", color: "var(--emerald)", fontWeight: "600" }}>
                    Public Website Map Synced
                  </span>
                </div>
                <p>
                  As an admin/doctor, enter your clinic place name, address, or manual coordinates (Latitude & Longitude) below. The map will place an exact marker and automatically update the map on the public website.
                </p>

                {locationSavedMsg && (
                  <div style={{
                    padding: "10px 14px",
                    borderRadius: "8px",
                    background: "rgba(16, 185, 129, 0.15)",
                    border: "1px solid #10b981",
                    color: "#34d399",
                    fontSize: "13px",
                    fontWeight: "600",
                    marginBottom: "14px"
                  }}>
                    {locationSavedMsg}
                  </div>
                )}

                <form onSubmit={handleSaveClinicLocation}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "14px" }}>
                    <label>
                      Clinic Address / Place Name
                      <div style={{ display: "flex", gap: "8px", marginTop: "4px" }}>
                        <input
                          type="text"
                          placeholder="e.g. Amravati Chauraha, Vindhyachal, Mirzapur (U.P.)"
                          value={locationAddressInput}
                          onChange={(e) => setLocationAddressInput(e.target.value)}
                          required
                          style={{ flex: 1 }}
                        />
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={handleSearchPlaceLocation}
                          disabled={locationSearchLoading}
                          style={{ whiteSpace: "nowrap", padding: "0 14px", minHeight: "42px" }}
                          title="Search and auto-detect latitude and longitude"
                        >
                          {locationSearchLoading ? "Searching..." : "🔍 Locate"}
                        </button>
                      </div>
                    </label>

                    <div style={{ display: "flex", gap: "10px" }}>
                      <label style={{ flex: 1 }}>
                        Latitude (Manual)
                        <input
                          type="number"
                          step="any"
                          value={locationLatInput}
                          onChange={(e) => setLocationLatInput(e.target.value)}
                          required
                          style={{ marginTop: "4px" }}
                        />
                      </label>
                      <label style={{ flex: 1 }}>
                        Longitude (Manual)
                        <input
                          type="number"
                          step="any"
                          value={locationLngInput}
                          onChange={(e) => setLocationLngInput(e.target.value)}
                          required
                          style={{ marginTop: "4px" }}
                        />
                      </label>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "10px", marginTop: "14px", flexWrap: "wrap" }}>
                    <button type="submit" className="primary-btn" style={{ padding: "10px 22px", fontWeight: "700" }}>
                      💾 Save & Update Clinic Location Pin
                    </button>
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => {
                        if (navigator.geolocation) {
                          navigator.geolocation.getCurrentPosition(
                            (pos) => {
                              const lat = parseFloat(pos.coords.latitude.toFixed(6));
                              const lng = parseFloat(pos.coords.longitude.toFixed(6));
                              setLocationLatInput(lat);
                              setLocationLngInput(lng);
                              setLocationSavedMsg(`📍 Detected GPS: ${lat}, ${lng}. Click "Save & Update Clinic Location Pin" to apply.`);
                              setTimeout(() => setLocationSavedMsg(""), 5000);
                            },
                            (err) => alert("Could not fetch device GPS: " + err.message)
                          );
                        } else {
                          alert("Geolocation not supported on this browser.");
                        }
                      }}
                      style={{ padding: "10px 16px" }}
                      title="Fetch coordinates from phone or laptop GPS"
                    >
                      🎯 Use My Current GPS
                    </button>
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => {
                        setLocationAddressInput(DEFAULT_CLINIC_LOCATION.address);
                        setLocationLatInput(DEFAULT_CLINIC_LOCATION.lat);
                        setLocationLngInput(DEFAULT_CLINIC_LOCATION.lng);
                      }}
                      style={{ padding: "10px 16px" }}
                    >
                      ↺ Reset Default
                    </button>
                  </div>
                </form>

                {/* Live Interactive Map Preview */}
                <div style={{ marginTop: "18px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", flexWrap: "wrap", gap: "8px" }}>
                    <strong style={{ fontSize: "13px", color: "var(--text)" }}>
                      Live Clinic Marker Preview: {clinicLocation.address} ({clinicLocation.lat}, {clinicLocation.lng})
                    </strong>
                    <a
                      href={clinicLocation.mapUrl || CLINIC_SHARE_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="text-link-btn"
                      style={{ fontSize: "12px", textDecoration: "underline" }}
                    >
                      ↗ View on Google Maps
                    </a>
                  </div>
                  <ClinicLeafletMap
                    lat={clinicLocation.lat}
                    lng={clinicLocation.lng}
                    address={clinicLocation.address}
                    height="230px"
                    autoOpenPopup={true}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ================= PATIENT PROFILE MODAL (BOXY CLINICAL DESIGN WITH AVATAR) ================= */}
      {selectedPatient && (
        <div className="patient-profile-modal-overlay" style={{ overflowX: "hidden", boxSizing: "border-box" }}>
          <div className="patient-profile-card boxy-profile-card" style={{ maxWidth: "920px", width: "100%", maxHeight: "92vh", overflowY: "auto", overflowX: "hidden", borderRadius: "16px", boxSizing: "border-box" }}>

            {/* 1. MASTER TOP HEADER BOX (Clean Cobalt-Navy Hero + 2x2 Action Grid) */}
            <div className="profile-master-header-box" style={{
              position: "relative",
              background: "linear-gradient(135deg, #091E4A 0%, #0F2F7F 55%, #1D56E0 100%)",
              borderRadius: "16px",
              padding: "18px 20px",
              color: "#ffffff",
              marginBottom: "14px",
              boxShadow: "0 10px 28px rgba(15, 47, 127, 0.25)",
              border: "1px solid rgba(255, 255, 255, 0.14)"
            }}>
              {/* Top-Right Absolute Close button */}
              <button
                type="button"
                className="profile-modal-close-btn"
                onClick={() => setSelectedPatient(null)}
                style={{
                  position: "absolute",
                  top: "14px",
                  right: "14px",
                  zIndex: 10,
                  background: "rgba(255, 255, 255, 0.16)",
                  color: "#ffffff",
                  border: "1.5px solid rgba(255, 255, 255, 0.36)",
                  width: "36px",
                  height: "36px",
                  borderRadius: "10px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "16px",
                  fontWeight: "900",
                  cursor: "pointer"
                }}
                title="Close Patient Profile"
              >
                ✕
              </button>

              <div style={{ display: "flex", alignItems: "center", gap: "14px", paddingRight: "42px" }}>
                {/* Left: Vector Avatar & Patient Key Demographics */}
                <PatientAvatar patient={selectedPatient} size={66} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap", marginBottom: "5px" }}>
                    <span className="patient-id-badge large" style={{ background: "rgba(16, 185, 129, 0.22)", color: "#6ee7b7", border: "1px solid rgba(52, 211, 153, 0.55)", fontWeight: "800", fontSize: "12px", padding: "3px 9px", borderRadius: "999px" }}>
                      {selectedPatient.patientId}
                    </span>
                    <span style={{
                      fontSize: "11.5px",
                      background: selectedPatient.status === "Waiting for Doctor"
                        ? "rgba(245, 158, 11, 0.24)"
                        : (selectedPatient.status || "").toLowerCase().includes("complete")
                          ? "rgba(16, 185, 129, 0.28)"
                          : "rgba(255, 255, 255, 0.16)",
                      color: selectedPatient.status === "Waiting for Doctor"
                        ? "#fde68a"
                        : (selectedPatient.status || "").toLowerCase().includes("complete")
                          ? "#6ee7b7"
                          : "#dbeafe",
                      border: (selectedPatient.status || "").toLowerCase().includes("complete")
                        ? "1px solid rgba(110, 231, 183, 0.55)"
                        : "1px solid rgba(255,255,255,0.25)",
                      padding: "3px 9px",
                      borderRadius: "999px",
                      fontWeight: "800"
                    }}>
                      {selectedPatient.status === "Waiting for Doctor"
                        ? "⏳ Waiting Queue"
                        : (selectedPatient.status || "").toLowerCase().includes("complete")
                          ? "✅ Discharged & Recovered"
                          : (selectedPatient.status || "Active")}
                    </span>
                  </div>

                  <h2 style={{ margin: "2px 0 4px 0", fontSize: "21px", fontWeight: "900", color: "#ffffff", letterSpacing: "-0.3px", wordBreak: "break-word" }}>
                    {selectedPatient.name}
                  </h2>

                  <div style={{ fontSize: "13px", color: "#dbeafe", display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <span>{[selectedPatient.age ? `${selectedPatient.age} Yrs` : "", selectedPatient.gender || ""].filter(Boolean).join(" • ")}</span>
                    {selectedPatient.phone && (
                      <a
                        href={`tel:+91${selectedPatient.phone}`}
                        style={{ color: "#ffffff", background: "rgba(255,255,255,0.14)", border: "1px solid rgba(255,255,255,0.24)", padding: "2px 9px", borderRadius: "999px", textDecoration: "none", fontWeight: "800", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "4px" }}
                      >
                        📞 +91 {selectedPatient.phone}
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Clean Uniform 2-Column Action Grid on Master Header */}
              <div className="profile-hero-btn-grid">
                {selectedPatient.status === "Waiting for Doctor" ? (
                  <>
                    <button
                      type="button"
                      className="profile-hero-action-btn span-2"
                      style={{
                        background: "linear-gradient(135deg, #10b981, #059669)",
                        border: "none",
                        color: "#ffffff",
                        fontSize: "14px",
                        boxShadow: "0 6px 16px rgba(16, 185, 129, 0.42)"
                      }}
                      onClick={() => {
                        const targetPt = selectedPatient;
                        setSelectedPatient(null);
                        handleOpenConsultationModal(targetPt);
                      }}
                    >
                      🩺 Consult &amp; Issue Receipt
                    </button>
                    <a
                      href={`https://wa.me/91${String(selectedPatient.phone || "").replace(/\D/g, "").slice(-10)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="profile-hero-action-btn"
                      style={{ background: "rgba(37, 211, 102, 0.22)", color: "#86efac", border: "1.5px solid #4ade80" }}
                    >
                      💬 WhatsApp Chat
                    </a>
                    <button
                      type="button"
                      className="profile-hero-action-btn"
                      style={{ background: "#dc2626", color: "#ffffff", border: "1.5px solid #f87171" }}
                      onClick={() => handleDeletePatient(selectedPatient.patientId, selectedPatient.name)}
                    >
                      ✕ Delete
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="profile-hero-action-btn"
                      style={{
                        background: "rgba(255, 255, 255, 0.14)",
                        color: "#ffffff",
                        border: "1.5px solid rgba(147, 197, 253, 0.55)"
                      }}
                      onClick={() => {
                        const el = document.getElementById("doctor-receipts-hub");
                        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                    >
                      🧾 Receipts ({patientVisits.length})
                    </button>

                    {selectedPatient.status !== "Completed" ? (
                      <button
                        type="button"
                        className="profile-hero-action-btn"
                        style={{
                          background: "linear-gradient(135deg, #10b981, #059669)",
                          border: "none",
                          color: "#ffffff",
                          boxShadow: "0 4px 14px rgba(16, 185, 129, 0.4)"
                        }}
                        onClick={() => handleOneClickDailyVisit(selectedPatient)}
                        title="1-Tap Instant Daily Visit: Auto marks attendance, green calendar day & slip"
                      >
                        ⚡ 1-Click Today's Visit
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="profile-hero-action-btn"
                        style={{ background: "rgba(255, 255, 255, 0.16)", color: "#e0f2fe", border: "1.5px solid rgba(147, 197, 253, 0.55)" }}
                        onClick={() => openQuickDailyVisitModal(selectedPatient)}
                      >
                        ➕ Follow-Up Visit
                      </button>
                    )}

                    {selectedPatient.status !== "Completed" && (
                      <button
                        type="button"
                        className="profile-hero-action-btn"
                        style={{ background: "rgba(255, 255, 255, 0.14)", color: "#e0f2fe", border: "1.5px solid rgba(125, 211, 252, 0.5)" }}
                        onClick={() => openQuickDailyVisitModal(selectedPatient)}
                      >
                        <span style={{ color: "#ffffff", fontWeight: 900 }}>＋</span> Custom Visit
                      </button>
                    )}

                    <a
                      href={`https://wa.me/91${String(selectedPatient.phone || "").replace(/\D/g, "").slice(-10)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="profile-hero-action-btn"
                      style={{ background: "rgba(37, 211, 102, 0.2)", color: "#86efac", border: "1.5px solid #4ade80" }}
                    >
                      💬 WhatsApp Chat
                    </a>

                    {selectedPatient.status === "Completed" ? (
                      <button
                        type="button"
                        className="profile-hero-action-btn"
                        style={{ background: "rgba(59, 130, 246, 0.26)", color: "#dbeafe", border: "1.5px solid #60a5fa" }}
                        onClick={() => handleReactivatePatient(selectedPatient)}
                      >
                        🔄 Reactivate
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="profile-hero-action-btn"
                        style={{ background: "rgba(16, 185, 129, 0.22)", color: "#6ee7b7", border: "1.5px solid #34d399" }}
                        onClick={() => handleCompletePatient(selectedPatient)}
                      >
                        🎉 Complete Course
                      </button>
                    )}

                    <button
                      type="button"
                      className="profile-hero-action-btn"
                      style={{ background: "#dc2626", color: "#ffffff", border: "1.5px solid #f87171" }}
                      onClick={() => handleDeletePatient(selectedPatient.patientId, selectedPatient.name)}
                    >
                      ✕ Delete
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="profile-body">
              {/* Show sleek Fee & Payment Mode bar inside Overview ONLY for Waiting Queue patients */}
              {selectedPatient.status === "Waiting for Doctor" && (
                <div className="profile-payment-overview-card">
                  <PaymentModeSlider
                    compact
                    label={`💳 Fee ${selectedPatient.lastFee || (selectedPatient.fee ? `₹${String(selectedPatient.fee).replace(/[^\d]/g, "")}` : "₹200")}`}
                    value={selectedPatient.paymentMode || "Cash"}
                    onChange={(mode) => handleUpdatePatientPaymentMode(selectedPatient, mode)}
                  />
                </div>
              )}
              {/* CLEAN PROFESSIONAL DISCHARGE & RECOVERY TIMELINE CARD */}
              {(selectedPatient.status === "Completed" || (selectedPatient.status || "").toLowerCase().includes("complete")) && (() => {
                const chronologicalVisits = [...(patientVisits || [])]
                  .filter(v => v && v.date)
                  .sort((a, b) => parseDateToTimestampIST(a.date) - parseDateToTimestampIST(b.date));
                const rawStart = selectedPatient.dailyCourseStartDate || chronologicalVisits[0]?.date || selectedPatient.registrationDate;
                const rawEnd = selectedPatient.treatmentCompletedDate || selectedPatient.dailyCourseEndDate || chronologicalVisits[chronologicalVisits.length - 1]?.date || rawStart;
                const startDisp = cleanDateOnly(rawStart) || "—";
                const endDisp = cleanDateOnly(rawEnd) || startDisp;
                const startTs = parseDateToTimestampIST(rawStart);
                const endTs = parseDateToTimestampIST(rawEnd);
                const durationDays = (startTs && endTs && endTs >= startTs)
                  ? Math.max(1, Math.round((endTs - startTs) / 86400000) + 1)
                  : 1;
                const totalVisitCount = Math.max(patientVisits.length, Number(selectedPatient.totalVisits) || 0, 1);
                const totalPaid = (patientVisits || []).reduce((acc, v) => {
                  const num = parseInt(String(v?.fee || "0").replace(/\D/g, ""), 10);
                  return acc + (isNaN(num) ? 0 : num);
                }, 0);
                const recCondition = selectedPatient.recoveredCondition || selectedPatient.lastDiagnosis || selectedPatient.firstVisitReason || selectedPatient.reasonForVisit || "Full Mobility Restored";

                return (
                  <div
                    className="doctor-completed-summary-card"
                    style={{
                      background: "linear-gradient(135deg, #ffffff 0%, #ecfdf5 100%)",
                      borderRadius: "16px",
                      padding: "16px 18px",
                      marginBottom: "16px",
                      boxShadow: "0 8px 24px rgba(5, 150, 105, 0.12)",
                      border: "1.5px solid #6ee7b7",
                      color: "#0f172a"
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
                      <span style={{
                        fontSize: "11px",
                        fontWeight: "900",
                        background: "#059669",
                        color: "#ffffff",
                        padding: "4px 11px",
                        borderRadius: "999px",
                        letterSpacing: "0.04em",
                        textTransform: "uppercase"
                      }}>
                        🏆 Discharged &amp; Recovered Summary
                      </span>
                      <span style={{
                        fontSize: "12px",
                        fontWeight: "800",
                        color: "#065f46",
                        background: "#d1fae5",
                        padding: "4px 10px",
                        borderRadius: "999px",
                        border: "1px solid #6ee7b7"
                      }}>
                        Completed in {totalVisitCount} {totalVisitCount === 1 ? "Visit" : "Visits"} • {durationDays} {durationDays === 1 ? "Day" : "Days"}
                      </span>
                    </div>

                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                      gap: "10px"
                    }}>
                      <div style={{ background: "#ffffff", padding: "10px 12px", borderRadius: "11px", border: "1px solid #a7f3d0" }}>
                        <span style={{ fontSize: "10.5px", color: "#047857", fontWeight: "800", display: "block", textTransform: "uppercase" }}>📅 Start Date</span>
                        <strong style={{ fontSize: "14px", color: "#0f172a" }}>{startDisp}</strong>
                      </div>
                      <div style={{ background: "#ffffff", padding: "10px 12px", borderRadius: "11px", border: "1px solid #a7f3d0" }}>
                        <span style={{ fontSize: "10.5px", color: "#047857", fontWeight: "800", display: "block", textTransform: "uppercase" }}>🏁 End / Discharge Date</span>
                        <strong style={{ fontSize: "14px", color: "#0f172a" }}>{endDisp}</strong>
                      </div>
                      <div style={{ background: "#ffffff", padding: "10px 12px", borderRadius: "11px", border: "1px solid #a7f3d0" }}>
                        <span style={{ fontSize: "10.5px", color: "#047857", fontWeight: "800", display: "block", textTransform: "uppercase" }}>🩺 Total Sessions</span>
                        <strong style={{ fontSize: "14px", color: "#0f172a" }}>{totalVisitCount} {totalVisitCount === 1 ? "Visit" : "Visits"} ({durationDays} {durationDays === 1 ? "Day" : "Days"})</strong>
                      </div>
                      <div style={{ background: "#ffffff", padding: "10px 12px", borderRadius: "11px", border: "1px solid #a7f3d0" }}>
                        <span style={{ fontSize: "10.5px", color: "#047857", fontWeight: "800", display: "block", textTransform: "uppercase" }}>🌟 Recovered Condition</span>
                        <strong style={{ fontSize: "13.5px", color: "#064e3b" }}>{recCondition}</strong>
                      </div>
                    </div>

                    <div style={{
                      marginTop: "10px",
                      paddingTop: "8px",
                      borderTop: "1px dashed #a7f3d0",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "6px",
                      fontSize: "12px",
                      color: "#065f46",
                      fontWeight: "700"
                    }}>
                      <span>✅ Recovery Outcome: Clinically Discharged by Dr. Satyam Vishwakarma</span>
                      {totalPaid > 0 && <span>💰 Total Settled: ₹{totalPaid}</span>}
                    </div>
                  </div>
                );
              })()}
              {/* 2. BOXY TILES GRID (Matching Doctor Dashboard Box Aesthetic) */}
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                gap: "12px",
                marginBottom: "16px"
              }}>

                {/* Box A: Clinical Diagnosis & Condition */}
                <div style={{
                  background: "#ffffff",
                  border: "1.5px solid #e2e8f0",
                  borderRadius: "12px",
                  padding: "14px 16px",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.04)"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                    <strong style={{ fontSize: "13px", color: "#0284c7", display: "flex", alignItems: "center", gap: "6px" }}>
                      🩺 Chief Problem & Condition
                    </strong>
                    <span style={{ fontSize: "11px", fontWeight: "800", background: "#ecfdf5", color: "#059669", padding: "2px 8px", borderRadius: "6px" }}>
                      {selectedPatient.totalVisits || (patientVisits.length > 0 ? patientVisits.length : 1)} Total Visits
                    </span>
                  </div>
                  <div style={{ fontSize: "15px", fontWeight: "800", color: "#0f172a", marginBottom: "4px" }}>
                    {selectedPatient.firstVisitReason || "Physiotherapy Rehabilitation"}
                  </div>
                  <div style={{ fontSize: "12.5px", color: "#64748b" }}>
                    <strong>Onset/Duration:</strong> {selectedPatient.duration || "Initial onset"}
                  </div>
                  {selectedPatient.complaint && (
                    <div style={{ fontSize: "12px", color: "#475569", marginTop: "6px", background: "#f8fafc", padding: "6px 8px", borderRadius: "6px", border: "1px solid #f1f5f9" }}>
                      <em>"{selectedPatient.complaint}"</em>
                    </div>
                  )}
                </div>

                {/* Box B: Patient Contact & Demographics */}
                <div style={{
                  background: "#ffffff",
                  border: "1.5px solid #e2e8f0",
                  borderRadius: "12px",
                  padding: "14px 16px",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.04)"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                    <strong style={{ fontSize: "13px", color: "#0284c7", display: "flex", alignItems: "center", gap: "6px" }}>
                      📍 Contact &amp; Demographics
                    </strong>
                    <button
                      type="button"
                      onClick={() => handleOpenEditDemographics(selectedPatient)}
                      style={{
                        background: "#e0f2fe",
                        color: "#0369a1",
                        border: "1px solid #bae6fd",
                        borderRadius: "6px",
                        padding: "3px 10px",
                        fontSize: "11.5px",
                        fontWeight: "700",
                        cursor: "pointer"
                      }}
                      title="Edit address, phone, and registration date"
                    >
                      ✏️ Edit Details
                    </button>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", fontSize: "12.5px" }}>
                    <div>
                      <span style={{ color: "#64748b", display: "block", fontSize: "11px" }}>Address</span>
                      <strong style={{ color: "#0f172a" }}>{selectedPatient.address || "Vindhyachal, Mirzapur"}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b", display: "block", fontSize: "11px" }}>Registered Date</span>
                      <strong style={{ color: "#0f172a" }}>{cleanDateOnly(selectedPatient.registrationDate)}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b", display: "block", fontSize: "11px" }}>Alt Phone</span>
                      <strong style={{ color: "#0f172a" }}>{selectedPatient.altPhone ? `+91 ${selectedPatient.altPhone}` : "None"}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b", display: "block", fontSize: "11px" }}>Emergency Contact</span>
                      <strong style={{ color: "#0f172a" }}>{selectedPatient.emergencyContact || "None"}</strong>
                    </div>
                  </div>

                  {/* Clinic Location Link & Navigation */}
                  <div style={{ marginTop: "12px", paddingTop: "10px", borderTop: "1px dashed #cbd5e1" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                      <span style={{ color: "#0369a1", fontSize: "11px", fontWeight: "800", textTransform: "uppercase" }}>
                        🏥 Clinic Location &amp; Directions
                      </span>
                      <a
                        href={CLINIC_SHARE_URL}
                        target="_blank"
                        rel="noreferrer"
                        style={{ fontSize: "11px", color: "#0284c7", fontWeight: "700", textDecoration: "none" }}
                      >
                        Open Maps ↗
                      </a>
                    </div>
                    <a
                      href={CLINIC_SHARE_URL}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: "block",
                        background: "#f0f9ff",
                        border: "1.5px solid #38bdf8",
                        borderRadius: "8px",
                        padding: "8px 10px",
                        color: "#0369a1",
                        fontSize: "12px",
                        fontWeight: "700",
                        textDecoration: "none",
                        lineHeight: "1.4"
                      }}
                    >
                      📍 Atal Chauraha (Amravati), Vindhyachal, Mirzapur, Uttar Pradesh 231001
                    </a>
                    <div style={{ fontSize: "11px", color: "#059669", fontWeight: "700", marginTop: "4px", display: "flex", alignItems: "center", gap: "4px" }}>
                      <span>👆</span>
                      <span>Click address above to open and see exact location on Google Maps</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. OFFICIAL CLINICAL RECEIPTS & INVOICING HUB */}
              <div
                id="doctor-receipts-hub"
                style={{
                  background: "linear-gradient(135deg, rgba(37, 211, 102, 0.08), rgba(2, 132, 199, 0.08))",
                  border: "1.5px solid rgba(37, 211, 102, 0.35)",
                  borderRadius: "14px",
                  padding: "16px",
                  marginBottom: "16px"
                }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
                  <div>
                    <strong style={{ color: "#15803d", fontSize: "14.5px", display: "flex", alignItems: "center", gap: "6px", fontWeight: "800" }}>
                      📄 Official Clinical Receipts &amp; Session Slips Hub
                    </strong>
                    <span style={{ fontSize: "12px", color: "#64748b" }}>
                      All daily visits &amp; packages generate authenticated receipts with Dr. Satyam Vishwakarma's signature.
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                    <span style={{ fontSize: "12px", fontWeight: "800", background: "#dcfce7", color: "#15803d", padding: "3px 10px", borderRadius: "999px", border: "1px solid #86efac" }}>
                      {patientVisits.length} Recorded Receipt(s)
                    </span>
                    <button
                      type="button"
                      onClick={() => openQuickDailyVisitModal(selectedPatient)}
                      style={{
                        background: "#059669",
                        color: "#ffffff",
                        border: "none",
                        padding: "5px 12px",
                        borderRadius: "7px",
                        fontSize: "12px",
                        fontWeight: "800",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px"
                      }}
                    >
                      ⚡ +1 New Receipt
                    </button>
                  </div>
                </div>

                {patientVisits.length === 0 ? (
                  <div style={{ background: "#ffffff", border: "1px dashed #cbd5e1", borderRadius: "10px", padding: "14px", textAlign: "center" }}>
                    <p style={{ margin: "0 0 10px 0", color: "#475569", fontSize: "13px" }}>
                      Initial patient registration completed. Click below to view the official intake registration slip.
                    </p>
                    <div style={{ display: "flex", gap: "8px", justifyContent: "center", flexWrap: "wrap" }}>
                      <button
                        className="whatsapp-share-btn"
                        style={{ minHeight: "38px", fontSize: "12.5px", padding: "8px 14px", borderRadius: "8px", fontWeight: "700" }}
                        onClick={() => {
                          const intakeVisit = {
                            visitId: `VST-${selectedPatient.patientId}-1`,
                            patientId: selectedPatient.patientId,
                            patientName: selectedPatient.name,
                            phone: selectedPatient.phone,
                            visitNumber: 1,
                            date: selectedPatient.registrationDate ? String(selectedPatient.registrationDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
                            time: "10:00 AM",
                            reason: selectedPatient.firstVisitReason || "Initial Consultation & Intake Registration",
                            complaint: selectedPatient.firstVisitReason || "Initial Consultation",
                            diagnosis: selectedPatient.firstVisitReason || "Under Evaluation",
                            treatmentNotes: "Comprehensive physical evaluation & physiotherapy management.",
                            followUpDate: selectedPatient.followUpDate || "As advised by doctor",
                            fee: selectedPatient.lastFee || "200",
                            status: "Completed",
                            doctor: "Dr. Satyam Vishwakarma"
                          };
                          handleWhatsAppDirectShare({ patient: selectedPatient, visit: intakeVisit });
                        }}
                      >
                        💬 WhatsApp Intake Slip
                      </button>
                      <button
                        className="primary-btn"
                        style={{ minHeight: "38px", fontSize: "12.5px", padding: "8px 14px", borderRadius: "8px", fontWeight: "700" }}
                        onClick={() => {
                          const intakeVisit = {
                            visitId: `VST-${selectedPatient.patientId}-1`,
                            patientId: selectedPatient.patientId,
                            patientName: selectedPatient.name,
                            phone: selectedPatient.phone,
                            visitNumber: 1,
                            date: selectedPatient.registrationDate ? String(selectedPatient.registrationDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
                            time: "10:00 AM",
                            reason: selectedPatient.firstVisitReason || "Initial Consultation & Intake Registration",
                            complaint: selectedPatient.firstVisitReason || "Initial Consultation",
                            diagnosis: selectedPatient.firstVisitReason || "Under Evaluation",
                            treatmentNotes: "Comprehensive physical evaluation & physiotherapy management.",
                            followUpDate: selectedPatient.followUpDate || "As advised by doctor",
                            fee: selectedPatient.lastFee || "200",
                            status: "Completed",
                            doctor: "Dr. Satyam Vishwakarma"
                          };
                          handleDownloadPDF({ patient: selectedPatient, visit: intakeVisit });
                        }}
                      >
                        📥 Download Intake PDF
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    {/* Quick Visit Receipt Jumper when > 2 visits */}
                    {patientVisits.length > 2 && (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "8px", padding: "6px 10px", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                        <span style={{ fontSize: "12px", color: "#475569", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                          ⚡ Quick Jump to Any Receipt:
                        </span>
                        <select
                          style={{
                            padding: "4px 10px",
                            borderRadius: "6px",
                            border: "1.5px solid #cbd5e1",
                            fontSize: "12px",
                            fontWeight: "700",
                            color: "#0f172a",
                            background: "#ffffff",
                            cursor: "pointer"
                          }}
                          onChange={(e) => {
                            const vId = e.target.value;
                            const targetVisit = patientVisits.find((v) => v.visitId === vId);
                            if (targetVisit) handleFinalizeAndIssueReceipt(selectedPatient, targetVisit);
                          }}
                          defaultValue=""
                        >
                          <option value="" disabled>-- Select Visit Receipt ({patientVisits.length} Available) --</option>
                          {patientVisits.map((v) => (
                            <option key={v.visitId} value={v.visitId}>
                              Visit #{v.visitNumber || 1} • {cleanDateOnly(v.date)} • ₹{cleanFeeAmount(v.fee, "200")}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Receipts List (Latest 2 by default, scrollable when expanded) */}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        maxHeight: showAllReceipts ? "320px" : "none",
                        overflowY: showAllReceipts ? "auto" : "visible",
                        paddingRight: showAllReceipts ? "4px" : "0"
                      }}
                    >
                      {(showAllReceipts ? patientVisits : patientVisits.slice(0, 2)).map((v) => {
                        const cleanFee = cleanFeeAmount(v.fee, "200");
                        const isPrepaid = cleanFee === "0" || String(v.fee || "").toLowerCase().includes("pkg") || String(v.fee || "").toLowerCase().includes("package");
                        const isExpanded = !!expandedVisitIds[v.visitId];

                        return (
                          <div
                            key={v.visitId}
                            style={{
                              background: "#ffffff",
                              border: isExpanded ? "2px solid #0284c7" : "1.5px solid #cbd5e1",
                              borderRadius: "10px",
                              padding: "12px 14px",
                              display: "flex",
                              flexDirection: "column",
                              gap: "10px",
                              boxShadow: "0 1px 4px rgba(0,0,0,0.03)"
                            }}
                          >
                            {/* Visit Info Header */}
                            <div style={{ display: "flex", flexDirection: "column", gap: "4px", width: "100%" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                <span style={{ fontWeight: "800", fontSize: "12px", background: "#0284c7", color: "#ffffff", padding: "2px 8px", borderRadius: "6px" }}>
                                  Visit #{v.visitNumber || 1}
                                </span>
                                <span style={{ fontWeight: "700", color: "#0f172a", fontSize: "13px" }}>
                                  📅 {cleanDateOnly(v.date)} {cleanTimeOnly(v.time) ? `(${cleanTimeOnly(v.time)})` : ""}
                                </span>
                                <span style={{ fontWeight: "800", fontSize: "12px", color: isPrepaid ? "#0284c7" : "#16a34a", background: isPrepaid ? "#e0f2fe" : "#dcfce7", padding: "2px 8px", borderRadius: "6px" }}>
                                  {isPrepaid ? "₹0 (Package Plan)" : `₹${cleanFee}`}
                                </span>
                                <span style={{
                                  fontWeight: "800",
                                  fontSize: "11px",
                                  color: normalizePaymentMode(v.paymentMode || selectedPatient?.paymentMode) === "UPI" ? "#1D4ED8" : "#047857",
                                  background: normalizePaymentMode(v.paymentMode || selectedPatient?.paymentMode) === "UPI" ? "#EFF6FF" : "#ECFDF5",
                                  border: normalizePaymentMode(v.paymentMode || selectedPatient?.paymentMode) === "UPI" ? "1px solid #93C5FD" : "1px solid #86EFAC",
                                  padding: "2px 8px",
                                  borderRadius: "999px"
                                }}>
                                  {normalizePaymentMode(v.paymentMode || selectedPatient?.paymentMode) === "UPI" ? "📲 UPI" : "💵 Cash"}
                                </span>
                              </div>
                            </div>

                            {/* Top Row: WhatsApp (50%) & Download PDF (50%) */}
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", width: "100%" }}>
                              <button
                                type="button"
                                className="whatsapp-share-btn"
                                style={{
                                  width: "100%",
                                  minHeight: "36px",
                                  padding: "6px 10px",
                                  fontSize: "12px",
                                  fontWeight: "700",
                                  borderRadius: "8px",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "5px",
                                  margin: 0
                                }}
                                onClick={() => handleWhatsAppDirectShare({ patient: selectedPatient, visit: v })}
                                title="Send WhatsApp"
                              >
                                💬 WhatsApp
                              </button>
                              <button
                                type="button"
                                className="secondary-btn"
                                style={{
                                  width: "100%",
                                  minHeight: "36px",
                                  padding: "6px 10px",
                                  fontSize: "12px",
                                  fontWeight: "700",
                                  borderRadius: "8px",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "5px",
                                  margin: 0
                                }}
                                onClick={() => handleDownloadPDF({ patient: selectedPatient, visit: v })}
                                title="Download PDF"
                              >
                                📥 PDF
                              </button>
                            </div>

                            {/* Bottom Row: View Slip (40%), Edit (40%), Cross (20%) */}
                            <div style={{ display: "grid", gridTemplateColumns: "2fr 2fr 1fr", gap: "8px", width: "100%" }}>
                              <button
                                type="button"
                                className="receipt-btn finalize-action-btn"
                                style={{
                                  width: "100%",
                                  minHeight: "36px",
                                  padding: "6px 8px",
                                  fontSize: "12px",
                                  fontWeight: "700",
                                  borderRadius: "8px",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "4px",
                                  margin: 0
                                }}
                                onClick={() => handleFinalizeAndIssueReceipt(selectedPatient, v)}
                                title="Preview official slip & WhatsApp"
                              >
                                📄 View Slip
                              </button>
                              <button
                                type="button"
                                style={{
                                  width: "100%",
                                  minHeight: "36px",
                                  background: "#f0fdf4",
                                  color: "#15803d",
                                  border: "1.5px solid #86efac",
                                  borderRadius: "8px",
                                  padding: "6px 8px",
                                  fontSize: "12px",
                                  fontWeight: "800",
                                  cursor: "pointer",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "4px",
                                  margin: 0,
                                  transition: "all 0.15s ease"
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditReceiptModal(v);
                                }}
                                title="Edit visit number or receipt details"
                              >
                                <span>✏️</span>
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                className="btn-delete"
                                style={{
                                  width: "100%",
                                  minHeight: "36px",
                                  background: "#dc2626",
                                  color: "#ffffff",
                                  border: "1.5px solid #b91c1c",
                                  borderRadius: "8px",
                                  padding: "6px 0",
                                  fontSize: "14px",
                                  fontWeight: "900",
                                  cursor: "pointer",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  margin: 0,
                                  transition: "all 0.15s ease"
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteVisit(v);
                                }}
                                title="Delete this receipt"
                              >
                                ✕
                              </button>
                            </div>

                            {/* Expandable Clinical Notes Toggle inside the Unified Card */}
                            <div
                              onClick={() => toggleVisitExpand(v.visitId)}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                paddingTop: "6px",
                                borderTop: "1px dashed #e2e8f0",
                                cursor: "pointer"
                              }}
                            >
                              <span style={{ fontSize: "11.5px", color: "#64748b" }}>
                                {v.reason || "Clinical Notes & Treatment Details"}
                              </span>
                              <span style={{ fontSize: "12px", color: "#0284c7", fontWeight: "800", display: "inline-flex", alignItems: "center", gap: "3px" }}>
                                {isExpanded ? "▲ Details" : "▼ Details"}
                              </span>
                            </div>
                            {isExpanded && (
                              <div
                                className="timeline-visit-details"
                                style={{
                                  paddingTop: "6px",
                                  borderTop: "1px dashed #cbd5e1",
                                  fontSize: "12.5px",
                                  color: "#334155",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "4px"
                                }}
                              >
                                <p style={{ margin: 0 }}><strong>Reason:</strong> {v.reason}</p>
                                {v.complaint && <p style={{ margin: 0 }}><strong>Complaint:</strong> {v.complaint}</p>}
                                {v.diagnosis && <p style={{ margin: 0 }}><strong>Diagnosis:</strong> {v.diagnosis}</p>}
                                {v.treatmentNotes && <p style={{ margin: 0, color: "#0369a1" }}><strong>Therapy Notes:</strong> {v.treatmentNotes}</p>}
                                {v.followUpDate && <p style={{ margin: 0, color: "#059669" }}><strong>Next Follow-Up:</strong> {cleanDateOnly(v.followUpDate)}</p>}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Expand/Collapse Toggle Button when > 2 visits */}
                    {patientVisits.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setShowAllReceipts((prev) => !prev)}
                        style={{
                          width: "100%",
                          marginTop: "8px",
                          padding: "8px 14px",
                          borderRadius: "8px",
                          border: showAllReceipts ? "1.5px solid #cbd5e1" : "1.5px solid #93c5fd",
                          background: showAllReceipts ? "#f8fafc" : "#eff6ff",
                          color: showAllReceipts ? "#475569" : "#0284c7",
                          fontSize: "12.5px",
                          fontWeight: "800",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "6px",
                          transition: "all 0.15s ease"
                        }}
                      >
                        {showAllReceipts
                          ? "▲ Collapse to Latest 2 Receipts Only"
                          : `▼ View All ${patientVisits.length} Receipts (Scrollable Hub)`}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Completed summary is rendered cleanly at top of profile-body above */}

              {/* 4. COLLAPSIBLE OPTIONAL DAILY REHAB COURSE PROTOCOL */}
              {selectedPatient.status !== "Completed" && (
                <details
                  className="daily-course-control-details"
                  style={{
                    background: selectedPatient.isDailyCourse ? "rgba(16, 185, 129, 0.08)" : "#f8fafc",
                    border: selectedPatient.isDailyCourse ? "1.5px solid #10b981" : "1px solid #cbd5e1",
                    borderRadius: "12px",
                    padding: "10px 14px",
                    marginBottom: "16px"
                  }}
                >
                  <summary style={{ cursor: "pointer", fontWeight: "800", fontSize: "13px", color: selectedPatient.isDailyCourse ? "#065f46" : "#334155", listStyle: "none", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                    <span>
                      {selectedPatient.isDailyCourse
                        ? `🔄 Active Daily Plan: ${selectedPatient.dailyCourseDuration || "Daily Rehab"} (${patientVisits.length}/${selectedPatient.dailyCourseTotalDays || 10} visits)`
                        : "⚙️ Optional: Daily Therapy Package / Course Plan"}
                    </span>
                    <span style={{ fontSize: "11.5px", color: "#0284c7", fontWeight: "700" }}>Tap to configure ▾</span>
                  </summary>
                  <div
                    className="daily-course-control-card"
                    style={{
                      background: selectedPatient.isDailyCourse
                        ? "linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(6, 95, 70, 0.08))"
                        : "linear-gradient(135deg, rgba(2, 132, 199, 0.08), rgba(248, 250, 252, 0.9))",
                      border: selectedPatient.isDailyCourse ? "1.5px solid #10b981" : "1.5px solid #cbd5e1",
                      borderRadius: "14px",
                      padding: "16px 18px",
                      marginTop: "10px"
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "10px" }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <span
                            style={{
                              background: selectedPatient.isDailyCourse ? "#dcfce7" : "#f1f5f9",
                              color: selectedPatient.isDailyCourse ? "#15803d" : "#475569",
                              fontWeight: "800",
                              fontSize: "12px",
                              padding: "3px 10px",
                              borderRadius: "999px",
                              border: selectedPatient.isDailyCourse ? "1px solid #86efac" : "1px solid #cbd5e1"
                            }}
                          >
                            {selectedPatient.isDailyCourse ? "🔄 Active Daily Therapy Protocol" : "⚡ Regular Daily Rehab Plan"}
                          </span>
                          {selectedPatient.isDailyCourse && (
                            <span style={{ fontSize: "12px", fontWeight: "700", color: "#065f46" }}>
                              Protocol: <strong>{selectedPatient.dailyCourseDuration || "Ongoing Daily Rehab"}</strong>
                            </span>
                          )}
                        </div>
                        <h4 style={{ margin: "6px 0 2px 0", color: "#0f172a", fontSize: "15px", fontWeight: "800" }}>
                          Auto-Consecutive Daily Follow-Ups &amp; Attendance Tracking
                        </h4>
                        <p style={{ margin: "0 0 8px 0", color: "#475569", fontSize: "12.5px", lineHeight: "1.4" }}>
                          {selectedPatient.isDailyCourse
                            ? "Patient comes per day. All consecutive daily slots are reserved on the calendar. Skipped days automatically flag as Missed."
                            : "For patients coming daily for therapy. Select duration below to auto-reserve all consecutive calendar slots."}
                        </p>

                        {selectedPatient.isDailyCourse && (
                          <div
                            style={{
                              background: "#ffffff",
                              border: "1px solid #a7f3d0",
                              borderRadius: "8px",
                              padding: "8px 12px",
                              fontSize: "12.5px",
                              color: "#065f46",
                              display: "flex",
                              alignItems: "center",
                              gap: "12px",
                              flexWrap: "wrap"
                            }}
                          >
                            <span>
                              📅 <strong>Course Period:</strong> From <strong>{selectedPatient.dailyCourseStartDate || "Start Date"}</strong> to <strong>{selectedPatient.dailyCourseEndDate || "End Date"}</strong>
                            </span>
                            <span>
                              ✅ <strong>Attended:</strong> {patientVisits.length} visits
                            </span>
                            <span>
                              ⏳ <strong>Remaining:</strong> {Math.max(0, (selectedPatient.dailyCourseTotalDays || 10) - patientVisits.length)} sessions
                            </span>
                          </div>
                        )}
                      </div>

                      <div style={{ width: "100%", marginTop: "6px" }}>
                        {selectedPatient.isDailyCourse ? (
                          planJustConfirmed ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
                              <div style={{
                                background: "#ecfdf5",
                                border: "1.5px solid #86efac",
                                borderRadius: "10px",
                                padding: "10px 14px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: "10px",
                                flexWrap: "wrap"
                              }}>
                                <div>
                                  <span style={{ fontWeight: "800", color: "#15803d", fontSize: "13px" }}>
                                    ✅ Plan Confirmed &amp; Slots Locked: {selectedPatient.dailyCourseDuration || selectedPlanLabel}
                                  </span>
                                  <div style={{ fontSize: "12px", color: "#065f46" }}>
                                    Total Package: <strong>₹{selectedPatient.packageTotalPrice || selectedPlanPrice}</strong> (₹{selectedPatient.packagePerSessionFee || Math.round((selectedPatient.packageTotalPrice || selectedPlanPrice) / (selectedPatient.dailyCourseTotalDays || selectedPlanDays || 7))}/session)
                                  </div>
                                </div>
                                <span style={{ fontSize: "11.5px", background: "#dcfce7", color: "#166534", padding: "3px 8px", borderRadius: "6px", fontWeight: "700" }}>
                                  Locked in Calendar
                                </span>
                              </div>

                              {/* 2nd step: Send on WhatsApp in the place of confirm button */}
                              <button
                                type="button"
                                onClick={handleSendDailyScheduleWhatsApp}
                                style={{
                                  width: "100%",
                                  minHeight: "46px",
                                  background: "linear-gradient(135deg, #25d366, #16a34a)",
                                  color: "#ffffff",
                                  border: "none",
                                  borderRadius: "10px",
                                  padding: "10px 16px",
                                  fontSize: "14px",
                                  fontWeight: "800",
                                  cursor: "pointer",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "8px",
                                  boxShadow: "0 4px 14px rgba(37, 211, 102, 0.45)"
                                }}
                              >
                                <span>💬 Send Schedule on WhatsApp (+91 {String(selectedPatient.phone || "").replace(/\D/g, "").slice(-10)})</span>
                              </button>

                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
                                <span style={{ fontSize: "11.5px", color: "#64748b" }}>
                                  📅 Slots reserved through <strong>{selectedPatient.dailyCourseEndDate || "completion"}</strong>.
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleDailyCourse(false)}
                                  style={{
                                    background: "#fee2e2",
                                    color: "#b91c1c",
                                    border: "1px solid #fca5a5",
                                    padding: "5px 12px",
                                    borderRadius: "6px",
                                    fontSize: "11.5px",
                                    fontWeight: "700",
                                    cursor: "pointer"
                                  }}
                                >
                                  ⏹️ End Course / Change Plan
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", marginBottom: isEditingActivePlan ? "12px" : "0" }}>
                                <button
                                  type="button"
                                  onClick={handleSendDailyScheduleWhatsApp}
                                  style={{
                                    background: "#25d366",
                                    color: "#ffffff",
                                    border: "none",
                                    padding: "9px 15px",
                                    borderRadius: "8px",
                                    fontSize: "12.5px",
                                    fontWeight: "800",
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    boxShadow: "0 2px 8px rgba(37, 211, 102, 0.3)"
                                  }}
                                >
                                  💬 Send Schedule on WhatsApp
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setIsEditingActivePlan(prev => !prev)}
                                  style={{
                                    background: isEditingActivePlan ? "#0284c7" : "#e0f2fe",
                                    color: isEditingActivePlan ? "#ffffff" : "#0369a1",
                                    border: "1.5px solid #0284c7",
                                    padding: "9px 15px",
                                    borderRadius: "8px",
                                    fontSize: "12.5px",
                                    fontWeight: "800",
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px"
                                  }}
                                >
                                  <span>{isEditingActivePlan ? "▲ Close Editor" : "✏️ Modify Rehab Plan & Dates"}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleDailyCourse(false)}
                                  style={{
                                    background: "#fee2e2",
                                    color: "#b91c1c",
                                    border: "1px solid #fca5a5",
                                    padding: "9px 14px",
                                    borderRadius: "8px",
                                    fontSize: "12px",
                                    fontWeight: "700",
                                    cursor: "pointer"
                                  }}
                                >
                                  ⏹️ End Course
                                </button>
                              </div>

                              {/* IN-PLACE PLAN MODIFICATION EDITOR (30 Days, Custom Days, Dates, Price) */}
                              {isEditingActivePlan && (
                                <div style={{
                                  marginTop: "12px",
                                  background: "linear-gradient(135deg, #ffffff 0%, #f0fdfa 100%)",
                                  border: "2px solid #0d9488",
                                  borderRadius: "14px",
                                  padding: "16px 18px",
                                  boxShadow: "0 4px 14px rgba(13, 148, 136, 0.15)"
                                }}>
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", flexWrap: "wrap", gap: "6px" }}>
                                    <strong style={{ fontSize: "13.5px", color: "#0f766e" }}>
                                      ✏️ Edit Rehabilitation Duration, Calendar Dates &amp; Fees
                                    </strong>
                                    <span style={{ fontSize: "11px", color: "#0d9488", fontWeight: "700" }}>
                                      Changes update active calendar &amp; slips immediately
                                    </span>
                                  </div>

                                  {/* Quick Duration Preset Pills */}
                                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "12px" }}>
                                    {[
                                      { days: 7, label: "7 Days (1 Wk)" },
                                      { days: 14, label: "14 Days (2 Wks)" },
                                      { days: 21, label: "21 Days (3 Wks)" },
                                      { days: 30, label: "30 Days (1 Month)" },
                                      { days: 60, label: "60 Days (2 Months)" }
                                    ].map((pill) => (
                                      <button
                                        key={pill.days}
                                        type="button"
                                        onClick={() => handleSelectPlanPill(pill.days, pill.label)}
                                        style={{
                                          padding: "6px 12px",
                                          borderRadius: "8px",
                                          border: calculatedPlanDays === pill.days ? "2px solid #0d9488" : "1px solid #cbd5e1",
                                          background: calculatedPlanDays === pill.days ? "#ccfbf1" : "#ffffff",
                                          color: calculatedPlanDays === pill.days ? "#0f766e" : "#334155",
                                          fontSize: "12px",
                                          fontWeight: calculatedPlanDays === pill.days ? "800" : "600",
                                          cursor: "pointer"
                                        }}
                                      >
                                        {pill.label}
                                      </button>
                                    ))}
                                  </div>

                                  {/* Start and End Date Inputs */}
                                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "10px", marginBottom: "12px" }}>
                                    <div style={{ background: "#ffffff", border: "1.5px solid #0284c7", borderRadius: "10px", padding: "8px 12px" }}>
                                      <label style={{ display: "block", fontSize: "11.5px", fontWeight: "800", color: "#0369a1", marginBottom: "4px" }}>
                                        📅 Start Date
                                      </label>
                                      <input
                                        type="date"
                                        value={manualPlanStart}
                                        onChange={(e) => setManualPlanStart(e.target.value)}
                                        style={{ width: "100%", padding: "6px 8px", borderRadius: "6px", border: "1px solid #94a3b8", fontSize: "13px", fontWeight: "800", color: "#0f172a" }}
                                      />
                                    </div>
                                    <div style={{ background: "#ffffff", border: "1.5px solid #0284c7", borderRadius: "10px", padding: "8px 12px" }}>
                                      <label style={{ display: "block", fontSize: "11.5px", fontWeight: "800", color: "#0369a1", marginBottom: "4px" }}>
                                        🏁 End Date
                                      </label>
                                      <input
                                        type="date"
                                        value={manualPlanEnd}
                                        onChange={(e) => setManualPlanEnd(e.target.value)}
                                        style={{ width: "100%", padding: "6px 8px", borderRadius: "6px", border: "1px solid #94a3b8", fontSize: "13px", fontWeight: "800", color: "#0f172a" }}
                                      />
                                    </div>
                                  </div>

                                  {/* Fee summary & Rate per session */}
                                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", background: "#ecfdf5", border: "1.5px solid #10b981", padding: "10px 14px", borderRadius: "10px", marginBottom: "12px" }}>
                                    <div>
                                      <strong style={{ fontSize: "13px", color: "#065f46", display: "block" }}>
                                        Duration: {calculatedPlanDays} Days
                                      </strong>
                                      <span style={{ fontSize: "11.5px", color: "#047857" }}>
                                        {formatInputDateToDisplay(manualPlanStart)} ➔ {formatInputDateToDisplay(manualPlanEnd)}
                                      </span>
                                    </div>
                                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                      <span style={{ fontSize: "12px", color: "#065f46", fontWeight: "800" }}>Total: ₹</span>
                                      <input
                                        type="number"
                                        min="0"
                                        step="50"
                                        value={selectedPlanPrice}
                                        onChange={(e) => setSelectedPlanPrice(parseInt(e.target.value, 10) || 0)}
                                        style={{ width: "88px", padding: "5px 8px", borderRadius: "6px", border: "1.5px solid #059669", fontWeight: "900", fontSize: "13px", color: "#065f46", background: "#ffffff" }}
                                      />
                                      <span style={{ fontSize: "11px", background: "#059669", color: "#ffffff", padding: "3px 6px", borderRadius: "4px", fontWeight: "800" }}>
                                        ₹{calculatedPlanDays > 0 ? Math.round(selectedPlanPrice / calculatedPlanDays) : 200}/session
                                      </span>
                                    </div>
                                  </div>

                                  {/* Save & Cancel Buttons */}
                                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await handleToggleDailyCourse(
                                          true,
                                          `${calculatedPlanDays} Days Treatment Plan`,
                                          calculatedPlanDays,
                                          selectedPlanPrice,
                                          formatInputDateToDisplay(manualPlanStart),
                                          formatInputDateToDisplay(manualPlanEnd)
                                        );
                                        setIsEditingActivePlan(false);
                                      }}
                                      style={{
                                        flex: "1 1 180px",
                                        minHeight: "42px",
                                        background: "linear-gradient(135deg, #0d9488, #0f766e)",
                                        color: "#ffffff",
                                        border: "none",
                                        borderRadius: "10px",
                                        padding: "10px 16px",
                                        fontSize: "13.5px",
                                        fontWeight: "800",
                                        cursor: "pointer",
                                        boxShadow: "0 2px 8px rgba(13, 148, 136, 0.3)"
                                      }}
                                    >
                                      💾 Save &amp; Update {calculatedPlanDays} Days Plan
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setIsEditingActivePlan(false)}
                                      style={{
                                        background: "#f1f5f9",
                                        color: "#475569",
                                        border: "1px solid #cbd5e1",
                                        borderRadius: "10px",
                                        padding: "10px 14px",
                                        fontSize: "12.5px",
                                        fontWeight: "700",
                                        cursor: "pointer"
                                      }}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        ) : (
                          <div style={{ display: "flex", flexDirection: "column", gap: "12px", width: "100%" }}>
                            <div style={{
                              background: "linear-gradient(135deg, #ffffff 0%, #f0fdfa 100%)",
                              border: "2px solid #0d9488",
                              borderRadius: "16px",
                              padding: "18px 20px",
                              boxShadow: "0 6px 20px rgba(13, 148, 136, 0.12)"
                            }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", flexWrap: "wrap", gap: "8px" }}>
                                <span style={{ fontSize: "12px", fontWeight: "800", background: "#ccfbf1", color: "#0f766e", padding: "4px 10px", borderRadius: "8px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                                  🗓️ Treatment Course Plan (Select Start &amp; End Dates)
                                </span>
                                <span style={{ fontSize: "11.5px", color: "#0f766e", fontWeight: "700" }}>Live Calendar Tracking</span>
                              </div>
                              <p style={{ fontSize: "12.5px", color: "#334155", margin: "0 0 14px 0", lineHeight: "1.5" }}>
                                Set the treatment date span manually. The calendar tracks attendance automatically: if an assessment or receipt is created on that date, it is marked <strong style={{ color: "#16a34a" }}>Green (Present)</strong>; otherwise <strong style={{ color: "#dc2626" }}>Red (Absent)</strong>.
                              </p>

                              {/* Quick Presets for New Plan Setup */}
                              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "12px" }}>
                                {[
                                  { days: 7, label: "7 Days (1 Wk)" },
                                  { days: 14, label: "14 Days (2 Wks)" },
                                  { days: 21, label: "21 Days (3 Wks)" },
                                  { days: 30, label: "30 Days (1 Month)" },
                                  { days: 60, label: "60 Days (2 Months)" }
                                ].map((pill) => (
                                  <button
                                    key={pill.days}
                                    type="button"
                                    onClick={() => handleSelectPlanPill(pill.days, pill.label)}
                                    style={{
                                      padding: "6px 12px",
                                      borderRadius: "8px",
                                      border: calculatedPlanDays === pill.days ? "2px solid #0d9488" : "1px solid #cbd5e1",
                                      background: calculatedPlanDays === pill.days ? "#ccfbf1" : "#ffffff",
                                      color: calculatedPlanDays === pill.days ? "#0f766e" : "#334155",
                                      fontSize: "12px",
                                      fontWeight: calculatedPlanDays === pill.days ? "800" : "600",
                                      cursor: "pointer"
                                    }}
                                  >
                                    {pill.label}
                                  </button>
                                ))}
                              </div>

                              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px", marginBottom: "14px" }}>
                                <div style={{ background: "#ffffff", border: "1.5px solid #0284c7", borderRadius: "12px", padding: "10px 14px", boxShadow: "0 2px 6px rgba(2, 132, 199, 0.08)" }}>
                                  <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", fontWeight: "800", color: "#0369a1", marginBottom: "6px" }}>
                                    <span>📅 Start Date *</span>
                                  </label>
                                  <input
                                    type="date"
                                    value={manualPlanStart}
                                    onChange={(e) => setManualPlanStart(e.target.value)}
                                    style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1.5px solid #94a3b8", fontSize: "14px", fontWeight: "800", color: "#0f172a", background: "#f8fafc", boxSizing: "border-box" }}
                                  />
                                </div>

                                <div style={{ background: "#ffffff", border: "1.5px solid #0284c7", borderRadius: "12px", padding: "10px 14px", boxShadow: "0 2px 6px rgba(2, 132, 199, 0.08)" }}>
                                  <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", fontWeight: "800", color: "#0369a1", marginBottom: "6px" }}>
                                    <span>🏁 End Date *</span>
                                  </label>
                                  <input
                                    type="date"
                                    value={manualPlanEnd}
                                    onChange={(e) => setManualPlanEnd(e.target.value)}
                                    style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1.5px solid #94a3b8", fontSize: "14px", fontWeight: "800", color: "#0f172a", background: "#f8fafc", boxSizing: "border-box" }}
                                  />
                                </div>
                              </div>

                              {/* Duration & Fee Summary Banner */}
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", background: "linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)", border: "2px solid #10b981", padding: "12px 16px", borderRadius: "12px", marginBottom: "14px", boxShadow: "0 2px 8px rgba(16, 185, 129, 0.15)" }}>
                                <div>
                                  <strong style={{ fontSize: "14px", color: "#065f46", display: "block", fontWeight: "900" }}>
                                    Total Course: {calculatedPlanDays} Consecutive Days
                                  </strong>
                                  <span style={{ fontSize: "12px", color: "#047857", fontWeight: "700" }}>
                                    {formatInputDateToDisplay(manualPlanStart)} ➔ {formatInputDateToDisplay(manualPlanEnd)}
                                  </span>
                                </div>

                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                  <span style={{ fontSize: "13px", color: "#065f46", fontWeight: "800" }}>Total Fee: ₹</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="50"
                                    value={selectedPlanPrice}
                                    onChange={(e) => setSelectedPlanPrice(parseInt(e.target.value, 10) || 0)}
                                    style={{ width: "96px", padding: "6px 10px", borderRadius: "8px", border: "2px solid #059669", fontWeight: "900", fontSize: "14px", color: "#065f46", background: "#ffffff" }}
                                  />
                                  <span style={{ fontSize: "11.5px", background: "#059669", color: "#ffffff", padding: "4px 8px", borderRadius: "6px", fontWeight: "800" }}>
                                    ₹{calculatedPlanDays > 0 ? Math.round(selectedPlanPrice / calculatedPlanDays) : 200}/session
                                  </span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleToggleDailyCourse(
                                  true,
                                  `${calculatedPlanDays} Days Treatment Plan`,
                                  calculatedPlanDays,
                                  selectedPlanPrice,
                                  formatInputDateToDisplay(manualPlanStart),
                                  formatInputDateToDisplay(manualPlanEnd)
                                )}
                                style={{
                                  width: "100%",
                                  minHeight: "46px",
                                  background: "linear-gradient(135deg, #0d9488, #0f766e)",
                                  color: "#ffffff",
                                  border: "none",
                                  borderRadius: "12px",
                                  padding: "12px 18px",
                                  fontSize: "14px",
                                  fontWeight: "900",
                                  cursor: "pointer",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "8px",
                                  boxShadow: "0 4px 14px rgba(13, 148, 136, 0.4)",
                                  transition: "all 0.2s ease"
                                }}
                              >
                                <span>🔒 Lock &amp; Activate {calculatedPlanDays} Days Rehab Plan</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </details>
              )}

              {/* Patient Requested Appointments & Online Bookings */}
              {(() => {
                const cleanSelectedPhone = String(selectedPatient.phone || "").replace(/\D/g, "").slice(-10);
                const statusPriority = (st) => {
                  const s = String(st || "").trim().toLowerCase();
                  if (s === "pending approval" || s === "pending" || s === "requested") return 0;
                  if (s === "approved" || s === "confirmed" || s === "booked") return 1;
                  if (s === "rejected" || s === "doctor not available" || s === "cancelled") return 2;
                  return 3;
                };
                const patientApts = (enquiries || []).filter(
                  (a) =>
                    a.linkedPatientId === selectedPatient.patientId ||
                    a.patientId === selectedPatient.patientId ||
                    (cleanSelectedPhone && a.phone && String(a.phone).replace(/\D/g, "").slice(-10) === cleanSelectedPhone)
                ).slice().sort((a, b) => statusPriority(a.status) - statusPriority(b.status));
                if (patientApts.length === 0) return null;
                return (
                  <div
                    style={{
                      background: "#ffffff",
                      border: "1.5px solid #cbd5e1",
                      borderRadius: "14px",
                      padding: "14px 16px",
                      marginBottom: "16px",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.04)"
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", flexWrap: "wrap", gap: "6px" }}>
                      <strong style={{ fontSize: "14px", color: "#0f172a" }}>
                        🗓️ Online Visit Bookings &amp; Appointment Requests ({patientApts.length})
                      </strong>
                      <span style={{ fontSize: "11.5px", color: "#475569", fontWeight: "600" }}>
                        {patientApts.length > 2 ? "Scroll inside box to view all" : "Approve, complete, reject, or revoke"}
                      </span>
                    </div>
                    <div
                      className="patient-profile-appts-scroll"
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "10px",
                        maxHeight: "340px",
                        overflowY: "auto",
                        overscrollBehavior: "contain",
                        WebkitOverflowScrolling: "touch",
                        paddingRight: "4px"
                      }}
                    >
                      {patientApts.map((apt, idx) => {
                        const aptId = apt.id || apt.enquiryId || `apt-${idx}`;
                        const aptDate = cleanDateOnly(apt.appointmentDate || apt.date);
                        const aptTime = cleanTimeOnly(apt.time) || "10:00 AM";
                        const stLower = String(apt.status || "").trim().toLowerCase();
                        const isApproved = stLower === "approved" || stLower === "confirmed" || stLower === "booked";
                        const isRejected = stLower === "rejected" || stLower === "doctor not available" || stLower === "cancelled";
                        const isCompleted = stLower === "completed";
                        const isPending = !isApproved && !isRejected && !isCompleted;

                        return (
                          <div
                            key={aptId}
                            style={{
                              background: isApproved ? "#f0fdf4" : isRejected ? "#fef2f2" : isCompleted ? "#f8fafc" : "#f8fafc",
                              border: isApproved ? "1.5px solid #86efac" : isRejected ? "1.5px solid #fca5a5" : "1.5px solid #cbd5e1",
                              borderRadius: "10px",
                              padding: "10px 14px",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              flexWrap: "wrap",
                              gap: "8px"
                            }}
                          >
                            <div>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                <strong style={{ fontSize: "13.5px", color: "#0f172a" }}>
                                  📅 {aptDate} • ⏰ {aptTime}
                                </strong>
                                <span
                                  style={{
                                    fontSize: "11px",
                                    fontWeight: "800",
                                    padding: "3px 10px",
                                    borderRadius: "20px",
                                    background: isCompleted ? "#e2e8f0" : isApproved ? "#dcfce7" : isRejected ? "#fee2e2" : "#fef3c7",
                                    color: isCompleted ? "#334155" : isApproved ? "#15803d" : isRejected ? "#b91c1c" : "#b45309",
                                    border: isCompleted ? "1px solid #cbd5e1" : isApproved ? "1px solid #86efac" : isRejected ? "1px solid #fca5a5" : "1px solid #fde68a"
                                  }}
                                >
                                  {isCompleted ? "✅ Completed" : isApproved ? "✅ Confirmed" : isRejected ? "❌ Rejected" : "⏳ Pending Doctor Confirmation"}
                                </span>
                              </div>
                              <p style={{ margin: "4px 0 0 0", fontSize: "12px", color: "#475569" }}>
                                <strong>Reason:</strong> {apt.service || apt.reason || apt.painArea || "Rehabilitation Follow-up"}
                              </p>
                              {isRejected && apt.rejectionReason && (
                                <p style={{ margin: "4px 0 0 0", fontSize: "12px", color: "#991b1b", fontWeight: "700" }}>
                                  <strong>Rejection Reason:</strong> {apt.rejectionReason}
                                </p>
                              )}
                            </div>

                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
                              {isPending && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openTimingApprovalModal({ id: aptId, appointmentId: aptId, enquiryId: aptId, appointmentDate: aptDate, date: aptDate, time: aptTime, name: selectedPatient.name, phone: selectedPatient.phone, patientId: selectedPatient.patientId, service: apt.service || apt.reason || apt.painArea })}
                                    style={{
                                      background: "#16a34a",
                                      color: "#ffffff",
                                      border: "none",
                                      padding: "6px 12px",
                                      borderRadius: "7px",
                                      fontSize: "12px",
                                      fontWeight: "800",
                                      cursor: "pointer",
                                      boxShadow: "0 2px 6px rgba(22, 163, 74, 0.3)"
                                    }}
                                  >
                                    ✅ Confirm Appointment
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openRejectAppointmentModal({ id: aptId, appointmentId: aptId, enquiryId: aptId, appointmentDate: aptDate, date: aptDate, time: aptTime, name: selectedPatient.name, phone: selectedPatient.phone, patientId: selectedPatient.patientId, service: apt.service || apt.reason || apt.painArea, rejectionReason: apt.rejectionReason })}
                                    style={{
                                      background: "#ef4444",
                                      color: "#ffffff",
                                      border: "none",
                                      padding: "6px 12px",
                                      borderRadius: "7px",
                                      fontSize: "12px",
                                      fontWeight: "800",
                                      cursor: "pointer"
                                    }}
                                  >
                                    ❌ Reject
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setEnquiries((prev) =>
                                        prev.map((e) =>
                                          (String(e.id) === String(aptId) || String(e.enquiryId) === String(aptId) || (e.appointmentId && String(e.appointmentId) === String(aptId)))
                                            ? { ...e, status: "Completed" }
                                            : e
                                        )
                                      );
                                      setLeadActionToast(`✓ Appointment on ${aptDate} marked as Completed.`);
                                      setTimeout(() => setLeadActionToast(""), 3500);
                                      await api.updateEnquiryStatus(aptId, "Completed", selectedPatient.patientId);
                                      fetchEnquiries();
                                    }}
                                    style={{
                                      background: "#0878C9",
                                      color: "#ffffff",
                                      border: "none",
                                      padding: "6px 12px",
                                      borderRadius: "7px",
                                      fontSize: "12px",
                                      fontWeight: "800",
                                      cursor: "pointer"
                                    }}
                                  >
                                    ✓ Completed
                                  </button>
                                </>
                              )}
                              {isApproved && (
                                <>
                                  {selectedPatient.phone && (
                                    <a
                                      href={getAppointmentWhatsAppUrl({ name: selectedPatient.name, phone: selectedPatient.phone, date: aptDate, time: aptTime }, "approved")}
                                      target="_blank"
                                      rel="noreferrer"
                                      style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "4px",
                                        background: "#16a34a",
                                        color: "#ffffff",
                                        fontSize: "12px",
                                        fontWeight: "800",
                                        padding: "6px 12px",
                                        borderRadius: "7px",
                                        textDecoration: "none"
                                      }}
                                    >
                                      💬 Send Confirmation on WhatsApp
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setEnquiries((prev) =>
                                        prev.map((e) =>
                                          (String(e.id) === String(aptId) || String(e.enquiryId) === String(aptId) || (e.appointmentId && String(e.appointmentId) === String(aptId)))
                                            ? { ...e, status: "Completed" }
                                            : e
                                        )
                                      );
                                      setLeadActionToast(`✓ Appointment on ${aptDate} marked as Completed.`);
                                      setTimeout(() => setLeadActionToast(""), 3500);
                                      await api.updateEnquiryStatus(aptId, "Completed", selectedPatient.patientId);
                                      fetchEnquiries();
                                    }}
                                    style={{
                                      background: "#0878C9",
                                      color: "#ffffff",
                                      border: "none",
                                      padding: "6px 12px",
                                      borderRadius: "7px",
                                      fontSize: "12px",
                                      fontWeight: "800",
                                      cursor: "pointer"
                                    }}
                                  >
                                    ✓ Mark Completed
                                  </button>
                                </>
                              )}
                              {isRejected && (
                                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center", width: "100%" }}>
                                  <button
                                    type="button"
                                    className="appt-revoke-approve-btn"
                                    onClick={() => openTimingApprovalModal({ id: aptId, appointmentId: aptId, enquiryId: aptId, appointmentDate: aptDate, date: aptDate, time: aptTime, name: selectedPatient.name, phone: selectedPatient.phone, patientId: selectedPatient.patientId, service: apt.service || apt.reason || apt.painArea })}
                                    style={{
                                      background: "#16a34a",
                                      color: "#ffffff",
                                      border: "none",
                                      padding: "6px 12px",
                                      borderRadius: "7px",
                                      fontSize: "12px",
                                      fontWeight: "800",
                                      cursor: "pointer",
                                      boxShadow: "0 2px 6px rgba(22, 163, 74, 0.25)"
                                    }}
                                  >
                                    ✅ Revoke &amp; Approve
                                  </button>
                                  <button
                                    type="button"
                                    className="appt-revoke-pending-btn"
                                    onClick={async () => {
                                      setEnquiries((prev) =>
                                        prev.map((e) =>
                                          (String(e.id) === String(aptId) || String(e.enquiryId) === String(aptId) || (e.appointmentId && String(e.appointmentId) === String(aptId)))
                                            ? { ...e, status: "Pending Approval", rejectionReason: "" }
                                            : e
                                        )
                                      );
                                      setLeadActionToast(`↩️ Rejection revoked for ${aptDate}. Status moved back to Pending.`);
                                      setTimeout(() => setLeadActionToast(""), 3500);
                                      await api.updateEnquiryStatus(aptId, "Pending Approval", selectedPatient.patientId, aptTime, "");
                                      fetchEnquiries();
                                    }}
                                    style={{
                                      background: "#eff6ff",
                                      color: "#1d4ed8",
                                      border: "1.5px solid #93c5fd",
                                      padding: "6px 11px",
                                      borderRadius: "7px",
                                      fontSize: "12px",
                                      fontWeight: "800",
                                      cursor: "pointer"
                                    }}
                                  >
                                    ↩️ Revoke to Pending
                                  </button>
                                  {selectedPatient.phone && (
                                    <a
                                      href={getAppointmentWhatsAppUrl({ name: selectedPatient.name, phone: selectedPatient.phone, date: aptDate, time: aptTime, rejectionReason: apt.rejectionReason || "Doctor Not Available on Selected Date" }, "rejected")}
                                      target="_blank"
                                      rel="noreferrer"
                                      style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "4px",
                                        background: "#0f766e",
                                        color: "#ffffff",
                                        fontSize: "12px",
                                        fontWeight: "800",
                                        padding: "6px 12px",
                                        borderRadius: "7px",
                                        textDecoration: "none"
                                      }}
                                    >
                                      💬 Send Rejection on WhatsApp
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Unified Visits & Receipts Hub above already handles all clinical slips & timeline */}
            </div>
          </div>
        </div>
      )}

      {/* ================= ADD VISIT MODAL & 1-TAP REPEAT VISIT ================= */}
      {showAddVisitModal && selectedPatient && (() => {
        const nextVisitNum = (selectedPatient.totalVisits || (patientVisits ? patientVisits.length : 0) || 0) + 1;
        const currentProblem = selectedPatient.lastDiagnosis || selectedPatient.firstVisitReason || selectedPatient.reasonForVisit || "Physiotherapy Rehabilitation";
        const selectedDateIso = newVisitForm.visitDate || getTodayISTIso();
        const combinedPtVisits = [];
        const seenVid = new Set();
        [...(patientVisits || []), ...(allVisits || []), ...(todayVisits || [])].forEach((v) => {
          if (!v || !doesVisitBelongToPatient(v, selectedPatient)) return;
          const k = v.visitId || `${v.date}_${v.visitTime || v.time}_${v.visitNumber}`;
          if (!seenVid.has(k)) {
            seenVid.add(k);
            combinedPtVisits.push(v);
          }
        });
        const visitsOnSelectedDate = combinedPtVisits.filter((v) =>
          isSameDayIST(v.date || v.visitDate, selectedDateIso)
        );
        const hasVisitOnSelectedDate = visitsOnSelectedDate.length > 0;
        const canSubmitVisit = !hasVisitOnSelectedDate || allowTwiceInDay;

        return (
          <div className="add-visit-modal-overlay">
            <div
              className="add-visit-card"
              style={{
                maxWidth: "580px",
                width: "100%",
                maxHeight: "92vh",
                overflowY: "auto",
                background: "#ffffff",
                borderRadius: "18px",
                border: "1.5px solid #cbd5e1",
                boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
                padding: "22px 24px",
                boxSizing: "border-box",
                color: "#0f172a"
              }}
            >
              {/* Header */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  marginBottom: "12px",
                  paddingBottom: "10px",
                  borderBottom: "1.5px solid #f1f5f9"
                }}
              >
                <div>
                  <span
                    style={{
                      marginBottom: "4px",
                      display: "inline-block",
                      background: "#dcfce7",
                      color: "#15803d",
                      border: "1px solid #86efac",
                      fontWeight: "800",
                      fontSize: "11.5px",
                      padding: "2px 8px",
                      borderRadius: "6px"
                    }}
                  >
                    ⚡ 1-Click Today's Visit: Review &amp; Confirm
                  </span>
                  <h3 style={{ margin: "2px 0 2px 0", color: "#0f172a", fontSize: "18px", fontWeight: "800" }}>
                    {selectedPatient.name}
                  </h3>
                  <p style={{ margin: 0, color: "#64748b", fontSize: "12.5px" }}>
                    Patient ID: <strong style={{ color: "#0284c7" }}>{selectedPatient.patientId}</strong> • Logging: <strong style={{ color: "#16a34a" }}>Visit #{newVisitForm.visitNumber || nextVisitNum} (Day {newVisitForm.visitNumber || nextVisitNum})</strong>
                  </p>
                  <div style={{ fontSize: "11.5px", color: "#047857", fontWeight: "600", marginTop: "2px" }}>
                    ✓ Pre-filled automatically. Edit anything below or tap Confirm to log attendance &amp; generate receipt slip.
                  </div>
                </div>
                <button
                  className="secondary-btn close-btn"
                  onClick={() => setShowAddVisitModal(false)}
                  style={{ fontSize: "16px", padding: "5px 11px", borderRadius: "8px", background: "#f1f5f9", color: "#475569", border: "1px solid #cbd5e1", cursor: "pointer" }}
                >
                  ✕
                </button>
              </div>

              {/* Patient Condition & Protocol Info Tag */}
              <div
                style={{
                  background: "linear-gradient(135deg, rgba(2, 132, 199, 0.08), rgba(16, 185, 129, 0.08))",
                  border: "1px solid #93c5fd",
                  borderRadius: "10px",
                  padding: "8px 12px",
                  marginBottom: "14px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                  flexWrap: "wrap",
                  fontSize: "12px"
                }}
              >
                <div style={{ color: "#0369a1" }}>
                  Diagnosis / Case: <strong>{currentProblem}</strong>
                </div>
                {selectedPatient.isDailyCourse && (
                  <span style={{ fontWeight: "700", color: "#15803d", background: "#dcfce7", padding: "2px 8px", borderRadius: "6px" }}>
                    🔄 Daily Rehab Plan Active (Rate: ₹{selectedPatient.packagePerSessionFee || 200}/session)
                  </span>
                )}
              </div>

              <form onSubmit={handleAddVisit}>
                {/* 0. Same-Day Critical Twice-a-Day Guard (Shown at top whenever selected date already has a visit) */}
                {hasVisitOnSelectedDate && (
                  <div
                    style={{
                      marginBottom: "14px",
                      background: allowTwiceInDay ? "#ecfdf5" : "#fff7ed",
                      border: allowTwiceInDay ? "2px solid #10b981" : "2px solid #f97316",
                      borderRadius: "12px",
                      padding: "12px 14px",
                      boxShadow: "0 4px 12px rgba(249, 115, 22, 0.12)"
                    }}
                  >
                    <div style={{ fontSize: "13px", fontWeight: "800", color: allowTwiceInDay ? "#065f46" : "#9a3412", marginBottom: "4px" }}>
                      {allowTwiceInDay
                        ? `✅ Critical 2nd Session Approved (${cleanDateOnly(selectedDateIso)})`
                        : `⚠️ Visit Already Recorded on ${cleanDateOnly(selectedDateIso)} (${visitsOnSelectedDate.length} session)`}
                    </div>
                    <div style={{ fontSize: "12.5px", fontWeight: "700", color: "#0f172a", marginBottom: "10px" }}>
                      Critical situation — conduct session twice in a day?
                    </div>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={() => setAllowTwiceInDay(false)}
                        style={{
                          flex: "1 1 130px",
                          padding: "9px 12px",
                          borderRadius: "8px",
                          fontSize: "12.5px",
                          fontWeight: "800",
                          cursor: "pointer",
                          border: !allowTwiceInDay ? "2px solid #dc2626" : "1.5px solid #cbd5e1",
                          background: !allowTwiceInDay ? "#dc2626" : "#ffffff",
                          color: !allowTwiceInDay ? "#ffffff" : "#334155"
                        }}
                      >
                        🚫 No (Lock Confirm)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllowTwiceInDay(true)}
                        style={{
                          flex: "1 1 160px",
                          padding: "9px 12px",
                          borderRadius: "8px",
                          fontSize: "12.5px",
                          fontWeight: "800",
                          cursor: "pointer",
                          border: allowTwiceInDay ? "2px solid #059669" : "1.5px solid #10b981",
                          background: allowTwiceInDay ? "#059669" : "#ffffff",
                          color: allowTwiceInDay ? "#ffffff" : "#047857"
                        }}
                      >
                        ✅ Yes — Critical Situation
                      </button>
                    </div>
                    {!allowTwiceInDay && (
                      <div style={{ marginTop: "8px", fontSize: "11.5px", fontWeight: "700", color: "#c2410c", lineHeight: 1.4 }}>
                        🔒 Confirm button is locked so no duplicate receipt is generated for today. Choose <strong>Yes</strong> above if critical, or pick an older date below.
                      </div>
                    )}
                  </div>
                )}

                {/* 0B. Visit Date & Old-Date Receipt Selector (Top of Form) */}
                <div
                  style={{
                    marginBottom: "14px",
                    background: "#f0f9ff",
                    border: "1.5px solid #38bdf8",
                    borderRadius: "12px",
                    padding: "12px 14px"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px", flexWrap: "wrap", gap: "6px" }}>
                    <label style={{ margin: 0, color: "#0369a1", fontWeight: "800", fontSize: "13px" }}>
                      📅 Visit / Receipt Date (Today or Old Date)
                    </label>
                    <span style={{ fontSize: "11.5px", color: "#0284c7", fontWeight: "700" }}>
                      Pick any past date to issue an old receipt
                    </span>
                  </div>

                  {/* Quick Past Date Presets */}
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "8px" }}>
                    {(() => {
                      const todayIsoStr = getTodayISTIso();
                      const [iy, im, id] = todayIsoStr.split("-").map(Number);
                      const getOffsetDate = (offset) => {
                        const d = new Date(Date.UTC(iy, im - 1, id + offset));
                        return d.toISOString().slice(0, 10);
                      };
                      const todayStr = getOffsetDate(0);
                      const yestStr = getOffsetDate(-1);
                      const minus2Str = getOffsetDate(-2);
                      const minus3Str = getOffsetDate(-3);

                      return [
                        { label: "Today", date: todayStr },
                        { label: "Yesterday", date: yestStr },
                        { label: "-2 Days Ago", date: minus2Str },
                        { label: "-3 Days Ago", date: minus3Str }
                      ].map((p) => {
                        const isSel = (newVisitForm.visitDate || todayStr) === p.date;
                        return (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() => {
                              setNewVisitForm({ ...newVisitForm, visitDate: p.date });
                              setAllowTwiceInDay(false);
                            }}
                            style={{
                              padding: "5px 10px",
                              borderRadius: "6px",
                              fontSize: "11.5px",
                              fontWeight: "700",
                              cursor: "pointer",
                              background: isSel ? "#0284c7" : "#ffffff",
                              color: isSel ? "#ffffff" : "#0369a1",
                              border: isSel ? "1.5px solid #0284c7" : "1.5px solid #cbd5e1"
                            }}
                          >
                            {p.label}
                          </button>
                        );
                      });
                    })()}
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: "10px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "11.5px", fontWeight: "700", color: "#475569", marginBottom: "4px" }}>
                        Selected Date (Any Old / Current)
                      </label>
                      <input
                        type="date"
                        required
                        value={newVisitForm.visitDate || getTodayISTIso()}
                        onChange={(e) => {
                          setNewVisitForm({ ...newVisitForm, visitDate: e.target.value });
                          setAllowTwiceInDay(false);
                        }}
                        style={{
                          width: "100%",
                          padding: "8px 10px",
                          borderRadius: "8px",
                          border: "1.5px solid #cbd5e1",
                          fontSize: "13px",
                          background: "#ffffff",
                          boxSizing: "border-box"
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "11.5px", fontWeight: "700", color: "#475569", marginBottom: "4px" }}>
                        Visit Time
                      </label>
                      <input
                        type="text"
                        value={newVisitForm.visitTime || "10:30 AM"}
                        onChange={(e) => setNewVisitForm({ ...newVisitForm, visitTime: e.target.value })}
                        placeholder="10:30 AM"
                        style={{
                          width: "100%",
                          padding: "8px 10px",
                          borderRadius: "8px",
                          border: "1.5px solid #cbd5e1",
                          fontSize: "13px",
                          background: "#ffffff",
                          boxSizing: "border-box"
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* 1. Fee Amount (Auto-filled & 1-tap selectable) */}
                <div
                  style={{
                    marginBottom: "14px",
                    background: "#f0fdf4",
                    border: "1.5px solid #86efac",
                    borderRadius: "12px",
                    padding: "12px 14px"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px", flexWrap: "wrap", gap: "6px" }}>
                    <label style={{ margin: 0, color: "#166534", fontWeight: "800", fontSize: "13.5px" }}>
                      💰 Today's Visit Fee (₹)
                    </label>
                    <span style={{ fontSize: "11.5px", color: "#15803d", fontWeight: "600" }}>
                      Default: ₹200 (Tap to change)
                    </span>
                  </div>

                  <PaymentModeSlider
                    value={newVisitForm.paymentMode || "Cash"}
                    onChange={(mode) => setNewVisitForm({ ...newVisitForm, paymentMode: mode })}
                  />

                  {/* 1-Tap Quick Fee Chips */}
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "8px" }}>
                    {[
                      { amt: "200", label: "₹200 (Default)" },
                      { amt: "300", label: "₹300" },
                      { amt: "500", label: "₹500" },
                      { amt: "700", label: "₹700" },
                      { amt: "1000", label: "₹1000" },
                      { amt: "0", label: "₹0 (Pkg / Free)" }
                    ].map((chip) => {
                      const isSelected = String(newVisitForm.fee).replace(/[^0-9]/g, "") === chip.amt;
                      return (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => setNewVisitForm({ ...newVisitForm, fee: chip.amt })}
                          style={{
                            padding: "6px 12px",
                            borderRadius: "7px",
                            fontSize: "12px",
                            fontWeight: isSelected ? "800" : "700",
                            cursor: "pointer",
                            border: isSelected ? "2px solid #16a34a" : "1px solid #cbd5e1",
                            background: isSelected ? "#16a34a" : "#ffffff",
                            color: isSelected ? "#ffffff" : "#1e293b",
                            boxShadow: isSelected ? "0 2px 6px rgba(22, 163, 74, 0.3)" : "none",
                            transition: "all 0.15s ease"
                          }}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>

                  <div style={{
                    display: "flex",
                    alignItems: "center",
                    maxWidth: "220px",
                    background: "#ffffff",
                    border: "2px solid #86efac",
                    borderRadius: "10px",
                    overflow: "hidden",
                    boxShadow: "0 2px 5px rgba(0,0,0,0.04)"
                  }}>
                    <span style={{
                      padding: "9px 14px",
                      background: "#ecfdf5",
                      color: "#065f46",
                      fontWeight: "900",
                      fontSize: "17px",
                      borderRight: "1.5px solid #86efac",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      userSelect: "none"
                    }}>
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="50"
                      value={String(newVisitForm.fee !== undefined ? newVisitForm.fee : "200").replace(/[^0-9]/g, "")}
                      onChange={(e) => setNewVisitForm({ ...newVisitForm, fee: e.target.value })}
                      placeholder="200"
                      style={{
                        flex: 1,
                        border: "none",
                        outline: "none",
                        padding: "9px 12px",
                        fontSize: "16px",
                        fontWeight: "800",
                        color: "#0f172a",
                        background: "transparent",
                        width: "100%",
                        minWidth: 0
                      }}
                    />
                  </div>
                </div>

                {/* 2. Today's Symptoms Solved / Relief Status (OPTIONAL) */}
                <div style={{ marginBottom: "14px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px", flexWrap: "wrap", gap: "6px" }}>
                    <label style={{ margin: 0, fontWeight: "700", color: "#0f172a", fontSize: "13px" }}>
                      🩺 Today's Symptoms / Relief Status <span style={{ color: "#64748b", fontWeight: "500" }}>(Optional)</span>
                    </label>
                    <span style={{ fontSize: "11px", color: "#0284c7" }}>Tap chip to quick-insert:</span>
                  </div>

                  {/* 1-Tap Symptom Chips */}
                  <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", marginBottom: "6px" }}>
                    {[
                      "Pain reduced 60%",
                      "Stiffness much better",
                      "Full mobility restored",
                      "Mild residual ache",
                      "Routine recovery check"
                    ].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          const cur = (newVisitForm.complaint || "").trim();
                          setNewVisitForm({
                            ...newVisitForm,
                            complaint: cur ? `${cur}, ${chip}` : chip
                          });
                        }}
                        style={{
                          padding: "3px 8px",
                          borderRadius: "6px",
                          fontSize: "11px",
                          fontWeight: "600",
                          background: "#f1f5f9",
                          color: "#334155",
                          border: "1px solid #cbd5e1",
                          cursor: "pointer"
                        }}
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows="2"
                    value={newVisitForm.complaint}
                    onChange={(e) => setNewVisitForm({ ...newVisitForm, complaint: e.target.value })}
                    placeholder="e.g. Pain reduced 60%, improved range of motion, tolerating traction well (Optional - leave blank if routine follow-up)"
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      border: "1.5px solid #cbd5e1",
                      background: "#ffffff",
                      color: "#0f172a",
                      fontSize: "13px",
                      lineHeight: "1.4",
                      boxSizing: "border-box"
                    }}
                  />
                </div>

                {/* 3. Exercise / Therapy Administered Today (OPTIONAL) */}
                <div style={{ marginBottom: "14px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px", flexWrap: "wrap", gap: "6px" }}>
                    <label style={{ margin: 0, fontWeight: "700", color: "#0f172a", fontSize: "13px" }}>
                      ⚡ Exercise &amp; Therapy Performed Today <span style={{ color: "#64748b", fontWeight: "500" }}>(Optional)</span>
                    </label>
                    <span style={{ fontSize: "11px", color: "#0284c7" }}>Tap chip to quick-insert:</span>
                  </div>

                  {/* 1-Tap Therapy Chips */}
                  <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", marginBottom: "6px" }}>
                    {[
                      "IFT 15m + Traction",
                      "Cupping Therapy",
                      "Joint Mobilization",
                      "Core Isometrics",
                      "Ultrasound & Heat"
                    ].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          const cur = (newVisitForm.treatmentNotes || "").trim();
                          setNewVisitForm({
                            ...newVisitForm,
                            treatmentNotes: cur ? `${cur}, ${chip}` : chip
                          });
                        }}
                        style={{
                          padding: "3px 8px",
                          borderRadius: "6px",
                          fontSize: "11px",
                          fontWeight: "600",
                          background: "#eff6ff",
                          color: "#1d4ed8",
                          border: "1px solid #bfdbfe",
                          cursor: "pointer"
                        }}
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows="2"
                    value={newVisitForm.treatmentNotes}
                    onChange={(e) => setNewVisitForm({ ...newVisitForm, treatmentNotes: e.target.value })}
                    placeholder="e.g. IFT 15 mins + Lumbar decompression + core isometric exercises (Optional - leave blank for standard protocol)"
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      border: "1.5px solid #cbd5e1",
                      background: "#ffffff",
                      color: "#0f172a",
                      fontSize: "13px",
                      lineHeight: "1.4",
                      boxSizing: "border-box"
                    }}
                  />
                </div>

                {/* 4. Next Follow-Up Session Preset (Optional) */}
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px", flexWrap: "wrap", gap: "6px" }}>
                    <label style={{ margin: 0, fontWeight: "700", color: "#0f172a", fontSize: "13px" }}>
                      📅 Next Session Schedule
                    </label>
                    {(() => {
                      const tomStr = (() => {
                        const d = new Date();
                        d.setDate(d.getDate() + 1);
                        return d.toISOString().slice(0, 10);
                      })();
                      const in2Str = (() => {
                        const d = new Date();
                        d.setDate(d.getDate() + 2);
                        return d.toISOString().slice(0, 10);
                      })();
                      const isTom = newVisitForm.followUpDate === tomStr;
                      const isIn2 = newVisitForm.followUpDate === in2Str;

                      return (
                        <div style={{ display: "inline-flex", gap: "6px", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            onClick={() => setNewVisitForm({ ...newVisitForm, followUpDate: tomStr })}
                            style={{
                              padding: "4px 9px",
                              fontSize: "11.5px",
                              fontWeight: "700",
                              borderRadius: "6px",
                              border: isTom ? "1.5px solid #10b981" : "1.5px solid #cbd5e1",
                              background: isTom ? "#ecfdf5" : "#f8fafc",
                              color: isTom ? "#059669" : "#475569",
                              cursor: "pointer"
                            }}
                          >
                            ⚡ Tomorrow (Daily)
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewVisitForm({ ...newVisitForm, followUpDate: in2Str })}
                            style={{
                              padding: "4px 9px",
                              fontSize: "11.5px",
                              fontWeight: "700",
                              borderRadius: "6px",
                              border: isIn2 ? "1.5px solid #10b981" : "1.5px solid #cbd5e1",
                              background: isIn2 ? "#ecfdf5" : "#f8fafc",
                              color: isIn2 ? "#059669" : "#475569",
                              cursor: "pointer"
                            }}
                          >
                            In 2 Days
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                  <input
                    type="date"
                    value={newVisitForm.followUpDate}
                    onChange={(e) => setNewVisitForm({ ...newVisitForm, followUpDate: e.target.value })}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      border: "1.5px solid #cbd5e1",
                      background: "#ffffff",
                      color: "#0f172a",
                      boxSizing: "border-box"
                    }}
                  />
                </div>

                {/* Big Action Button */}
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <button
                    type="submit"
                    className="primary-btn"
                    disabled={!canSubmitVisit}
                    style={{
                      flex: 1,
                      minHeight: "48px",
                      fontSize: "14px",
                      fontWeight: "800",
                      background: canSubmitVisit ? "linear-gradient(135deg, #10b981, #059669)" : "#cbd5e1",
                      color: canSubmitVisit ? "#ffffff" : "#475569",
                      borderColor: canSubmitVisit ? "#059669" : "#94a3b8",
                      boxShadow: canSubmitVisit ? "0 4px 14px rgba(16, 185, 129, 0.4)" : "none",
                      opacity: canSubmitVisit ? 1 : 0.78,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "8px",
                      cursor: canSubmitVisit ? "pointer" : "not-allowed"
                    }}
                  >
                    <span>
                      {canSubmitVisit
                        ? `✅ Confirm & Log Visit #${newVisitForm.visitNumber || nextVisitNum} (Generate Receipt)`
                        : "🔒 Confirm Locked (Visit Already Exists Today)"}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => setShowAddVisitModal(false)}
                    style={{ minHeight: "48px", padding: "0 18px", fontWeight: "700", cursor: "pointer" }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* ================= EDIT PATIENT DEMOGRAPHICS MODAL ================= */}
      {showEditDemographicsModal && selectedPatient && (
        <div className="add-visit-modal-overlay">
          <div
            className="add-visit-card"
            style={{
              maxWidth: "520px",
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "#ffffff",
              borderRadius: "16px",
              padding: "20px 24px",
              border: "1.5px solid #cbd5e1",
              boxShadow: "0 20px 45px rgba(0,0,0,0.25)",
              color: "#0f172a"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", paddingBottom: "10px", borderBottom: "1.5px solid #f1f5f9" }}>
              <div>
                <span style={{ background: "#e0f2fe", color: "#0369a1", fontSize: "11px", fontWeight: "800", padding: "2px 8px", borderRadius: "6px" }}>
                  PATIENT DETAILS
                </span>
                <h3 style={{ margin: "4px 0 0 0", fontSize: "17.5px", fontWeight: "800", color: "#0f172a" }}>
                  Edit Demographics &amp; Registration Date
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEditDemographicsModal(false)}
                style={{ background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "8px", padding: "4px 10px", cursor: "pointer", fontWeight: "700" }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveDemographics}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#334155", marginBottom: "4px" }}>
                    Patient Full Name
                  </label>
                  <input
                    type="text"
                    required
                    style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1.5px solid #cbd5e1", fontSize: "13px" }}
                    value={editDemographicsForm.name}
                    onChange={(e) => setEditDemographicsForm({ ...editDemographicsForm, name: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#334155", marginBottom: "4px" }}>
                    Age (Years)
                  </label>
                  <input
                    type="number"
                    style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1.5px solid #cbd5e1", fontSize: "13px" }}
                    value={editDemographicsForm.age}
                    onChange={(e) => setEditDemographicsForm({ ...editDemographicsForm, age: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#334155", marginBottom: "4px" }}>
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1.5px solid #cbd5e1", fontSize: "13px" }}
                    value={editDemographicsForm.phone}
                    onChange={(e) => setEditDemographicsForm({ ...editDemographicsForm, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#334155", marginBottom: "4px" }}>
                    Registration Date (2026)
                  </label>
                  <input
                    type="date"
                    required
                    min="2024-01-01"
                    max="2030-12-31"
                    style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1.5px solid #10b981", fontSize: "13px", fontWeight: "700", color: "#065f46" }}
                    value={editDemographicsForm.registrationDate}
                    onChange={(e) => setEditDemographicsForm({ ...editDemographicsForm, registrationDate: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ marginBottom: "12px" }}>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#334155", marginBottom: "4px" }}>
                  Residential Address
                </label>
                <input
                  type="text"
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1.5px solid #cbd5e1", fontSize: "13px" }}
                  value={editDemographicsForm.address}
                  onChange={(e) => setEditDemographicsForm({ ...editDemographicsForm, address: e.target.value })}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#334155", marginBottom: "4px" }}>
                    Alternate Phone
                  </label>
                  <input
                    type="tel"
                    style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1.5px solid #cbd5e1", fontSize: "13px" }}
                    value={editDemographicsForm.altPhone}
                    onChange={(e) => setEditDemographicsForm({ ...editDemographicsForm, altPhone: e.target.value })}
                    placeholder="Optional"
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#334155", marginBottom: "4px" }}>
                    Emergency Contact
                  </label>
                  <input
                    type="text"
                    style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1.5px solid #cbd5e1", fontSize: "13px" }}
                    value={editDemographicsForm.emergencyContact}
                    onChange={(e) => setEditDemographicsForm({ ...editDemographicsForm, emergencyContact: e.target.value })}
                    placeholder="Optional"
                  />
                </div>
              </div>

              <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setShowEditDemographicsModal(false)}
                  style={{ padding: "8px 16px", fontSize: "13px", cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-btn"
                  style={{ padding: "8px 18px", fontSize: "13px", fontWeight: "800", background: "linear-gradient(135deg, #0284c7, #0369a1)", cursor: "pointer" }}
                >
                  💾 Save Patient Details
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= SEND INDIVIDUAL RECEIPT PICKER MODAL ================= */}
      {sendReceiptPickerPatient && (() => {
        const pickerVisits = allVisits
          .filter(v => doesVisitBelongToPatient(v, sendReceiptPickerPatient))
          .sort((a, b) => {
            const na = parseInt(String(a.visitNumber || 0).replace(/\D/g, ""), 10) || 0;
            const nb = parseInt(String(b.visitNumber || 0).replace(/\D/g, ""), 10) || 0;
            return nb - na;
          });
        const listToShow = pickerVisits.length > 0 ? pickerVisits : [getLatestVisitForPatient(sendReceiptPickerPatient)];

        return (
          <div className="receipt-modal-overlay" onClick={() => setSendReceiptPickerPatient(null)}>
            <div
              className="receipt-modal-card"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: "480px", width: "100%", padding: "14px", borderRadius: "20px", background: "#ffffff", color: "#0f172a" }}
            >
              {/* Header Bar */}
              <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
                padding: "10px 12px",
                marginBottom: "10px",
                background: "linear-gradient(135deg, #072B45 0%, #0A4360 65%, #0d9488 100%)",
                color: "#ffffff",
                borderRadius: "14px"
              }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong style={{ fontSize: "14px", fontWeight: "900", display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    💬 Choose Receipt to Send ({listToShow.length})
                  </strong>
                  <span style={{ fontSize: "11px", color: "#bae6fd", display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {sendReceiptPickerPatient.name} • {sendReceiptPickerPatient.patientId} • +91 {sendReceiptPickerPatient.phone}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSendReceiptPickerPatient(null)}
                  style={{
                    width: "32px",
                    height: "32px",
                    minWidth: "32px",
                    borderRadius: "9px",
                    background: "#ef4444",
                    color: "#ffffff",
                    border: "1.5px solid #dc2626",
                    fontSize: "14px",
                    fontWeight: "900",
                    cursor: "pointer"
                  }}
                >
                  ✕
                </button>
              </div>

              {/* Scrollable Individual Receipts List */}
              <div style={{
                maxHeight: "60dvh",
                overflowY: "auto",
                WebkitOverflowScrolling: "touch",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                paddingRight: "2px"
              }}>
                {listToShow.map((v) => {
                  const feeVal = cleanFeeAmount(v.fee, "200");
                  return (
                    <div
                      key={v.visitId}
                      style={{
                        background: "#f8fafc",
                        border: "1.5px solid #cbd5e1",
                        borderLeft: "4px solid #16a34a",
                        borderRadius: "12px",
                        padding: "10px 12px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <span style={{ background: "#0284c7", color: "#ffffff", fontWeight: "800", fontSize: "11.5px", padding: "2px 8px", borderRadius: "6px" }}>
                            Visit #{v.visitNumber || 1}
                          </span>
                          <span style={{ fontWeight: "700", fontSize: "12.5px", color: "#0f172a" }}>
                            📅 {cleanDateOnly(v.date)} {cleanTimeOnly(v.time) ? `(${cleanTimeOnly(v.time)})` : ""}
                          </span>
                        </div>
                        <span style={{ background: "#dcfce7", color: "#15803d", fontWeight: "900", fontSize: "12px", padding: "2px 8px", borderRadius: "6px" }}>
                          ₹{feeVal}
                        </span>
                      </div>
                      <div style={{ fontSize: "11.5px", color: "#475569" }}>
                        🩺 {v.reason || v.diagnosis || "Physiotherapy Rehabilitation"}
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "6px" }}>
                        <button
                          type="button"
                          onClick={() => handleWhatsAppDirectShare({ patient: sendReceiptPickerPatient, visit: v })}
                          style={{
                            minHeight: "36px",
                            background: "#16a34a",
                            color: "#ffffff",
                            border: "none",
                            borderRadius: "8px",
                            fontSize: "12px",
                            fontWeight: "800",
                            cursor: "pointer"
                          }}
                        >
                          💬 Send This ➔
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPDF({ patient: sendReceiptPickerPatient, visit: v })}
                          style={{
                            minHeight: "36px",
                            background: "#e0f2fe",
                            color: "#0369a1",
                            border: "1px solid #7dd3fc",
                            borderRadius: "8px",
                            fontSize: "11.5px",
                            fontWeight: "800",
                            cursor: "pointer"
                          }}
                        >
                          📥 PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const targetP = sendReceiptPickerPatient;
                            setSendReceiptPickerPatient(null);
                            handleFinalizeAndIssueReceipt(targetP, v);
                          }}
                          style={{
                            minHeight: "36px",
                            background: "#f1f5f9",
                            color: "#334155",
                            border: "1px solid #cbd5e1",
                            borderRadius: "8px",
                            fontSize: "11.5px",
                            fontWeight: "800",
                            cursor: "pointer"
                          }}
                        >
                          👁️ View
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ================= PREMIUM REGISTRATION RECEIPT & PDF SLIP ================= */}
      {activeReceipt && (
        <div className="receipt-modal-overlay">
          <div className="receipt-modal-card" style={{ position: "relative" }}>
            {/* Top-Pinned Quick Close Header Bar */}
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
              padding: "10px 14px",
              marginBottom: "10px",
              background: "linear-gradient(135deg, #072B45 0%, #0A4360 65%, #0d9488 100%)",
              color: "#ffffff",
              borderRadius: "12px"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                <span style={{ fontSize: "18px" }}>🧾</span>
                <strong style={{ fontSize: "14px", fontWeight: "800", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  Receipt Ready • {activeReceipt.patient?.name || "Patient"} (Visit #{activeReceipt.visit?.visitNumber || 1})
                </strong>
              </div>
              <button
                type="button"
                onClick={() => { setActiveReceipt(null); setShareFeedback(""); }}
                style={{
                  width: "36px",
                  height: "36px",
                  minWidth: "36px",
                  minHeight: "36px",
                  borderRadius: "10px",
                  background: "#dc2626",
                  color: "#ffffff",
                  border: "1.5px solid #f87171",
                  fontSize: "16px",
                  fontWeight: "900",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  boxShadow: "0 2px 8px rgba(220, 38, 38, 0.35)"
                }}
                title="Close without sending"
              >
                ✕
              </button>
            </div>
            <div className="receipt-actions-toolbar sticky-receipt-toolbar">
              <button
                className="whatsapp-share-btn main-whatsapp-action"
                onClick={() => handleWhatsAppDirectShare(activeReceipt)}
                title={`Send official PDF prescription & receipt to ${activeReceipt.patient.name} on WhatsApp`}
              >
                <span style={{ fontSize: "18px" }}>💬</span>
                <span>Send Receipt via WhatsApp (+91 {activeReceipt.patient.phone})</span>
              </button>
              <button
                className="secondary-btn"
                style={{ background: "#f0fdf4", color: "#15803d", borderColor: "#86efac", fontWeight: "800" }}
                onClick={() => openEditReceiptModal(activeReceipt.visit)}
                title="Edit visit number or receipt details"
              >
                ✏️ Edit Receipt
              </button>
              <button className="primary-btn" onClick={() => handleDownloadPDF(activeReceipt)}>
                📥 Download PDF
              </button>
              <button className="secondary-btn" onClick={() => handleViewPDF(activeReceipt)}>
                👁️ View PDF
              </button>
              <button className="secondary-btn" onClick={() => window.print()}>
                🖨️ Print
              </button>
              <button className="close-receipt-btn" onClick={() => { setActiveReceipt(null); setShareFeedback(""); }}>
                ✕ Close
              </button>
            </div>

            {shareFeedback && (
              <div className="share-feedback-notice">{shareFeedback}</div>
            )}

            {/* Session Receipt Switcher Dropdown (Allows toggling between any visit day) */}
            {patientVisits && patientVisits.length > 1 && (
              <div
                className="receipt-switcher-bar"
                style={{
                  background: "#f0f9ff",
                  border: "1.5px solid #bae6fd",
                  borderRadius: "10px",
                  padding: "10px 14px",
                  margin: "10px 0 16px 0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "10px"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "16px" }}>📑</span>
                  <span style={{ fontSize: "13px", fontWeight: "700", color: "#0369a1" }}>
                    Select Session / Day Receipt to View &amp; Send:
                  </span>
                </div>
                <select
                  value={activeReceipt.visit.visitId}
                  onChange={(e) => {
                    const found = patientVisits.find(v => v.visitId === e.target.value);
                    if (found) {
                      setActiveReceipt({ patient: selectedPatient || activeReceipt.patient, visit: found });
                    }
                  }}
                  style={{
                    padding: "7px 12px",
                    borderRadius: "8px",
                    border: "1.5px solid #0284c7",
                    fontWeight: "800",
                    color: "#0369a1",
                    background: "#ffffff",
                    fontSize: "13px",
                    cursor: "pointer"
                  }}
                >
                  {patientVisits.map((v) => (
                    <option key={v.visitId} value={v.visitId}>
                      Visit #{v.visitNumber || 1} ({cleanDateOnly(v.date)}) — ₹{cleanFeeAmount(v.fee)} ({v.reason || "Rehab"})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Official Registration Slip with Deep Navy Header and Transparent Logo */}
            <div className="printable-receipt" ref={receiptPrintRef}>
              <div className="receipt-header-banner">
                <div className="receipt-banner-left">
                  <img
                    src="/vindhy-receipt-logo.png"
                    alt="Vindhy Physiotherapy & Rehab Center"
                    className="receipt-logo"
                  />
                  <p className="receipt-banner-address">
                    Atal Chauraha (Amravati), Vindhyachal, Mirzapur (U.P.)<br />
                    Phone: +91 9793093316 &nbsp;|&nbsp; WhatsApp: +91 9793093316
                  </p>
                </div>
                <div className="receipt-banner-right">
                  <h3>DR. SATYAM VISHWAKARMA</h3>
                  <p className="doctor-sub">Consultant Physiotherapist</p>
                  <p className="doctor-sub" style={{ margin: "2px 0", fontWeight: "700", color: "#67e8f9" }}>Reg. No: PHY/11123</p>
                  <span className="doctor-badge">Regd. Clinical Practitioner</span>
                </div>
              </div>

              <div className="receipt-divider"></div>
              <h3 className="receipt-title">OFFICIAL PATIENT REGISTRATION & CONSULTATION RECEIPT</h3>

              <div className="receipt-id-bar">
                <div><span>Patient ID:</span> <strong>{activeReceipt.patient.patientId}</strong></div>
                <div><span>Visit Number:</span> <strong>#{activeReceipt.visit.visitNumber || 1}</strong></div>
                <div><span>Date & Time:</span> <strong>{cleanDateOnly(activeReceipt.visit.date)} ({cleanTimeOnly(activeReceipt.visit.time) || getNowISTTimeStr()})</strong></div>
              </div>

              {/* Patient Demographics Box */}
              <div className="receipt-section">
                <h4 className="receipt-sec-header">1. PATIENT DEMOGRAPHICS</h4>
                <div className="receipt-table-grid">
                  <div className="receipt-cell">
                    <span className="cell-label">Full Name:</span>
                    <strong className="cell-value highlight">{activeReceipt.patient.name}</strong>
                  </div>
                  <div className="receipt-cell">
                    <span className="cell-label">Age & Gender:</span>
                    <span className="cell-value">{activeReceipt.patient.age} Yrs / {activeReceipt.patient.gender}</span>
                  </div>
                  <div className="receipt-cell">
                    <span className="cell-label">Primary Phone:</span>
                    <span className="cell-value">+91 {activeReceipt.patient.phone}</span>
                  </div>
                  <div className="receipt-cell">
                    <span className="cell-label">Alternate Contact:</span>
                    <span className="cell-value">{activeReceipt.patient.altPhone ? `+91 ${activeReceipt.patient.altPhone}` : "N/A"}</span>
                  </div>
                  <div className="receipt-cell">
                    <span className="cell-label">Address / Location:</span>
                    <span className="cell-value">{activeReceipt.patient.address || "Vindhyachal, Mirzapur"}</span>
                  </div>
                  <div className="receipt-cell">
                    <span className="cell-label">Clinical History:</span>
                    <strong className="cell-value text-emerald">{activeReceipt.patient.totalVisits || 1} Completed Visit(s)</strong>
                  </div>
                </div>
              </div>

              {/* Consultation & Clinical Assessment */}
              <div className="receipt-section">
                <h4 className="receipt-sec-header">2. CLINICAL DIAGNOSIS & REHABILITATION PLAN</h4>
                <div className="receipt-table-grid">
                  <div className="receipt-cell full-width">
                    <span className="cell-label">Chief Clinical Focus:</span>
                    <strong className="cell-value">{activeReceipt.visit.reason || "Physiotherapy Rehabilitation"}</strong>
                  </div>
                  <div className="receipt-cell full-width">
                    <span className="cell-label">Symptoms & Complaints:</span>
                    <span className="cell-value">{activeReceipt.visit.complaint || "Physical pain / functional limitation"}</span>
                  </div>
                  <div className="receipt-cell full-width">
                    <span className="cell-label">Final Medical Diagnosis:</span>
                    <strong className="cell-value">{activeReceipt.visit.diagnosis || "Under active physiotherapy management"}</strong>
                  </div>
                  <div className="receipt-cell full-width">
                    <span className="cell-label">Therapy Administered:</span>
                    <span className="cell-value">{activeReceipt.visit.treatmentNotes || "Mobilization, stretching, and guided exercise therapy."}</span>
                  </div>
                  <div className="receipt-cell">
                    <span className="cell-label">Follow-Up Advice:</span>
                    <strong className="cell-value text-orange">
                      {activeReceipt.visit.followUpDate ? `${activeReceipt.visit.followUpDate} (Regular Rehab Session)` : "As advised by Consultant Doctor"}
                    </strong>
                  </div>
                  <div className="receipt-cell">
                    <span className="cell-label">Next Visit Time:</span>
                    <strong className="cell-value">{activeReceipt.visit.followUpTime || "10:30 AM (Morning Clinic)"}</strong>
                  </div>
                </div>
              </div>

              {/* Fee and Payment Settlement */}
              <div className="receipt-section">
                <h4 className="receipt-sec-header">3. CONSULTATION & TREATMENT CHARGES</h4>
                <div className="receipt-table-grid single-col">
                  <div className="receipt-cell highlight-fee">
                    <span className="cell-label">Session Fee &amp; Settlement:</span>
                    {(() => {
                      const cleanFee = cleanFeeAmount(activeReceipt.visit.fee || activeReceipt.patient?.lastFee, "200");
                      const isPrepaid = cleanFee === "0" || String(activeReceipt.visit.fee || activeReceipt.patient?.lastFee || "").toLowerCase().includes("pkg") || String(activeReceipt.visit.fee || activeReceipt.patient?.lastFee || "").toLowerCase().includes("package");
                      return (
                        <>
                          <strong className="cell-value fee-amount" style={{ color: isPrepaid ? "#0284c7" : "#059669" }}>
                            {isPrepaid ? "₹0 (Prepaid in Active Package)" : `₹${cleanFee}`}
                          </strong>
                          <span className="payment-status-badge" style={{ background: isPrepaid ? "#e0f2fe" : "#ecfdf5", color: isPrepaid ? "#0284c7" : "#15803d", border: isPrepaid ? "1px solid #bae6fd" : "1px solid #86efac" }}>
                            {isPrepaid ? "Status: Covered under Active Package Plan" : "Status: Paid & Settled (Cash / UPI)"}
                          </span>
                        </>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Official Signature */}
              <div className="receipt-sign-box">
                <div className="sign-signature-container">
                  <img
                    src="/signature.png"
                    alt="Doctor Signature"
                    className="doctor-signature-img"
                    onError={(e) => { e.currentTarget.src = "/signature.jpg"; }}
                  />
                </div>
                <div className="sign-line"></div>
                <p><strong>Dr. Satyam Vishwakarma</strong></p>
                <span>Consultant Physiotherapist</span>
                <span style={{ fontWeight: "700", color: "#0284c7" }}>Reg. No: PHY/11123</span>
                <span>Vindhy Physiotherapy &amp; Rehab Center</span>
              </div>

              <div className="receipt-footer">
                <p>Thank you for choosing Vindhy Physiotherapy &amp; Rehab Center</p>
                <span>For appointments &amp; medical inquiries: Call 9793093316 | WhatsApp: 9793093316 | Atal Chauraha (Amravati), Vindhyachal, Mirzapur</span>
              </div>
            </div>

            {/* Quick Sticky Bottom WhatsApp Action on Mobile */}
            <div className="mobile-receipt-bottom-bar hide-on-desktop" style={{ marginTop: "14px" }}>
              <button
                className="whatsapp-share-btn main-whatsapp-action"
                onClick={() => handleWhatsAppDirectShare(activeReceipt)}
              >
                <span style={{ fontSize: "18px" }}>💬</span>
                <span>Send Receipt via WhatsApp (+91 {activeReceipt.patient.phone})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= EDIT RECEIPT & VISIT MODAL (DOCTOR ONLY) ================= */}
      {editingReceiptVisit && (
        <div className="add-visit-modal-overlay" style={{ zIndex: 11000 }}>
          <div
            className="add-visit-card"
            style={{
              maxWidth: "520px",
              width: "100%",
              background: "#ffffff",
              borderRadius: "16px",
              border: "2px solid #0284c7",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
              padding: "22px 24px",
              boxSizing: "border-box",
              color: "#0f172a"
            }}
          >
            {/* Modal Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", paddingBottom: "12px", borderBottom: "1.5px solid #f1f5f9" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ fontSize: "22px" }}>✏️</span>
                <div>
                  <h3 style={{ margin: 0, fontSize: "18px", fontWeight: "800", color: "#0f172a" }}>
                    Edit Receipt &amp; Visit Details
                  </h3>
                  <span style={{ fontSize: "12px", color: "#64748b" }}>
                    {selectedPatient?.name || editingReceiptVisit.patientName || "Patient"} • ID: {selectedPatient?.patientId || editingReceiptVisit.patientId}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingReceiptVisit(null)}
                style={{
                  background: "#f1f5f9",
                  border: "none",
                  borderRadius: "8px",
                  width: "32px",
                  height: "32px",
                  cursor: "pointer",
                  fontSize: "14px",
                  fontWeight: "800",
                  color: "#64748b"
                }}
              >
                ✕
              </button>
            </div>

            {editReceiptError && (
              <div style={{ background: "#fee2e2", border: "1px solid #f87171", color: "#dc2626", borderRadius: "8px", padding: "8px 12px", marginBottom: "14px", fontSize: "13px", fontWeight: "700" }}>
                ⚠️ {editReceiptError}
              </div>
            )}

            <form onSubmit={handleSaveReceiptEdit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {/* Visit Number - Highlighted Primary Field */}
              <div style={{ background: "#f0f9ff", border: "1.5px solid #38bdf8", borderRadius: "10px", padding: "12px 14px" }}>
                <label style={{ display: "block", fontSize: "13px", fontWeight: "800", color: "#0369a1", marginBottom: "6px" }}>
                  🔢 Visit Number (Receipt #)
                </label>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "15px", fontWeight: "800", color: "#0284c7" }}>Visit #</span>
                  <input
                    type="number"
                    min="1"
                    max="999"
                    required
                    style={{
                      flex: 1,
                      padding: "8px 12px",
                      borderRadius: "8px",
                      border: "1.5px solid #0284c7",
                      fontSize: "16px",
                      fontWeight: "800",
                      color: "#0f172a",
                      background: "#ffffff"
                    }}
                    value={editReceiptForm.visitNumber}
                    onChange={(e) => setEditReceiptForm({ ...editReceiptForm, visitNumber: e.target.value })}
                  />
                </div>
                <p style={{ margin: "6px 0 0 0", fontSize: "11.5px", color: "#0284c7" }}>
                  💡 Updates receipt slip number and reflects immediately in Doctor and Patient Portals.
                </p>
              </div>

              {/* Date and Time */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#475569", marginBottom: "4px" }}>
                    📅 Visit Date
                  </label>
                  <input
                    type="date"
                    required
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "1.5px solid #cbd5e1",
                      fontSize: "13px",
                      boxSizing: "border-box"
                    }}
                    value={editReceiptForm.date}
                    onChange={(e) => setEditReceiptForm({ ...editReceiptForm, date: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#475569", marginBottom: "4px" }}>
                    ⏰ Visit Time
                  </label>
                  <input
                    type="text"
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "1.5px solid #cbd5e1",
                      fontSize: "13px",
                      boxSizing: "border-box"
                    }}
                    value={editReceiptForm.time}
                    placeholder="10:30 AM"
                    onChange={(e) => setEditReceiptForm({ ...editReceiptForm, time: e.target.value })}
                  />
                </div>
              </div>

              {/* Fee Amount with Quick 1-Tap Chips */}
              <div style={{
                background: "#f0fdf4",
                border: "1.5px solid #86efac",
                borderRadius: "10px",
                padding: "12px 14px"
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "800", color: "#065f46", margin: 0 }}>
                    💰 Consultation / Session Fee (₹)
                  </label>
                  <span style={{ fontSize: "11.5px", color: "#047857", fontWeight: "700" }}>Default: ₹200 (Tap to change)</span>
                </div>

                <PaymentModeSlider
                  compact
                  value={editReceiptForm.paymentMode || "Cash"}
                  onChange={(mode) => setEditReceiptForm({ ...editReceiptForm, paymentMode: mode })}
                />

                <div style={{ display: "flex", gap: "6px", marginBottom: "8px", marginTop: "8px", flexWrap: "wrap" }}>
                  {[
                    { val: "200", label: "₹200 (Default)" },
                    { val: "300", label: "₹300" },
                    { val: "500", label: "₹500" },
                    { val: "700", label: "₹700" },
                    { val: "1000", label: "₹1000" },
                    { val: "0", label: "₹0 (Pkg / Free)" }
                  ].map((chip) => {
                    const isSelected = String(editReceiptForm.fee).replace(/[^0-9]/g, "") === chip.val;
                    return (
                      <button
                        key={chip.val}
                        type="button"
                        onClick={() => setEditReceiptForm({ ...editReceiptForm, fee: chip.val })}
                        style={{
                          padding: "6px 12px",
                          borderRadius: "7px",
                          fontSize: "12px",
                          fontWeight: "800",
                          cursor: "pointer",
                          border: isSelected ? "2px solid #047857" : "1.5px solid #cbd5e1",
                          background: isSelected ? "#059669" : "#ffffff",
                          color: isSelected ? "#ffffff" : "#0f172a",
                          boxShadow: isSelected ? "0 2px 6px rgba(5, 150, 105, 0.3)" : "none",
                          transition: "all 0.15s ease"
                        }}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>

                <div style={{
                  display: "flex",
                  alignItems: "center",
                  maxWidth: "220px",
                  background: "#ffffff",
                  border: "2px solid #86efac",
                  borderRadius: "10px",
                  overflow: "hidden",
                  boxShadow: "0 2px 5px rgba(0,0,0,0.04)"
                }}>
                  <span style={{
                    padding: "9px 14px",
                    background: "#ecfdf5",
                    color: "#065f46",
                    fontWeight: "900",
                    fontSize: "17px",
                    borderRight: "1.5px solid #86efac",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    userSelect: "none"
                  }}>
                    ₹
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    style={{
                      flex: 1,
                      border: "none",
                      outline: "none",
                      padding: "9px 12px",
                      fontSize: "16px",
                      fontWeight: "800",
                      color: "#0f172a",
                      background: "transparent",
                      width: "100%",
                      minWidth: 0
                    }}
                    value={String(editReceiptForm.fee !== undefined ? editReceiptForm.fee : "200").replace(/[^0-9]/g, "")}
                    onChange={(e) => setEditReceiptForm({ ...editReceiptForm, fee: e.target.value })}
                    placeholder="200"
                  />
                </div>
              </div>

              {/* Diagnosis / Clinical Condition */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px", flexWrap: "wrap", gap: "6px" }}>
                  <label style={{ margin: 0, fontSize: "12px", fontWeight: "700", color: "#475569" }}>
                    🩺 Clinical Diagnosis / Condition
                  </label>
                  <span style={{ fontSize: "11px", color: "#0284c7" }}>1-Tap quick condition:</span>
                </div>
                <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", marginBottom: "6px" }}>
                  {[
                    "Spine & Back Pain",
                    "Sciatica & Nerve Pain",
                    "Cervical Spondylosis",
                    "Frozen Shoulder",
                    "Knee Osteoarthritis",
                    "Cupping Therapy",
                    "Stroke / Paralysis Rehab",
                    "CP Child Therapy",
                    "Sports Injury",
                    "Bell's Palsy",
                    "Post-Surgical Rehab"
                  ].map((symptom) => (
                    <button
                      key={symptom}
                      type="button"
                      onClick={() => setEditReceiptForm({ ...editReceiptForm, diagnosis: symptom, reason: editReceiptForm.reason || symptom })}
                      style={{
                        padding: "3px 8px",
                        borderRadius: "6px",
                        fontSize: "11px",
                        fontWeight: "600",
                        background: editReceiptForm.diagnosis === symptom ? "#0284c7" : "#f1f5f9",
                        color: editReceiptForm.diagnosis === symptom ? "#ffffff" : "#334155",
                        border: "1px solid #cbd5e1",
                        cursor: "pointer"
                      }}
                    >
                      {symptom}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "1.5px solid #cbd5e1",
                    fontSize: "13px",
                    boxSizing: "border-box"
                  }}
                  value={editReceiptForm.diagnosis}
                  placeholder="e.g. Lumbar Spondylosis (L4-L5 Disc Bulge) with Sciatica"
                  onChange={(e) => setEditReceiptForm({ ...editReceiptForm, diagnosis: e.target.value })}
                />
              </div>

              {/* Treatment Reason / Focus & Administered Procedures */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px", flexWrap: "wrap", gap: "6px" }}>
                  <label style={{ margin: 0, fontSize: "12px", fontWeight: "700", color: "#475569" }}>
                    ⚡ Treatment Reason & Procedures Administered
                  </label>
                  <span style={{ fontSize: "11px", color: "#059669" }}>Tap to add procedure:</span>
                </div>
                <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", marginBottom: "6px" }}>
                  {[
                    "Electrotherapy (IFT)",
                    "Spinal Traction & Decompression",
                    "Cupping Therapy (Hijama)",
                    "Manual Mobilization & Stretches",
                    "Therapeutic Ultrasound",
                    "Targeted Isometric Exercises",
                    "Hot Pack / Moist Heat"
                  ].map((proc) => (
                    <button
                      key={proc}
                      type="button"
                      onClick={() => {
                        const cur = (editReceiptForm.reason || "").trim();
                        setEditReceiptForm({
                          ...editReceiptForm,
                          reason: cur ? `${cur} + ${proc}` : proc
                        });
                      }}
                      style={{
                        padding: "3px 8px",
                        borderRadius: "6px",
                        fontSize: "11px",
                        fontWeight: "600",
                        background: "#ecfdf5",
                        color: "#065f46",
                        border: "1px solid #a7f3d0",
                        cursor: "pointer"
                      }}
                    >
                      + {proc}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "1.5px solid #cbd5e1",
                    fontSize: "13px",
                    boxSizing: "border-box"
                  }}
                  value={editReceiptForm.reason}
                  placeholder="e.g. Cervical spine mobilization & traction + IFT"
                  onChange={(e) => setEditReceiptForm({ ...editReceiptForm, reason: e.target.value })}
                />
              </div>

              {/* Follow-Up Date & Follow-Up Timing with 1-Tap Presets */}
              <div style={{
                background: "#f8fafc",
                border: "1.5px solid #e2e8f0",
                borderRadius: "10px",
                padding: "12px 14px"
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px", flexWrap: "wrap", gap: "6px" }}>
                  <label style={{ margin: 0, fontSize: "12.5px", fontWeight: "800", color: "#1e293b" }}>
                    🗓️ Next Follow-Up Date &amp; Timing
                  </label>
                  <span style={{ fontSize: "11.5px", color: "#0284c7", fontWeight: "700" }}>1-Tap Presets:</span>
                </div>

              {/* 1-Tap Follow-Up Presets */}
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "10px" }}>
                {(() => {
                  const today = new Date();
                  const getOffsetDate = (offsetDays) => {
                    const d = new Date();
                    d.setDate(today.getDate() + offsetDays);
                    return d.toISOString().slice(0, 10);
                  };

                  const tomStr = getOffsetDate(1);
                  const in2Str = getOffsetDate(2);
                  const in3Str = getOffsetDate(3);
                  const in7Str = getOffsetDate(7);
                  const in15Str = getOffsetDate(15);

                  return [
                    { label: "Tomorrow", date: tomStr },
                    { label: "+2 Days", date: in2Str },
                    { label: "+3 Days", date: in3Str },
                    { label: "+7 Days (1 Wk)", date: in7Str },
                    { label: "+15 Days", date: in15Str },
                    { label: "None / SOS (Clear)", date: "" }
                  ].map((p) => {
                    const isSel = (editReceiptForm.followUpDate || "") === p.date;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setEditReceiptForm({
                          ...editReceiptForm,
                          followUpDate: p.date,
                          followUpTime: p.date ? (editReceiptForm.followUpTime || "10:30 AM") : ""
                        })}
                        style={{
                          padding: "5px 10px",
                          borderRadius: "6px",
                          fontSize: "11.5px",
                          fontWeight: "700",
                          cursor: "pointer",
                          background: isSel ? "#0284c7" : "#ffffff",
                          color: isSel ? "#ffffff" : "#334155",
                          border: isSel ? "1.5px solid #0284c7" : "1.5px solid #cbd5e1"
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  });
                })()}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "11.5px", fontWeight: "700", color: "#475569", marginBottom: "4px" }}>
                    Follow-Up Date
                  </label>
                  <input
                    type="date"
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "1.5px solid #cbd5e1",
                      fontSize: "13px",
                      background: "#ffffff",
                      boxSizing: "border-box"
                    }}
                    value={editReceiptForm.followUpDate || ""}
                    onChange={(e) => setEditReceiptForm({ ...editReceiptForm, followUpDate: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "11.5px", fontWeight: "700", color: "#475569", marginBottom: "4px" }}>
                    Follow-Up Timing
                  </label>
                  <input
                    type="text"
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "1.5px solid #cbd5e1",
                      fontSize: "13px",
                      background: "#ffffff",
                      boxSizing: "border-box"
                    }}
                    value={editReceiptForm.followUpTime || ""}
                    placeholder="10:30 AM"
                    onChange={(e) => setEditReceiptForm({ ...editReceiptForm, followUpTime: e.target.value })}
                  />
                </div>
              </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "10px" }}>
            <button
              type="button"
              onClick={() => setEditingReceiptVisit(null)}
              style={{
                padding: "9px 16px",
                borderRadius: "8px",
                border: "1.5px solid #cbd5e1",
                background: "#ffffff",
                color: "#475569",
                fontWeight: "700",
                fontSize: "13px",
                cursor: "pointer"
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editReceiptSaving}
              style={{
                padding: "9px 18px",
                borderRadius: "8px",
                border: "none",
                background: "linear-gradient(135deg, #0284c7, #0369a1)",
                color: "#ffffff",
                fontWeight: "800",
                fontSize: "13px",
                cursor: "pointer",
                boxShadow: "0 2px 8px rgba(2, 132, 199, 0.3)"
              }}
            >
              {editReceiptSaving ? "Saving..." : "💾 Save Receipt Changes"}
            </button>
          </div>
        </form>
          </div>
        </div >
      )
}

{/* ================= STEP 2: DOCTOR CONSULTATION & FEE DIALOG MODAL ================= */ }
{
  activeConsultPatient && (
    <div className="add-visit-modal-overlay">
      <div className="add-visit-card consultation-premium-card" style={{ maxWidth: "680px", width: "100%", background: "#ffffff", borderRadius: "18px", border: "1.5px solid #cbd5e1", boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)", padding: "22px 24px", boxSizing: "border-box", color: "#0f172a" }}>

        {/* Modal Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px", paddingBottom: "14px", borderBottom: "1.5px solid #f1f5f9", gap: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1, minWidth: 0 }}>
            <div style={{ flexShrink: 0 }}>
              <PatientAvatar patient={activeConsultPatient} size={48} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px", flexWrap: "wrap" }}>
                <span style={{ fontSize: "11px", fontWeight: "800", background: "#fef3c7", color: "#92400e", padding: "3px 9px", borderRadius: "6px", letterSpacing: "0.3px", textTransform: "uppercase" }}>
                  🩺 Doctor Consultation &amp; Slip
                </span>
              </div>
              <h3 style={{ margin: "2px 0", color: "#0f172a", fontSize: "18px", fontWeight: "800", letterSpacing: "-0.3px", wordBreak: "break-word" }}>
                {activeConsultPatient.name}
              </h3>
              <p style={{ margin: 0, color: "#475569", fontSize: "12.5px", fontWeight: "500", wordBreak: "break-word", lineHeight: 1.4 }}>
                ID: <strong style={{ color: "#0284c7" }}>{activeConsultPatient.patientId}</strong> • {activeConsultPatient.age}y/{activeConsultPatient.gender} • <strong style={{ color: "#0f172a" }}>+91 {activeConsultPatient.phone}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            className="secondary-btn close-btn"
            onClick={() => setActiveConsultPatient(null)}
            style={{ fontSize: "16px", padding: "6px 11px", borderRadius: "8px", background: "#f1f5f9", color: "#475569", border: "1px solid #cbd5e1", cursor: "pointer", flexShrink: 0 }}
            title="Close"
          >
            ✕
          </button>
        </div>

        {/* Quick Patient Intake Problem Banner */}
        <div style={{ background: "#f0fdfa", border: "1.5px solid #99f6e4", borderRadius: "12px", padding: "12px 14px", marginBottom: "16px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))", gap: "8px 12px", fontSize: "13px" }}>
            <div><span style={{ color: "#0f766e", fontWeight: "700" }}>Chief Concern:</span> <strong style={{ color: "#134e4a", marginLeft: "4px" }}>{activeConsultPatient.firstVisitReason || "General Rehabilitation"}</strong></div>
            <div><span style={{ color: "#0f766e", fontWeight: "700" }}>Duration:</span> <strong style={{ color: "#b45309", marginLeft: "4px" }}>{activeConsultPatient.duration || "1 to 2 Weeks"}</strong></div>
          </div>
          {activeConsultPatient.complaint && (
            <div style={{ color: "#334155", marginTop: "6px", fontSize: "12.5px", paddingTop: "6px", borderTop: "1px dashed #ccfbf1" }}>
              <span style={{ color: "#0f766e", fontWeight: "700" }}>Reported Symptoms:</span> <em style={{ color: "#1e293b" }}>"{activeConsultPatient.complaint}"</em>
            </div>
          )}
        </div>

        <form onSubmit={handleFinalizeConsultationSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {/* Consultation Date & Time */}
          <div className="form-row-2">
            <label style={{ margin: 0, fontWeight: "800", color: "#0f172a", fontSize: "13px", display: "flex", flexDirection: "column", gap: "6px" }}>
              <span>📅 Consultation Date <span style={{ color: "#e11d48" }}>*</span></span>
              <input
                type="date"
                required
                value={consultForm.visitDate}
                onChange={(e) => setConsultForm({ ...consultForm, visitDate: e.target.value })}
                style={{ height: "44px", width: "100%", padding: "8px 12px", borderRadius: "8px", border: "1.5px solid #cbd5e1", fontSize: "13.5px", color: "#0f172a", background: "#ffffff", fontWeight: "600", boxSizing: "border-box" }}
              />
            </label>

            <label style={{ margin: 0, fontWeight: "800", color: "#0f172a", fontSize: "13px", display: "flex", flexDirection: "column", gap: "6px" }}>
              <span>🕒 Consultation Time <span style={{ color: "#e11d48" }}>*</span></span>
              <select
                value={consultForm.visitTimeSelect || "10:30 AM"}
                onChange={(e) => {
                  const val = e.target.value;
                  setConsultForm({
                    ...consultForm,
                    visitTimeSelect: val,
                    visitTime: val === "Custom" ? "" : val
                  });
                }}
                style={{ height: "44px", width: "100%", padding: "8px 12px", borderRadius: "8px", border: "1.5px solid #cbd5e1", fontSize: "13.5px", color: "#0f172a", background: "#ffffff", fontWeight: "700", boxSizing: "border-box" }}
              >
                <option value="09:00 AM">09:00 AM</option>
                <option value="09:30 AM">09:30 AM</option>
                <option value="10:00 AM">10:00 AM</option>
                <option value="10:30 AM">10:30 AM</option>
                <option value="11:00 AM">11:00 AM</option>
                <option value="11:30 AM">11:30 AM</option>
                <option value="12:00 PM">12:00 PM</option>
                <option value="12:30 PM">12:30 PM</option>
                <option value="01:00 PM">01:00 PM</option>
                <option value="04:00 PM">04:00 PM</option>
                <option value="04:30 PM">04:30 PM</option>
                <option value="05:00 PM">05:00 PM</option>
                <option value="05:30 PM">05:30 PM</option>
                <option value="06:00 PM">06:00 PM</option>
                <option value="06:30 PM">06:30 PM</option>
                <option value="07:00 PM">07:00 PM</option>
                <option value="07:30 PM">07:30 PM</option>
                <option value="08:00 PM">08:00 PM</option>
                <option value="08:30 PM">08:30 PM</option>
                <option value="Custom">✏️ Custom / Other Time...</option>
              </select>
            </label>
          </div>

          {consultForm.visitTimeSelect === "Custom" && (
            <div className="form-row-1">
              <label style={{ margin: 0, fontWeight: "800", color: "#0f172a", fontSize: "13px", display: "flex", flexDirection: "column", gap: "6px" }}>
                <span>Enter Specific Consultation Time <span style={{ color: "#e11d48" }}>*</span></span>
                <input
                  type="text"
                  required
                  value={consultForm.visitTime}
                  onChange={(e) => setConsultForm({ ...consultForm, visitTime: e.target.value })}
                  placeholder="e.g. 09:45 PM"
                  style={{ height: "44px", width: "100%", padding: "8px 12px", borderRadius: "8px", border: "1.5px solid #cbd5e1", fontSize: "13.5px", color: "#0f172a", background: "#ffffff", fontWeight: "600", boxSizing: "border-box" }}
                />
              </label>
            </div>
          )}

          {/* Diagnosis Field */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px", flexWrap: "wrap", gap: "6px" }}>
              <label style={{ margin: 0, fontWeight: "800", color: "#0f172a", fontSize: "13px", display: "block" }}>
                <span>🩺 Final Clinical Diagnosis &amp; Assessment <span style={{ color: "#e11d48" }}>*</span></span>
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!consultForm.diagnosis.trim()) return;
                  const translated = translateSymptomsToEnglish(consultForm.diagnosis);
                  setConsultForm({ ...consultForm, diagnosis: translated });
                }}
                disabled={!consultForm.diagnosis}
                style={{
                  background: "linear-gradient(135deg, #7c3aed, #6d28d9)",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "6px",
                  padding: "5px 12px",
                  fontSize: "12px",
                  fontWeight: "800",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  boxShadow: "0 2px 6px rgba(124, 58, 237, 0.25)"
                }}
              >
                ✨ AI Convert to Medical English
              </button>
            </div>
            <input
              type="text"
              required
              value={consultForm.diagnosis}
              onChange={(e) => setConsultForm({ ...consultForm, diagnosis: e.target.value })}
              placeholder="e.g. Spine & Back Pain (Active Rehabilitation)"
              style={{ height: "44px", width: "100%", padding: "8px 12px", borderRadius: "8px", border: "1.5px solid #cbd5e1", fontSize: "13.5px", color: "#0f172a", background: "#ffffff", fontWeight: "700", boxSizing: "border-box" }}
            />
          </div>

          {/* Therapy & Treatment Notes */}
          <div>
            <label style={{ display: "block", marginBottom: "6px", fontWeight: "800", color: "#0f172a", fontSize: "13px" }}>
              ⚡ Therapy & Treatment Administered Today <span style={{ color: "#e11d48" }}>*</span>
            </label>
            <textarea
              rows="3"
              required
              value={consultForm.treatmentNotes}
              onChange={(e) => setConsultForm({ ...consultForm, treatmentNotes: e.target.value })}
              placeholder="e.g. Electrotherapy (IFT) + Targeted manual decompression + Isometric strengthening exercises."
              style={{ display: "block", width: "100%", minHeight: "80px", padding: "10px 12px", borderRadius: "8px", border: "1.5px solid #cbd5e1", fontSize: "13px", color: "#0f172a", background: "#ffffff", lineHeight: "1.45", fontWeight: "600", boxSizing: "border-box" }}
            />
          </div>

          {/* Fee Entry with Quick 1-Tap Chips */}
          <div style={{
            background: "#f0fdf4",
            border: "1.5px solid #86efac",
            borderRadius: "12px",
            padding: "14px 16px"
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", flexWrap: "wrap", gap: "6px" }}>
              <label style={{ margin: 0, color: "#065f46", fontWeight: "800", fontSize: "13.5px" }}>
                💰 Consultation & Therapy Fee (₹) <span style={{ color: "#e11d48" }}>*</span>
              </label>
              <span style={{ fontSize: "12px", color: "#047857", fontWeight: "700" }}>
                Tap amount to select in 1 tap
              </span>
            </div>
            <PaymentModeSlider
              value={consultForm.paymentMode || "Cash"}
              onChange={(mode) => setConsultForm({ ...consultForm, paymentMode: mode })}
            />
            <div style={{ display: "flex", gap: "8px", marginBottom: "10px", flexWrap: "wrap" }}>
              {[
                { val: "200", label: "₹200 (Default)" },
                { val: "300", label: "₹300" },
                { val: "500", label: "₹500" },
                { val: "700", label: "₹700" },
                { val: "1000", label: "₹1000" },
                { val: "0", label: "₹0 (Pkg / Free)" }
              ].map((chip) => {
                const isSelected = String(consultForm.fee) === chip.val;
                return (
                  <button
                    key={chip.val}
                    type="button"
                    onClick={() => setConsultForm({ ...consultForm, fee: chip.val })}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "8px",
                      fontSize: "13px",
                      fontWeight: "800",
                      cursor: "pointer",
                      border: isSelected ? "2px solid #047857" : "1.5px solid #94a3b8",
                      background: isSelected ? "#059669" : "#ffffff",
                      color: isSelected ? "#ffffff" : "#0f172a",
                      boxShadow: isSelected ? "0 3px 8px rgba(5, 150, 105, 0.4)" : "0 1px 2px rgba(0,0,0,0.05)",
                      transition: "all 0.15s ease"
                    }}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
            <div style={{
              display: "flex",
              alignItems: "center",
              maxWidth: "240px",
              background: "#ffffff",
              border: "2px solid #86efac",
              borderRadius: "10px",
              overflow: "hidden",
              boxShadow: "0 2px 5px rgba(0,0,0,0.04)"
            }}>
              <span style={{
                padding: "9px 14px",
                background: "#ecfdf5",
                color: "#065f46",
                fontWeight: "900",
                fontSize: "17px",
                borderRight: "1.5px solid #86efac",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                userSelect: "none"
              }}>
                ₹
              </span>
              <input
                type="number"
                required
                min="0"
                step="50"
                value={String(consultForm.fee !== undefined ? consultForm.fee : "200").replace(/[^0-9]/g, "")}
                onChange={(e) => setConsultForm({ ...consultForm, fee: e.target.value })}
                placeholder="200"
                style={{
                  flex: 1,
                  border: "none",
                  outline: "none",
                  padding: "9px 12px",
                  fontSize: "16px",
                  fontWeight: "800",
                  color: "#0f172a",
                  background: "transparent",
                  width: "100%",
                  minWidth: 0
                }}
              />
            </div>
          </div>

          {/* Next Follow-Up Session Section */}
          <div style={{ background: "#f8fafc", border: "1.5px solid #cbd5e1", borderRadius: "12px", padding: "14px 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", flexWrap: "wrap", gap: "6px" }}>
              <label style={{ margin: 0, color: "#0f172a", fontWeight: "800", fontSize: "13px" }}>
                🗓️ Next Follow-Up Session <span style={{ color: "#64748b", fontSize: "12px", fontWeight: "600" }}>(Optional)</span>
              </label>
              {(() => {
                const tomStr = (() => {
                  const d = new Date();
                  d.setDate(d.getDate() + 1);
                  return d.toISOString().slice(0, 10);
                })();
                const in2Str = (() => {
                  const d = new Date();
                  d.setDate(d.getDate() + 2);
                  return d.toISOString().slice(0, 10);
                })();
                const isTom = consultForm.followUpDate === tomStr;
                const isIn2 = consultForm.followUpDate === in2Str;

                return (
                  <div style={{ display: "inline-flex", gap: "6px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setConsultForm({ ...consultForm, followUpDate: tomStr, followUpTime: consultForm.followUpTime || "10:30 AM" });
                      }}
                      style={{
                        padding: "5px 10px",
                        fontSize: "12px",
                        fontWeight: "800",
                        borderRadius: "6px",
                        border: isTom ? "1.5px solid #10b981" : "1.5px solid #94a3b8",
                        background: isTom ? "#ecfdf5" : "#ffffff",
                        color: isTom ? "#065f46" : "#0f172a",
                        cursor: "pointer",
                        transition: "all 0.15s ease"
                      }}
                    >
                      ⚡ Tomorrow (Daily)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConsultForm({ ...consultForm, followUpDate: in2Str, followUpTime: consultForm.followUpTime || "10:30 AM" });
                      }}
                      style={{
                        padding: "5px 10px",
                        fontSize: "12px",
                        fontWeight: "800",
                        borderRadius: "6px",
                        border: isIn2 ? "1.5px solid #10b981" : "1.5px solid #94a3b8",
                        background: isIn2 ? "#ecfdf5" : "#ffffff",
                        color: isIn2 ? "#065f46" : "#0f172a",
                        cursor: "pointer",
                        transition: "all 0.15s ease"
                      }}
                    >
                      In 2 Days
                    </button>
                    {consultForm.followUpDate && (
                      <button
                        type="button"
                        onClick={() => setConsultForm({ ...consultForm, followUpDate: "", followUpTime: "" })}
                        style={{
                          padding: "5px 10px",
                          fontSize: "12px",
                          fontWeight: "800",
                          borderRadius: "6px",
                          border: "1.5px solid #fca5a5",
                          background: "#fef2f2",
                          color: "#dc2626",
                          cursor: "pointer",
                          transition: "all 0.15s ease"
                        }}
                      >
                        ✕ Clear
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>
            <div className="form-row-2">
              <label style={{ margin: 0, fontWeight: "700", color: "#334155", fontSize: "12.5px", display: "flex", flexDirection: "column", gap: "6px" }}>
                <span>Follow-Up Date</span>
                <input
                  type="date"
                  value={consultForm.followUpDate}
                  onChange={(e) => setConsultForm({ ...consultForm, followUpDate: e.target.value })}
                  style={{ height: "40px", width: "100%", padding: "7px 10px", borderRadius: "6px", border: "1.5px solid #cbd5e1", fontSize: "13px", color: "#0f172a", background: "#ffffff", fontWeight: "600", boxSizing: "border-box" }}
                />
              </label>
              <label style={{ margin: 0, fontWeight: "700", color: "#334155", fontSize: "12.5px", display: "flex", flexDirection: "column", gap: "6px" }}>
                <span>Follow-Up Time</span>
                <select
                  value={consultForm.followUpTime || "10:30 AM"}
                  onChange={(e) => setConsultForm({ ...consultForm, followUpTime: e.target.value })}
                  disabled={!consultForm.followUpDate}
                  style={{ height: "40px", width: "100%", padding: "7px 10px", borderRadius: "6px", border: "1.5px solid #cbd5e1", fontSize: "13px", color: "#0f172a", background: "#ffffff", fontWeight: "600", boxSizing: "border-box" }}
                >
                  <option value="10:00 AM">10:00 AM</option>
                  <option value="10:30 AM">10:30 AM</option>
                  <option value="11:00 AM">11:00 AM</option>
                  <option value="11:30 AM">11:30 AM</option>
                  <option value="12:00 PM">12:00 PM</option>
                  <option value="04:00 PM">04:00 PM</option>
                  <option value="04:30 PM">04:30 PM</option>
                  <option value="05:00 PM">05:00 PM</option>
                  <option value="05:30 PM">05:30 PM</option>
                  <option value="06:00 PM">06:00 PM</option>
                  <option value="07:00 PM">07:00 PM</option>
                </select>
              </label>
            </div>
          </div>

          {/* Submit Button */}
          <div className="form-actions-bar" style={{ marginTop: "10px" }}>
            <button
              type="submit"
              className="primary-btn"
              disabled={consultLoading}
              style={{
                minHeight: "50px",
                fontSize: "15px",
                fontWeight: "800",
                width: "100%",
                background: "linear-gradient(135deg, #059669 0%, #047857 100%)",
                color: "#ffffff",
                border: "none",
                borderRadius: "10px",
                boxShadow: "0 6px 16px rgba(5, 150, 105, 0.4)",
                cursor: "pointer",
                letterSpacing: "0.2px"
              }}
            >
              {consultLoading ? "⏳ Finalizing Consultation & Generating Slip..." : "🩺 Issue Slip & Finalize Receipt (WhatsApp PDF)"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

{/* 4-Item Doctor Mobile Bottom Nav (Matching Image 3) */ }
<nav className="mobile-bottom-nav-4 doctor-bottom-nav">
  <button
    className={`nav-item-4 ${activeTab === "dashboard" && !showDoctorMore ? "active" : ""}`}
    onClick={() => selectDoctorTab("dashboard")}
  >
    <span className="nav-icon-4">🏠</span>
    <span className="nav-label-4">Home</span>
  </button>

  <button
    className={`nav-item-4 ${activeTab === "patients" && !showDoctorMore ? "active" : ""}`}
    onClick={() => { selectDoctorTab("patients"); fetchPatients(); }}
  >
    <span className="nav-icon-4">👥</span>
    <span className="nav-label-4">Patients</span>
    {(() => {
      const livePatientsBadge = patients.length > 0
        ? patients.filter(p => isEnrolledPatient(p)).length
        : (stats.totalPatients || 0);
      return livePatientsBadge > 0 ? <span className="bottom-nav-badge">{livePatientsBadge}</span> : null;
    })()}
  </button>

  <button
    className={`nav-item-4 ${activeTab === "today" && !showDoctorMore ? "active" : ""}`}
    onClick={() => { selectDoctorTab("today"); fetchTodayVisits(); }}
  >
    <span className="nav-icon-4">📅</span>
    <span className="nav-label-4">Today's Visits</span>
    {todayVisits.length > 0 && <span className="bottom-nav-badge green">{todayVisits.length}</span>}
  </button>

  <button
    className={`nav-item-4 ${showDoctorMore ? "active" : ""}`}
    onClick={toggleDoctorMore}
  >
    <span className="nav-icon-4">☰</span>
    <span className="nav-label-4">More</span>
    {(enquiries.filter(e => isWebsiteConsultationLead(e) && e.status !== "Hidden" && e.status !== "Hidden / Spam" && !isEnquiryEnrolled(e)).length + todayExpectedList.length + doctorNotifications.filter(n => n.kind === "appointment").length) > 0 && (
      <span className="bottom-nav-badge orange">{enquiries.filter(e => isWebsiteConsultationLead(e) && e.status !== "Hidden" && e.status !== "Hidden / Spam" && !isEnquiryEnrolled(e)).length + todayExpectedList.length + doctorNotifications.filter(n => n.kind === "appointment").length}</span>
    )}
  </button>
</nav>

{/* Doctor More Action Sheet (Redesigned Cool Control Center) */ }
{
  showDoctorMore && (
    <div className="app-more-sheet-overlay" onClick={() => setShowDoctorMore(false)}>
      <div className="app-more-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="more-sheet-handle"></div>
        <div className="doctor-more-hero-header">
          <div>
            <h3>Doctor Control Center</h3>
            <p>Dr. Satyam Vishwakarma • Vindhy Physio</p>
          </div>
          <button
            className="close-sheet-btn doctor-more-close-btn"
            onClick={() => setShowDoctorMore(false)}
            aria-label="Close Doctor Control Center"
          >
            ✕
          </button>
        </div>

        {/* 2 Featured Gradient Quick Tiles */}
        <div className="doctor-more-featured-grid">
          <a
            href="https://shivamvishwakarma0000.github.io/vindhy-/"
            target="_blank"
            rel="noopener noreferrer"
            className="doctor-more-feature-tile mgmt"
            onClick={() => setShowDoctorMore(false)}
          >
            <span className="tile-emoji">🗂️</span>
            <div>
              <strong style={{ display: "block" }}>Management App</strong>
              <small>Open external portal</small>
            </div>
          </a>

          <button
            type="button"
            className={`doctor-more-feature-tile refresh vindhy-refresh-btn ${isDoctorRefreshing ? "is-syncing" : ""} ${doctorRefreshDone ? "is-refresh-done" : ""}`}
            disabled={isDoctorRefreshing}
            onClick={async () => {
              await handleDoctorFullRefresh();
              setTimeout(() => setShowDoctorMore(false), 900);
            }}
          >
            <span className="tile-emoji">
              <RefreshCircleIcon syncing={isDoctorRefreshing} done={doctorRefreshDone} size={22} />
            </span>
            <div>
              <strong style={{ display: "block" }}>
                {isDoctorRefreshing ? "Syncing..." : doctorRefreshDone ? "Synced!" : "Fast Refresh"}
              </strong>
              <small>Sync Sheet &amp; updates</small>
            </div>
          </button>
        </div>

        <div className="more-sheet-grid">
          <button
            type="button"
            className="more-sheet-item dm-row-reviews"
            onClick={() => {
              selectDoctorTab("reviews");
              fetchReviewQueue();
            }}
            style={{ padding: "12px 14px" }}
          >
            <span className="sheet-icon">⭐</span>
            <div className="sheet-info">
              <strong style={{ fontSize: "14px" }}>
                Post-Consultation Reviews
                {pendingReviews && pendingReviews.length > 0 && (
                  <span style={{ fontSize: "11.5px", fontWeight: "800", background: readyReviews.length > 0 ? "#DCFCE7" : "#EFF6FF", color: readyReviews.length > 0 ? "#047857" : "#1D4ED8", border: readyReviews.length > 0 ? "1px solid #86EFAC" : "1px solid #BFDBFE", padding: "1px 7px", borderRadius: "999px", marginLeft: "6px" }}>
                    {readyReviews.length > 0 ? `${readyReviews.length} Ready` : `${pendingReviews.length} Scheduled`}
                  </span>
                )}
              </strong>
            </div>
            <span className="more-arrow">›</span>
          </button>

          <button className="more-sheet-item dm-row-settings" onClick={() => selectDoctorTab("settings")} style={{ padding: "12px 14px" }}>
            <span className="sheet-icon">⚙️</span>
            <div className="sheet-info">
              <strong style={{ fontSize: "14px" }}>Cloud Settings &amp; 11:40 PM Drive Backup</strong>
            </div>
            <span className="more-arrow">›</span>
          </button>

          <button
            type="button"
            className="more-sheet-item dm-row-exit"
            onClick={(e) => {
              e.stopPropagation();
              setShowDoctorMore(false);
              try {
                localStorage.setItem("active_portal", "closed");
                sessionStorage.removeItem("vindhy_doctor_active_tab");
                sessionStorage.removeItem("vindhy_doctor_selected_patient");
                if (window.location.hash === "#doctor") {
                  history.replaceState(null, "", window.location.pathname);
                }
              } catch (err) { }
              if (onClose) onClose();
            }}
            style={{ padding: "12px 14px" }}
          >
            <span className="sheet-icon">🌐</span>
            <div className="sheet-info">
              <strong style={{ fontSize: "14px", color: "#0f172a" }}>Exit to Clinic Website</strong>
              <small style={{ display: "block", fontSize: "11px", color: "#64748b", fontWeight: "600" }}>Return to public Vindhy Physio homepage</small>
            </div>
            <span className="more-arrow">›</span>
          </button>

          {/* Subtle Professional Lock Portal Button */}
          <button
            type="button"
            className="more-sheet-logout-btn doctor-control-lock-btn"
            onClick={(e) => {
              e.stopPropagation();
              setShowDoctorMore(false);
              handleLogout();
            }}
          >
            <span className="logout-icon">🔒</span>
            <span>Lock Doctor Portal (30d Session)</span>
          </button>
        </div>
      </div>
    </div>
  )
}

{/* Doctor Appointment Timing Selection Modal */ }
{
  timingModalData && (
    <div className="add-visit-modal-overlay" style={{ zIndex: 10000 }}>
      <div
        className="add-visit-card"
        style={{
          maxWidth: "520px",
          width: "95%",
          background: "#ffffff",
          borderRadius: "18px",
          border: "2px solid #0284c7",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
          padding: "24px",
          boxSizing: "border-box",
          color: "#0f172a"
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px", borderBottom: "1.5px solid #f1f5f9", paddingBottom: "12px" }}>
          <div>
            <span style={{ fontSize: "11px", fontWeight: "800", background: "#dcfce7", color: "#15803d", padding: "3px 9px", borderRadius: "6px", textTransform: "uppercase" }}>
              ⏱️ Schedule &amp; Confirm Timing
            </span>
            <h3 style={{ margin: "4px 0 2px 0", fontSize: "19px", fontWeight: "800", color: "#0f172a" }}>
              {timingModalData.patientName}
            </h3>
            <p style={{ margin: 0, fontSize: "12.5px", color: "#64748b" }}>
              Date: <strong style={{ color: "#0284c7" }}>{timingModalData.date}</strong> • Reason: {timingModalData.reason}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTimingModalData(null)}
            style={{ background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "8px", padding: "6px 12px", cursor: "pointer", fontSize: "15px" }}
          >
            ✕
          </button>
        </div>

        <div style={{ marginBottom: "16px" }}>
          <label style={{ display: "block", fontSize: "13px", fontWeight: "700", color: "#334155", marginBottom: "8px" }}>
            Select Consultation / Therapy Time:
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px", marginBottom: "12px" }}>
            {[
              "09:30 AM", "10:30 AM", "11:30 AM",
              "12:30 PM", "04:00 PM", "04:30 PM",
              "05:00 PM", "05:30 PM", "06:00 PM",
              "06:30 PM", "07:00 PM", "07:30 PM"
            ].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTimingModalData(prev => ({ ...prev, time: t }))}
                style={{
                  padding: "8px 6px",
                  borderRadius: "8px",
                  border: timingModalData.time === t ? "2px solid #0284c7" : "1.5px solid #cbd5e1",
                  background: timingModalData.time === t ? "#e0f2fe" : "#ffffff",
                  color: timingModalData.time === t ? "#0369a1" : "#1e293b",
                  fontWeight: timingModalData.time === t ? "800" : "600",
                  fontSize: "12.5px",
                  cursor: "pointer",
                  transition: "all 0.15s ease"
                }}
              >
                {t}
              </button>
            ))}
          </div>

          <div style={{ marginTop: "10px" }}>
            <label style={{ display: "block", fontSize: "11.5px", fontWeight: "700", color: "#64748b", marginBottom: "4px" }}>
              Or Custom Time Slot:
            </label>
            <input
              type="text"
              value={timingModalData.time || ""}
              onChange={(e) => setTimingModalData(prev => ({ ...prev, time: e.target.value }))}
              placeholder="e.g. 10:45 AM or 05:15 PM"
              style={{
                width: "100%",
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1.5px solid #cbd5e1",
                fontSize: "13px",
                boxSizing: "border-box"
              }}
            />
          </div>
        </div>

        <div style={{ background: "#f8fafc", border: "1.5px solid #cbd5e1", borderRadius: "12px", padding: "11px 14px", marginBottom: "16px", fontSize: "12.5px", color: "#334155" }}>
          {timingModalData.approvedDone ? (
            <div style={{ color: "#15803d", fontWeight: "800" }}>
              ✅ Appointment Approved for <strong>{timingModalData.date}</strong> at <strong>{timingModalData.time}</strong>! Now tap below to inform the patient on WhatsApp.
            </div>
          ) : (
            <div>
              1️⃣ First click <strong>Confirm Approve</strong> below to save the approved slot. Then tap <strong>Inform on WhatsApp</strong> to notify the patient.
            </div>
          )}
        </div>

        {timingModalData.approvedDone ? (
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {timingModalData.phone && (
              <a
                href={getAppointmentWhatsAppUrl(timingModalData, "approved")}
                target="_blank"
                rel="noopener noreferrer"
                className="appt-modal-wa-btn"
                style={{
                  flex: 2,
                  minWidth: "200px",
                  background: "linear-gradient(135deg, #16a34a, #15803d)",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "11px",
                  padding: "12px 16px",
                  fontSize: "13.5px",
                  fontWeight: "800",
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  boxShadow: "0 4px 12px rgba(22, 163, 74, 0.3)"
                }}
              >
                💬 Inform on WhatsApp ({timingModalData.time})
              </a>
            )}
            <button
              type="button"
              onClick={() => setTimingModalData(null)}
              style={{
                flex: 1,
                background: "#EFF6FF",
                color: "#1D56E0",
                border: "1.5px solid #BFDBFE",
                borderRadius: "11px",
                padding: "12px 16px",
                fontSize: "13px",
                fontWeight: "800",
                cursor: "pointer"
              }}
            >
              Done
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", gap: "10px" }}>
            <button
              type="button"
              onClick={handleConfirmTimingApproval}
              className="appt-confirm-approve-btn"
              style={{
                flex: 2,
                background: "linear-gradient(135deg, #16a34a, #15803d)",
                color: "#ffffff",
                border: "none",
                borderRadius: "11px",
                padding: "11px 16px",
                fontSize: "13.5px",
                fontWeight: "800",
                cursor: "pointer",
                boxShadow: "0 4px 12px rgba(22, 163, 74, 0.3)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px"
              }}
            >
              <span>✅ Confirm Approve ({timingModalData.time})</span>
            </button>
            <button
              type="button"
              onClick={() => setTimingModalData(null)}
              style={{
                flex: 1,
                background: "#f1f5f9",
                color: "#475569",
                border: "1px solid #cbd5e1",
                borderRadius: "11px",
                padding: "11px 16px",
                fontSize: "13px",
                fontWeight: "700",
                cursor: "pointer"
              }}
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

{/* Doctor Appointment Rejection Reason Modal (Step 1: Save Reject + Reason -> Step 2: Inform on WhatsApp) */ }
{
  rejectModalData && (
    <div className="add-visit-modal-overlay" style={{ zIndex: 10000 }} onClick={() => setRejectModalData(null)}>
      <div
        className="add-visit-card appt-reject-modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: "520px",
          width: "95%",
          background: "#ffffff",
          borderRadius: "20px",
          border: "2px solid #ef4444",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
          padding: "22px",
          boxSizing: "border-box",
          color: "#0f172a"
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "14px", borderBottom: "1.5px solid #fee2e2", paddingBottom: "12px" }}>
          <div>
            <span style={{ fontSize: "11px", fontWeight: "800", background: "#fee2e2", color: "#b91c1c", padding: "3px 9px", borderRadius: "999px", textTransform: "uppercase" }}>
              ❌ Reject Appointment
            </span>
            <h3 style={{ margin: "6px 0 2px 0", fontSize: "18px", fontWeight: "900", color: "#0f172a" }}>
              {rejectModalData.patientName}
            </h3>
            <p style={{ margin: 0, fontSize: "12.5px", color: "#64748b" }}>
              Requested Date: <strong style={{ color: "#b91c1c" }}>{rejectModalData.date}</strong> {rejectModalData.time ? `• ${rejectModalData.time}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRejectModalData(null)}
            style={{ background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "8px", padding: "6px 12px", cursor: "pointer", fontSize: "15px", fontWeight: "800" }}
          >
            ✕
          </button>
        </div>

        {rejectModalData.rejectedDone ? (
          <div>
            <div style={{ background: "#fef2f2", border: "1.5px solid #fca5a5", borderRadius: "12px", padding: "12px 14px", marginBottom: "16px", fontSize: "13px", color: "#991b1b", fontWeight: "700" }}>
              ❌ Appointment marked <strong>Rejected</strong> in clinic records &amp; Google Sheet.<br />
              <span style={{ display: "inline-block", marginTop: "4px" }}>📝 Reason: {rejectModalData.reason}</span>
            </div>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              {rejectModalData.phone && (
                <a
                  href={getAppointmentWhatsAppUrl(rejectModalData, "rejected")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="appt-reject-wa-btn"
                  style={{
                    flex: 2,
                    minWidth: "200px",
                    background: "linear-gradient(135deg, #16a34a, #15803d)",
                    color: "#ffffff",
                    borderRadius: "11px",
                    padding: "12px 16px",
                    fontSize: "13.5px",
                    fontWeight: "800",
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    boxShadow: "0 4px 12px rgba(22, 163, 74, 0.3)"
                  }}
                >
                  💬 Inform on WhatsApp Why Rejected
                </a>
              )}
              <button
                type="button"
                onClick={() => setRejectModalData(null)}
                style={{
                  flex: 1,
                  background: "#f1f5f9",
                  color: "#334155",
                  border: "1px solid #cbd5e1",
                  borderRadius: "11px",
                  padding: "12px 16px",
                  fontSize: "13px",
                  fontWeight: "800",
                  cursor: "pointer"
                }}
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div>
            <label style={{ display: "block", fontSize: "13px", fontWeight: "800", color: "#1e293b", marginBottom: "8px" }}>
              Select or Write Why Rejected:
            </label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
              {[
                "Doctor Not Available on Selected Date",
                "Clinic Closed / Holiday",
                "Selected Time Slot Already Full — Choose Another Slot",
                "Doctor Busy in Emergency Procedure"
              ].map((rOpt) => (
                <button
                  key={rOpt}
                  type="button"
                  onClick={() => setRejectModalData(prev => ({ ...prev, reason: rOpt }))}
                  style={{
                    padding: "6px 10px",
                    borderRadius: "8px",
                    border: rejectModalData.reason === rOpt ? "2px solid #dc2626" : "1px solid #cbd5e1",
                    background: rejectModalData.reason === rOpt ? "#fef2f2" : "#f8fafc",
                    color: rejectModalData.reason === rOpt ? "#b91c1c" : "#334155",
                    fontSize: "11.5px",
                    fontWeight: "700",
                    cursor: "pointer"
                  }}
                >
                  {rOpt}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={rejectModalData.reason}
              onChange={(e) => setRejectModalData(prev => ({ ...prev, reason: e.target.value }))}
              placeholder="Write exact reason for rejecting..."
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "10px 12px",
                borderRadius: "10px",
                border: "1.5px solid #cbd5e1",
                fontSize: "13.5px",
                fontWeight: "600",
                marginBottom: "14px"
              }}
            />
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                onClick={handleConfirmRejectAppointment}
                className="appt-confirm-reject-btn"
                style={{
                  flex: 2,
                  background: "linear-gradient(135deg, #dc2626, #b91c1c)",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "11px",
                  padding: "11px 16px",
                  fontSize: "13.5px",
                  fontWeight: "800",
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(220, 38, 38, 0.28)"
                }}
              >
                ❌ Confirm Reject
              </button>
              <button
                type="button"
                onClick={() => setRejectModalData(null)}
                style={{
                  flex: 1,
                  background: "#f1f5f9",
                  color: "#475569",
                  border: "1px solid #cbd5e1",
                  borderRadius: "11px",
                  padding: "11px 16px",
                  fontSize: "13px",
                  fontWeight: "700",
                  cursor: "pointer"
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

{/* Doctor Live Notifications Modal (Leads + Existing Patient Appointment Requests) */}
{
  showDoctorNotifModal && (
    <div className="add-visit-modal-overlay" style={{ zIndex: 10005 }} onClick={() => setShowDoctorNotifModal(false)}>
      <div
        className="add-visit-card doctor-notif-modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: "480px",
          width: "95%",
          background: "#ffffff",
          borderRadius: "20px",
          border: "2px solid #2E6CF6",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
          padding: "18px 20px",
          boxSizing: "border-box",
          color: "#0f172a",
          maxHeight: "84vh",
          display: "flex",
          flexDirection: "column"
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "12px", borderBottom: "1.5px solid #e2e8f0", marginBottom: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "20px" }}>🔔</span>
            <div>
              <h3 style={{ margin: 0, fontSize: "17px", fontWeight: "900", color: "#0f172a" }}>
                Clinic Notifications ({doctorNotifications.length})
              </h3>
              <p style={{ margin: "2px 0 0 0", fontSize: "11.5px", color: "#64748b", fontWeight: "600" }}>
                Tap any alert to jump straight &amp; respond
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowDoctorNotifModal(false)}
            aria-label="Close notifications"
            style={{ background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "9px", padding: "6px 11px", cursor: "pointer", fontSize: "14px", fontWeight: "900", color: "#0f172a" }}
          >
            ✕
          </button>
        </div>

        <div style={{ overflowY: "auto", flex: 1, display: "flex", flexDirection: "column", gap: "10px" }}>
          {doctorNotifications.length === 0 ? (
            <div style={{ textAlign: "center", padding: "28px 16px", background: "#f8fafc", borderRadius: "14px", border: "1px dashed #cbd5e1" }}>
              <span style={{ fontSize: "28px" }}>✅</span>
              <p style={{ margin: "8px 0 2px 0", fontSize: "14px", fontWeight: "800", color: "#0f172a" }}>All caught up!</p>
              <p style={{ margin: 0, fontSize: "12.5px", color: "#64748b" }}>No pending online bookings or appointment requests right now.</p>
            </div>
          ) : (
            doctorNotifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  setShowDoctorNotifModal(false);
                  if (n.kind === "appointment" && n.patientId) {
                    openPatientProfile(n.patientId);
                  } else {
                    selectDoctorTab("enquiries");
                    fetchEnquiries(true);
                  }
                }}
                style={{
                  width: "100%",
                  textAlign: "left",
                  background: n.kind === "appointment" ? "#eff6ff" : "#fffbeb",
                  border: n.kind === "appointment" ? "1.5px solid #93c5fd" : "1.5px solid #fcd34d",
                  borderRadius: "14px",
                  padding: "12px 14px",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                  boxShadow: "0 2px 8px rgba(15, 23, 42, 0.05)"
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", width: "100%" }}>
                  <span style={{
                    fontSize: "10.5px",
                    fontWeight: "900",
                    padding: "2px 8px",
                    borderRadius: "999px",
                    background: n.kind === "appointment" ? "#1d4ed8" : "#d97706",
                    color: "#ffffff",
                    textTransform: "uppercase"
                  }}>
                    {n.badge}
                  </span>
                  <span style={{ fontSize: "11.5px", fontWeight: "800", color: n.kind === "appointment" ? "#1d4ed8" : "#b45309" }}>
                    Respond →
                  </span>
                </div>
                <strong style={{ fontSize: "14px", color: "#0f172a", marginTop: "2px" }}>{n.title}</strong>
                <span style={{ fontSize: "12px", color: "#334155", fontWeight: "600", lineHeight: 1.4 }}>{n.subtitle}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

{/* In-App Confirmation Dialog (Works reliably on iPhone/Android PWA without window.confirm blocking) */ }
{
  confirmActionModal && (
    <div
      className="inner-modal-overlay"
      style={{ zIndex: 9999999 }}
      onClick={() => !confirmActionLoading && setConfirmActionModal(null)}
    >
      <div
        className="inner-modal-card"
        style={{
          maxWidth: "440px",
          width: "calc(100% - 24px)",
          background: "#ffffff",
          color: "#0f172a",
          borderRadius: "18px",
          border: "1.5px solid #cbd5e1",
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
          padding: "20px",
          boxSizing: "border-box"
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <h3 style={{ margin: "0 0 8px 0", fontSize: "18px", fontWeight: "800", color: "#0f172a" }}>
          {confirmActionModal.title}
        </h3>
        <p style={{ margin: "0 0 18px 0", fontSize: "13.5px", lineHeight: 1.5, color: "#334155", whiteSpace: "pre-line" }}>
          {confirmActionModal.message}
        </p>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            disabled={confirmActionLoading}
            onClick={async () => {
              const fn = confirmActionModal.onConfirm;
              setConfirmActionLoading(true);
              try {
                await fn();
              } finally {
                setConfirmActionLoading(false);
                setConfirmActionModal(null);
              }
            }}
            style={{
              flex: "2 1 180px",
              minHeight: "44px",
              border: "none",
              borderRadius: "10px",
              background: confirmActionModal.confirmColor || "#0284c7",
              color: "#ffffff",
              fontSize: "13.5px",
              fontWeight: "800",
              cursor: confirmActionLoading ? "wait" : "pointer",
              padding: "10px 14px"
            }}
          >
            {confirmActionLoading ? "⏳ Processing..." : confirmActionModal.confirmLabel}
          </button>
          <button
            type="button"
            disabled={confirmActionLoading}
            onClick={() => setConfirmActionModal(null)}
            style={{
              flex: "1 1 100px",
              minHeight: "44px",
              border: "1.5px solid #cbd5e1",
              borderRadius: "10px",
              background: "#f1f5f9",
              color: "#334155",
              fontSize: "13px",
              fontWeight: "700",
              cursor: "pointer",
              padding: "10px 14px"
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
      </div >
  );
}
