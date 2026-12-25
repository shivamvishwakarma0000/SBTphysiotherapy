import React, { useState, useEffect, useMemo } from "react";
import { patientApi } from "./apiService";
import { downloadReceiptPDF, cleanDateOnly, cleanTimeOnly, cleanFeeAmount, parseDateToTimestampIST } from "./receiptUtils";
import { CLINIC_LOGO_B64 } from "./pdfAssets";
import { PatientAvatar } from "./PatientAvatar";
import ErrorBoundary from "./ErrorBoundary";
import PatientVisitCalendar from "./PatientVisitCalendar";
import ClinicLeafletMap, { CLINIC_SHARE_URL, CLINIC_EXACT_LOCATION } from "./ClinicLeafletMap";
import { matchPatientExercises } from "./exerciseLibraryData";
import ExerciseSessionModal from "./ExerciseSessionModal";
import RefreshCircleIcon from "./RefreshCircleIcon";

export default function PatientPortal({ onClose, themeProps }) {
  const handleToggleTheme = () => {
    if (themeProps && typeof themeProps.toggleTheme === "function") {
      themeProps.toggleTheme();
    } else {
      const current = document.documentElement.getAttribute("data-theme") || "dark";
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      document.documentElement.classList.remove("light", "dark");
      document.documentElement.classList.add(next);
      try { localStorage.setItem("vindhy_physio_theme", next); } catch (e) { }
    }
  };

  const isDark = themeProps?.isDark !== undefined
    ? themeProps.isDark
    : (document.documentElement.getAttribute("data-theme") !== "light");
  const isDarkMode = isDark;

  const [patientToken, setPatientToken] = useState(() => patientApi.getStoredToken() || "");
  const [patientProfile, setPatientProfile] = useState(() => patientApi.getStoredPatient() || null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    try {
      return sessionStorage.getItem("vindhy_patient_active_tab") || "dashboard";
    } catch (e) {
      return "dashboard";
    }
  }); // "dashboard", "appointments", "visits", "receipts", "treatment", "exercises", "security"

  // Preserve Patient Portal active tab across refreshes
  useEffect(() => {
    try {
      if (activeTab) {
        sessionStorage.setItem("vindhy_patient_active_tab", activeTab);
      }
    } catch (e) { }
  }, [activeTab]);
  const [visitViewMode, setVisitViewMode] = useState("timeline"); // default view is "timeline" as required
  const [recordsData, setRecordsData] = useState({
    visits: [],
    appointments: [],
    stats: {
      totalVisits: 0,
      firstVisitDate: "",
      lastVisitDate: "",
      daysInRecovery: 1,
      activeCondition: "Under Evaluation",
      nextFollowUp: null
    }
  });

  // Notifications state
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const [readNotifKeys, setReadNotifKeys] = useState(() => {
    try {
      const pid = patientApi.getStoredPatient()?.patientId || "guest";
      return JSON.parse(localStorage.getItem(`vpr_read_notifs_${pid}`) || "[]");
    } catch {
      return [];
    }
  });

  // Inline appointment booking state for Appointments tab
  const [schedInlineDate, setSchedInlineDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [schedInlineTime, setSchedInlineTime] = useState("05:00 PM");
  const [showCustomApptDate, setShowCustomApptDate] = useState(false);
  const [schedInlineReason, setSchedInlineReason] = useState("Follow-up Rehabilitation Session");
  const [schedInlineLoading, setSchedInlineLoading] = useState(false);
  const [schedInlineSuccess, setSchedInlineSuccess] = useState("");
  const [submittedApptWaPrompt, setSubmittedApptWaPrompt] = useState(null);

  const isDateUpcomingOrToday = (dateStr) => {
    if (!dateStr) return false;
    const clean = cleanDateOnly(dateStr);
    if (!clean) return false;
    let d, m, y;
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean)) {
      const parts = clean.split("/");
      d = parseInt(parts[0], 10);
      m = parseInt(parts[1], 10) - 1;
      y = parseInt(parts[2], 10);
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      const parts = clean.split("-");
      y = parseInt(parts[0], 10);
      m = parseInt(parts[1], 10) - 1;
      d = parseInt(parts[2], 10);
    } else {
      const parsed = new Date(clean);
      if (isNaN(parsed.getTime())) return false;
      y = parsed.getFullYear();
      m = parsed.getMonth();
      d = parsed.getDate();
    }
    const targetDate = new Date(y, m, d, 23, 59, 59);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    return targetDate >= today;
  };

  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const [patientRefreshDone, setPatientRefreshDone] = useState(false);

  // Auth View Switcher: "login" or "register"
  const [authMode, setAuthMode] = useState("login");

  // Login Form State
  const [loginForm, setLoginForm] = useState({ identifier: "", password: "" });
  const [loginError, setLoginError] = useState("");

  // Registration Form State
  const [registerForm, setRegisterForm] = useState({
    name: "",
    age: "",
    gender: "Male",
    phone: "",
    address: "Vindhyachal, Mirzapur",
    reasonForVisit: "Spine & Back Pain",
    password: ""
  });
  const [registerError, setRegisterError] = useState("");
  const [registerSuccess, setRegisterSuccess] = useState("");

  // Password Change State
  const [changePassForm, setChangePassForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [changePassMsg, setChangePassMsg] = useState({ text: "", isError: false });

  // Selected receipt for digital preview modal
  const [previewReceipt, setPreviewReceipt] = useState(null);

  // Mobile App Navigation States
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [zoomExerciseImg, setZoomExerciseImg] = useState(null);

  // Expanded Visit IDs accordion state
  const [expandedVisitIds, setExpandedVisitIds] = useState({});
  const toggleVisitExpand = (vId) => {
    setExpandedVisitIds((prev) => ({ ...prev, [vId]: !prev[vId] }));
  };

  // Lock background body scroll when any modal or sheet is open
  useEffect(() => {
    const isModalActive = Boolean(previewReceipt || showContactModal || showMoreSheet || showNotifDropdown || submittedApptWaPrompt);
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
  }, [previewReceipt, showContactModal, showMoreSheet, showNotifDropdown, submittedApptWaPrompt]);

  // Phone hardware/browser back button navigation handling
  useEffect(() => {
    // Initial history anchor for patient portal
    if (!window.history.state || window.history.state.portal !== "patient") {
      window.history.replaceState({ portal: "patient", tab: "dashboard" }, "");
    }

    const handlePopState = (event) => {
      if (submittedApptWaPrompt) {
        setSubmittedApptWaPrompt(null);
        return;
      }
      if (showNotifDropdown) {
        setShowNotifDropdown(false);
        return;
      }
      // 1. If receipt preview modal is open, close it
      if (previewReceipt) {
        setPreviewReceipt(null);
        return;
      }
      // 2. If contact modal is open, close it
      if (showContactModal) {
        setShowContactModal(false);
        return;
      }
      // 3. If more action sheet is open, close it
      if (showMoreSheet) {
        setShowMoreSheet(false);
        return;
      }
      // 4. If on another tab, return to dashboard
      if (activeTab !== "dashboard") {
        setActiveTab("dashboard");
        return;
      }
      // 5. If already on dashboard and onClose is passed, exit to site
      if (onClose) {
        onClose();
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [previewReceipt, showContactModal, showMoreSheet, showNotifDropdown, submittedApptWaPrompt, activeTab, onClose]);

  // Tab navigation with history push
  const selectTab = (tab) => {
    if (tab !== activeTab) {
      window.history.pushState({ portal: "patient", tab }, "");
      setActiveTab(tab);
    }
    setShowMoreSheet(false);
  };

  const toggleMoreSheet = () => {
    if (!showMoreSheet) {
      window.history.pushState({ portal: "patient", sheet: "more" }, "");
      setShowMoreSheet(true);
    } else {
      setShowMoreSheet(false);
    }
  };

  const openContact = () => {
    window.history.pushState({ portal: "patient", modal: "contact" }, "");
    setShowContactModal(true);
  };

  const openReceiptPreview = (receipt) => {
    window.history.pushState({ portal: "patient", modal: "receipt" }, "");
    setPreviewReceipt(receipt);
  };

  // Auto load profile and records if logged in
  useEffect(() => {
    if (patientToken) {
      loadPatientData();
    }
  }, [patientToken, activeTab]);

  useEffect(() => {
    if (!patientToken) return;
    const handleLiveSync = () => {
      loadPatientData();
    };

    window.addEventListener("focus", handleLiveSync);
    window.addEventListener("storage", handleLiveSync);
    window.addEventListener("online", handleLiveSync);
    window.addEventListener("patient-records-updated", handleLiveSync);
    document.addEventListener("visibilitychange", handleLiveSync);

    const syncTimer = setInterval(handleLiveSync, 4000);

    return () => {
      window.removeEventListener("focus", handleLiveSync);
      window.removeEventListener("storage", handleLiveSync);
      window.removeEventListener("online", handleLiveSync);
      window.removeEventListener("patient-records-updated", handleLiveSync);
      document.removeEventListener("visibilitychange", handleLiveSync);
      clearInterval(syncTimer);
    };
  }, [patientToken]);

  const loadPatientData = async (forceCloudSync = false) => {
    try {
      const [profileRes, recordsRes] = await Promise.all([
        patientApi.getProfile(),
        patientApi.getRecords(forceCloudSync)
      ]);

      if (profileRes.ok && profileRes.patient) {
        setPatientProfile(profileRes.patient);
      }
      if (recordsRes.ok) {
        if (recordsRes.patient) setPatientProfile(recordsRes.patient);
        setRecordsData({
          visits: recordsRes.visits || [],
          appointments: recordsRes.appointments || [],
          stats: recordsRes.stats || {
            totalVisits: recordsRes.visits?.length || 1,
            firstVisitDate: profileRes?.patient?.registrationDate || recordsRes.patient?.registrationDate,
            lastVisitDate: recordsRes.visits?.[0]?.date || profileRes?.patient?.registrationDate,
            daysInRecovery: 1,
            activeCondition: recordsRes.visits?.[0]?.diagnosis || profileRes?.patient?.firstVisitReason || "Under Evaluation",
            nextFollowUp: recordsRes.visits?.[0]?.followUpDate || null
          }
        });
      }
    } catch (err) {
      console.error("Error loading patient records:", err);
    } finally {
      setLoading(false);
    }
  };

  const handlePatientRefresh = async () => {
    if (isManualRefreshing) return;
    setIsManualRefreshing(true);
    setPatientRefreshDone(false);
    try {
      window.dispatchEvent(new CustomEvent("check-app-update"));
      await Promise.all([
        loadPatientData(true),
        new Promise((resolve) => setTimeout(resolve, 480))
      ]);
      setPatientRefreshDone(true);
      setTimeout(() => setPatientRefreshDone(false), 2000);
    } catch (e) {
      console.warn("Patient refresh error:", e);
      setPatientRefreshDone(true);
      setTimeout(() => setPatientRefreshDone(false), 2000);
    } finally {
      setIsManualRefreshing(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoading(true);
    try {
      const res = await patientApi.login(loginForm.identifier, loginForm.password);
      if (res.ok) {
        setPatientToken(res.token);
        setPatientProfile(res.patient);
        setLoginForm({ identifier: "", password: "" });
      } else {
        setLoginError(res.error || "Login failed. Please check your Patient ID or Registered Mobile number.");
      }
    } catch (err) {
      setLoginError("Login service currently unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegisterError("");
    setRegisterSuccess("");

    const cleanPhone = registerForm.phone.replace(/\D/g, "");
    if (!registerForm.name.trim() || registerForm.name.trim().length < 2) {
      setRegisterError("Please enter your full patient name.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setRegisterError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (!registerForm.age || Number(registerForm.age) < 1 || Number(registerForm.age) > 120) {
      setRegisterError("Please enter a valid patient age.");
      return;
    }

    setLoading(true);
    try {
      const res = await patientApi.register({
        ...registerForm,
        phone: cleanPhone
      });
      if (res.ok) {
        setPatientToken(res.token);
        setPatientProfile(res.patient);
        setRegisterSuccess("Registration successful! Entering your recovery portal...");
      } else {
        setRegisterError(res.error || "Registration failed. Please check your details.");
      }
    } catch (err) {
      setRegisterError("Registration service currently unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setChangePassMsg({ text: "", isError: false });
    if (changePassForm.newPassword !== changePassForm.confirmPassword) {
      setChangePassMsg({ text: "New passwords do not match.", isError: true });
      return;
    }
    setLoading(true);
    try {
      const res = await patientApi.changePassword(
        changePassForm.currentPassword,
        changePassForm.newPassword
      );
      if (res.ok) {
        setChangePassMsg({ text: "✅ Password changed successfully!", isError: false });
        setChangePassForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
        setTimeout(() => setChangePassMsg({ text: "", isError: false }), 4000);
      } else {
        setChangePassMsg({ text: res.error || "Could not change password.", isError: true });
      }
    } catch (err) {
      setChangePassMsg({ text: err.message, isError: true });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    patientApi.logout();
    setPatientToken("");
    setPatientProfile(null);
    setActiveTab("dashboard");
    try {
      localStorage.removeItem("active_portal");
      if (window.location.hash === "#patient") {
        history.replaceState(null, "", window.location.pathname);
      }
    } catch (e) { }
    setShowMoreSheet(false);
    if (onClose) onClose();
  };

  // Helper: Build standard receipt object for PDF export from visit
  const makeReceiptObj = (v) => {
    if (v.receipt && v.receipt.patient && v.receipt.visit) {
      return v.receipt;
    }
    const resolvedFee = (v.fee !== undefined && v.fee !== null && String(v.fee).trim() !== "")
      ? v.fee
      : (patientProfile?.lastFee || "200");
    return {
      receiptNumber: `REC-${v.visitId || "01"}`,
      receiptDate: v.date || new Date().toISOString().slice(0, 10),
      fee: resolvedFee,
      paymentMode: v.paymentMode || "Cash",
      patient: {
        patientId: patientProfile?.patientId || v.patientId,
        name: patientProfile?.name || v.patientName,
        phone: patientProfile?.phone || v.phone,
        age: patientProfile?.age || 35,
        gender: patientProfile?.gender || "Male",
        address: patientProfile?.address || "Vindhyachal, Mirzapur"
      },
      visit: {
        visitId: v.visitId,
        visitNumber: v.visitNumber || 1,
        date: v.date,
        time: v.time || "10:00 AM",
        reason: v.reason || "Consultation & Therapy",
        complaint: v.complaint || "Initial Assessment",
        diagnosis: v.diagnosis || "Under Evaluation",
        treatmentNotes: v.treatmentNotes || "Physiotherapy & Rehabilitation",
        followUpDate: v.followUpDate || "As advised",
        doctor: v.doctor || "Dr. Satyam Vishwakarma",
        fee: resolvedFee
      }
    };
  };

  // =========================================================================
  // VIEW A: PATIENT AUTH (SIGN IN & SELF REGISTRATION)
  // =========================================================================
  if (!patientToken || !patientProfile) {
    return (
      <div className="patient-portal-overlay patient-login-forced-dark" data-theme="dark">
        <div className="patient-login-modal patient-login-card-dark" data-theme="dark">
          <div className="patient-login-header">
            <div className="patient-portal-badge">PATIENT RECOVERY PORTAL</div>
            <img
              src={CLINIC_LOGO_B64 || "/vindhy-receipt-logo.png"}
              alt="Vindhy Physiotherapy & Rehab Center Logo"
              className="patient-portal-logo prominent-landing-logo"
            />
            <h2>Vindhy Physiotherapy & Rehab Center</h2>
            <p className="subtext">Dr. Satyam Vishwakarma • Atal Chauraha (Amravati), Vindhyachal</p>
          </div>

          <div className="patient-login-card">
            <h3 style={{ marginTop: "6px", fontSize: "18px", fontWeight: "800", color: "var(--heading)" }}>
              🔐 Sign In to Your Health Portal
            </h3>

            {loginError && <div className="patient-alert error">{loginError}</div>}

            <form onSubmit={handleLogin} className="patient-login-form">
              <label>
                Patient ID or Registered Mobile (10 Digits)
                <input
                  type="text"
                  required
                  placeholder="e.g. 8858496345 or VPR-0001"
                  value={loginForm.identifier}
                  onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                  autoComplete="username"
                />
              </label>

              <label>
                Password (Default: vindhy)
                <input
                  type="password"
                  required
                  placeholder="Enter password (default: vindhy)"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  autoComplete="current-password"
                />
              </label>

              <button type="submit" className="patient-primary-btn" disabled={loading} style={{ marginTop: "6px" }}>
                {loading ? "Signing in..." : "Sign In to Portal →"}
              </button>
            </form>

            <div className="patient-support-note">
              <span>💡 First time here or newly registered?</span>
              <p>
                Use your <strong>10-digit Registered Mobile Number</strong> or <strong>Patient ID</strong>.<br />
                Your universal clinic password is <strong>vindhy</strong>.
              </p>
              <div className="helpline-chips">
                <a href="tel:+919793093316" className="help-chip">📞 Call: +91 9793093316</a>
                <a href="https://wa.me/919793093316" target="_blank" rel="noreferrer" className="help-chip wa">💬 WhatsApp Helpline</a>
              </div>
            </div>
          </div>

          <div className="patient-login-footer">
            <button className="patient-secondary-btn" onClick={onClose}>
              ← Back to Clinic Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW B: PATIENT PORTAL DASHBOARD & SECTIONS
  // =========================================================================
  const patientDisplayName = patientProfile?.name || patientProfile?.patientName || "Patient";
  const patientFirstName = patientDisplayName.split(" ")[0];
  const totalVisitsCount = recordsData?.stats?.totalVisits || recordsData?.visits?.length || 0;

  const isPatientCompleted =
    patientProfile?.status === "Completed" ||
    (patientProfile?.status || "").toLowerCase().includes("complete") ||
    (patientProfile?.status || "").toLowerCase().includes("recovered");

  const isAwaitingConsultation =
    !isPatientCompleted &&
    (patientProfile?.status === "Waiting for Doctor" ||
      ((patientProfile?.totalVisits || 0) === 0 && (recordsData?.visits?.length || 0) === 0));

  const sortedVisits = useMemo(() => {
    const list = [...(recordsData?.visits || [])];
    return list.sort((a, b) => {
      const numA = parseInt(String(a.visitNumber || 0).replace(/\D/g, "") || 0, 10);
      const numB = parseInt(String(b.visitNumber || 0).replace(/\D/g, "") || 0, 10);
      if (numA !== numB) return numB - numA;
      return new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime();
    });
  }, [recordsData?.visits]);

  const latestVisit = sortedVisits[0] || null;
  const completedJourney = useMemo(() => {
    const firstRaw = patientProfile?.dailyCourseStartDate || sortedVisits[sortedVisits.length - 1]?.date || patientProfile?.registrationDate;
    const endRaw = patientProfile?.treatmentCompletedDate || patientProfile?.dailyCourseEndDate || sortedVisits[0]?.date || firstRaw;
    const startDate = cleanDateOnly(firstRaw) || "—";
    const endDate = cleanDateOnly(endRaw) || startDate;
    const startTs = parseDateToTimestampIST(firstRaw);
    const endTs = parseDateToTimestampIST(endRaw);
    const durationDays = (startTs && endTs && endTs >= startTs)
      ? Math.max(1, Math.round((endTs - startTs) / 86400000) + 1)
      : 1;
    const visitsCount = Math.max(sortedVisits.length, Number(patientProfile?.totalVisits) || 0, 1);
    const condition = patientProfile?.recoveredCondition || latestVisit?.diagnosis || patientProfile?.firstVisitReason || "Physiotherapy Rehabilitation";
    return { startDate, endDate, durationDays, visitsCount, condition };
  }, [patientProfile, sortedVisits, latestVisit]);

  // Pending appointments count (strictly 0 if patient is completed / discharged)
  const pendingAppointmentsCount = useMemo(() => {
    if (isPatientCompleted) return 0;
    return (recordsData?.appointments || []).filter(
      (a) => (a.status === "Pending" || a.status === "Requested" || !a.status) && a.status !== "Completed" && a.status !== "Hidden" && a.status !== "Hidden / Spam"
    ).length;
  }, [recordsData?.appointments, isPatientCompleted]);

  // Real-time clinical notifications list for the patient
  const notificationsList = useMemo(() => {
    const list = [];
    if (!patientProfile?.patientId) return list;

    // 1. Rejected appointments (top priority so patient knows reason & can rebook)
    (recordsData?.appointments || []).forEach((appt) => {
      const stLower = String(appt.status || "").trim().toLowerCase();
      const isRejected = stLower === "rejected" || stLower === "doctor not available" || stLower === "cancelled";
      if (isRejected) {
        const dtStr = cleanDateOnly(appt.appointmentDate || appt.date);
        const tmStr = cleanTimeOnly(appt.time);
        const reasonTxt = String(appt.rejectionReason || "").trim();
        list.push({
          id: `appt-rejected-${appt.id || appt.appointmentId || dtStr}-${reasonTxt}`,
          type: "rejected",
          icon: "❌",
          title: "Appointment Rejected by Doctor",
          message: `Your request for ${dtStr}${tmStr ? ` (${tmStr})` : ""} was rejected.${reasonTxt ? ` Reason: ${reasonTxt}` : " Please tap to select another slot."}`,
          date: dtStr,
          time: tmStr,
          actionTab: "appointments"
        });
      }
    });

    // 2. Approved / Confirmed appointments
    (recordsData?.appointments || []).forEach((appt) => {
      const stLower = String(appt.status || "").trim().toLowerCase();
      const isApproved = stLower === "approved" || stLower === "confirmed" || stLower === "booked";
      if (isApproved) {
        const dtStr = cleanDateOnly(appt.appointmentDate || appt.date);
        const tmStr = cleanTimeOnly(appt.time);
        list.push({
          id: `appt-approved-${appt.id || appt.appointmentId || dtStr}-${tmStr || ""}`,
          type: "approved",
          icon: "✅",
          title: "Appointment Approved & Confirmed!",
          message: `Dr. Satyam Vishwakarma has confirmed your session on ${dtStr}${tmStr ? ` at ${tmStr}` : ""}.`,
          date: dtStr,
          time: tmStr,
          actionTab: "appointments"
        });
      }
    });

    // 3. Upcoming doctor follow-up target
    const fp = patientProfile?.followUpDate;
    if (fp && isDateUpcomingOrToday(fp)) {
      list.push({
        id: `followup-${fp}-${patientProfile.followUpTime || ""}`,
        type: "followup",
        icon: "🔔",
        title: "Upcoming Doctor Follow-Up",
        message: `Dr. Satyam Vishwakarma scheduled your clinical follow-up for ${cleanDateOnly(fp)}${patientProfile.followUpTime ? ` at ${patientProfile.followUpTime}` : ""}.`,
        date: cleanDateOnly(fp),
        time: patientProfile.followUpTime || "",
        actionTab: "appointments"
      });
    }

    // 4. New receipts generated
    if (recordsData?.visits && recordsData.visits.length > 0) {
      const latestV = recordsData.visits[0];
      list.push({
        id: `receipt-${latestV.visitId || latestV.date}`,
        type: "receipt",
        icon: "🧾",
        title: "New Clinic Slip & Receipt",
        message: `Visit #${latestV.visitNumber || recordsData.visits.length} official clinic receipt (${cleanDateOnly(latestV.date)}) is ready to view and download.`,
        date: cleanDateOnly(latestV.date),
        time: latestV.time || "",
        actionTab: "receipts"
      });
    }

    return list;
  }, [patientProfile, recordsData]);

  const unreadNotifCount = notificationsList.filter(n => !readNotifKeys.includes(n.id)).length;

  const markAllNotificationsAsRead = () => {
    const allKeys = notificationsList.map(n => n.id);
    setReadNotifKeys(allKeys);
    try {
      const pid = patientProfile?.patientId || "guest";
      localStorage.setItem(`vpr_read_notifs_${pid}`, JSON.stringify(allKeys));
    } catch (_) { }
  };

  return (
    <div className="patient-portal-root">

      {/* Top Clinic Header */}
      <header className="patient-header">
        <div className="header-left">
          {CLINIC_LOGO_B64 && (
            <img
              src={CLINIC_LOGO_B64}
              alt="Vindhy Physiotherapy & Rehab Center Logo"
              className="portal-nav-logo"
            />
          )}
          <div className="portal-clinic-meta">
            <h1>Vindhy Physiotherapy & Rehab Center</h1>
            <span className="portal-badge-pill">
              {isAwaitingConsultation ? "PATIENT INTAKE • WAITING QUEUE" : "PATIENT RECOVERY PORTAL"}
            </span>
          </div>
        </div>

        <div className="header-right">
          <div className="patient-user-chip">
            <span className="avatar-circle">👤</span>
            <div className="user-text">
              <span className="user-name">{patientFirstName}</span>
              <span className="user-id">{patientProfile?.patientId || "VPR"}</span>
            </div>
          </div>

          {/* Notification Center Bell */}
          <div style={{ position: "relative" }}>
            <button
              type="button"
              className="portal-notif-btn"
              onClick={() => {
                const nextState = !showNotifDropdown;
                setShowNotifDropdown(nextState);
                if (nextState) {
                  markAllNotificationsAsRead();
                }
              }}
              title="Clinical Updates & Notifications"
              style={{
                position: "relative",
                background: showNotifDropdown ? "rgba(2, 132, 199, 0.25)" : "rgba(255, 255, 255, 0.08)",
                border: "1.5px solid rgba(255, 255, 255, 0.2)",
                borderRadius: "10px",
                width: "36px",
                height: "36px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                transition: "all 0.2s ease",
                color: "#ffffff"
              }}
            >
              <span style={{ fontSize: "17px" }}>🔔</span>
              {unreadNotifCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: "-5px",
                    right: "-5px",
                    background: "#ef4444",
                    color: "#ffffff",
                    borderRadius: "999px",
                    fontSize: "11px",
                    fontWeight: "900",
                    minWidth: "18px",
                    height: "18px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "0 4px",
                    border: "2px solid #0f172a",
                    boxShadow: "0 2px 8px rgba(239, 68, 68, 0.5)"
                  }}
                >
                  {unreadNotifCount}
                </span>
              )}
            </button>

                    {showNotifDropdown && null}
          </div>

          <button
            className={`portal-refresh-btn vindhy-refresh-btn ${isManualRefreshing ? "is-syncing" : ""} ${patientRefreshDone ? "is-refresh-done" : ""}`}
            onClick={handlePatientRefresh}
            disabled={isManualRefreshing}
            title="Refresh clinical records & visits"
            style={{
              background: patientRefreshDone
                ? "linear-gradient(135deg, #10b981 0%, #059669 100%)"
                : isManualRefreshing
                  ? "rgba(46, 108, 246, 0.22)"
                  : "rgba(46, 108, 246, 0.12)",
              border: patientRefreshDone ? "1.5px solid #10b981" : "1.5px solid rgba(46, 108, 246, 0.42)",
              color: patientRefreshDone ? "#ffffff" : "#1D56E0",
              borderRadius: "10px",
              padding: "6px 12px",
              cursor: isManualRefreshing ? "wait" : "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "12px",
              fontWeight: "800",
              transition: "all 0.2s ease",
              boxShadow: patientRefreshDone ? "0 4px 14px rgba(16, 185, 129, 0.35)" : "none"
            }}
          >
            <RefreshCircleIcon syncing={isManualRefreshing} done={patientRefreshDone} size={15} />
            <span>{isManualRefreshing ? "Syncing..." : (patientRefreshDone ? "Synced!" : "Refresh")}</span>
          </button>
          <button className="portal-exit-btn" onClick={handleLogout} title="Sign Out">
            <span className="btn-icon">🚪</span>
            <span className="btn-label">Sign Out</span>
          </button>
          <button className="portal-close-btn" onClick={onClose} title="Close to Website">
            ✕
          </button>
        </div>
      </header>

      {/* Top Completion & Recovery Announcement Bar removed for clean edge-to-edge hero UI */}

      {/* Navigation Bar (Desktop Top Tabs & Mobile Sticky Bottom Bar) */}
      {!isAwaitingConsultation ? (
        <nav className="patient-navbar">
          <button
            className={`nav-tab ${activeTab === "dashboard" ? "active" : ""}`}
            onClick={() => setActiveTab("dashboard")}
          >
            <span className="tab-icon">🏠</span>
            <span className="tab-label">Dashboard</span>
          </button>

          <button
            className={`nav-tab ${activeTab === "appointments" ? "active" : ""}`}
            onClick={() => setActiveTab("appointments")}
          >
            <span className="tab-icon">📅</span>
            <span className="tab-label">Appointments</span>
            {pendingAppointmentsCount > 0 && (
              <span className="tab-bubble">{pendingAppointmentsCount}</span>
            )}
          </button>

          <button
            className={`nav-tab ${activeTab === "visits" ? "active" : ""}`}
            onClick={() => setActiveTab("visits")}
          >
            <span className="tab-icon">🗓️</span>
            <span className="tab-label">Calendar &amp; Visits</span>
            <span className="tab-bubble">{recordsData?.visits?.length || 0}</span>
          </button>

          <button
            className={`nav-tab ${activeTab === "receipts" ? "active" : ""}`}
            onClick={() => setActiveTab("receipts")}
          >
            <span className="tab-icon">🧾</span>
            <span className="tab-label">Receipts</span>
          </button>

          <button
            className={`nav-tab ${activeTab === "treatment" ? "active" : ""}`}
            onClick={() => setActiveTab("treatment")}
          >
            <span className="tab-icon">📋</span>
            <span className="tab-label">Treatment</span>
          </button>

          <button
            className={`nav-tab ${activeTab === "exercises" ? "active" : ""}`}
            onClick={() => setActiveTab("exercises")}
          >
            <span className="tab-icon">🏃</span>
            <span className="tab-label">Exercises</span>
          </button>

          <button
            className={`nav-tab ${activeTab === "security" ? "active" : ""}`}
            onClick={() => setActiveTab("security")}
          >
            <span className="tab-icon">🔐</span>
            <span className="tab-label">Profile & Password</span>
          </button>
        </nav>
      ) : (
        <div style={{
          background: "#0b1329",
          borderBottom: "1px solid #1e293b",
          padding: "10px 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          color: "#fbbf24",
          fontSize: "13px",
          fontWeight: "700"
        }}>
          <span>⏳ Status: Waiting Queue (Token: {patientProfile?.patientId})</span>
          <span style={{ color: "#94a3b8", fontSize: "12px", fontWeight: "normal" }}>Clinical profile unlocks after doctor consultation</span>
        </div>
      )}

      {/* Main Content Area */}
      <main className="patient-main-container">
        {isAwaitingConsultation ? (
          <div className="tab-pane waiting-status-pane" style={{ maxWidth: "680px", margin: "30px auto", padding: "0 16px" }}>
            <div style={{
              background: "linear-gradient(135deg, #1e293b, #0f172a)",
              borderRadius: "18px",
              padding: "26px",
              border: "1.5px solid #334155",
              boxShadow: "0 12px 30px -6px rgba(0, 0, 0, 0.45)",
              color: "#ffffff"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "18px" }}>
                <span style={{ fontSize: "32px" }}>⏳</span>
                <div>
                  <span style={{
                    background: "rgba(245, 158, 11, 0.2)",
                    color: "#fbbf24",
                    padding: "4px 12px",
                    borderRadius: "20px",
                    fontSize: "12px",
                    fontWeight: "800",
                    border: "1px solid rgba(245, 158, 11, 0.4)",
                    letterSpacing: "0.5px",
                    display: "inline-block",
                    marginBottom: "4px"
                  }}>
                    IN CLINIC WAITING QUEUE
                  </span>
                  <h2 style={{ fontSize: "20px", fontWeight: "800", margin: 0, color: "#f8fafc" }}>
                    Doctor Consultation Pending
                  </h2>
                </div>
              </div>

              <p style={{ fontSize: "14.5px", lineHeight: "1.6", color: "#cbd5e1", margin: "0 0 18px 0" }}>
                Hello <strong style={{ color: "#ffffff" }}>{patientDisplayName}</strong>, your intake registration has been completed. You are currently in the clinic waiting queue for examination with <strong style={{ color: "#38bdf8" }}>Dr. Satyam Vishwakarma (D.P.T., B.P.T.)</strong>.
              </p>

              <div style={{
                background: "rgba(15, 23, 42, 0.7)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: "14px",
                padding: "16px",
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "14px",
                fontSize: "13px",
                marginBottom: "18px"
              }}>
                <div>
                  <span style={{ color: "#94a3b8", display: "block", fontSize: "11px", fontWeight: "700" }}>PATIENT ID</span>
                  <strong style={{ color: "#38bdf8", fontSize: "14.5px" }}>{patientProfile?.patientId || "VPR-0001"}</strong>
                </div>
                <div>
                  <span style={{ color: "#94a3b8", display: "block", fontSize: "11px", fontWeight: "700" }}>REGISTERED MOBILE</span>
                  <strong style={{ color: "#ffffff", fontSize: "14.5px" }}>+91 {patientProfile?.phone}</strong>
                </div>
                <div>
                  <span style={{ color: "#94a3b8", display: "block", fontSize: "11px", fontWeight: "700" }}>AGE &amp; GENDER</span>
                  <strong style={{ color: "#e2e8f0" }}>{patientProfile?.age} Yrs • {patientProfile?.gender}</strong>
                </div>
                <div>
                  <span style={{ color: "#94a3b8", display: "block", fontSize: "11px", fontWeight: "700" }}>INTAKE TIME / DATE</span>
                  <strong style={{ color: "#e2e8f0" }}>{patientProfile?.intakeTime || "Today"} ({cleanDateOnly(patientProfile?.registrationDate || new Date())})</strong>
                </div>
                <div style={{ gridColumn: "span 2", paddingTop: "6px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                  <span style={{ color: "#94a3b8", display: "block", fontSize: "11px", fontWeight: "700" }}>CHIEF CONCERN / REASON FOR VISIT</span>
                  <strong style={{ color: "#38bdf8", fontSize: "14px" }}>🩺 {patientProfile?.firstVisitReason || "Physiotherapy Rehabilitation"}</strong>
                </div>
              </div>

              <div style={{
                background: "rgba(2, 132, 199, 0.12)",
                border: "1px solid rgba(2, 132, 199, 0.35)",
                borderRadius: "12px",
                padding: "16px",
                fontSize: "13.5px",
                color: "#bae6fd",
                lineHeight: "1.55",
                marginBottom: "20px"
              }}>
                🔒 <strong>Clinical Profile Locked:</strong><br />
                Your medical diagnosis, digital prescription, customized home rehabilitation exercises, and official fee receipts will automatically become available in this portal right after Dr. Satyam Vishwakarma concludes your first clinical consultation.
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <button
                  onClick={() => loadPatientData(true)}
                  style={{
                    width: "100%",
                    padding: "14px",
                    borderRadius: "12px",
                    background: "linear-gradient(135deg, #0284c7, #0369a1)",
                    color: "#ffffff",
                    fontSize: "14px",
                    fontWeight: "800",
                    border: "none",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    boxShadow: "0 4px 14px rgba(2, 132, 199, 0.35)"
                  }}
                >
                  🔄 Check Live Consultation Status
                </button>

                <a
                  href="tel:+919140301849"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "12px",
                    borderRadius: "12px",
                    background: "rgba(255, 255, 255, 0.06)",
                    color: "#e2e8f0",
                    fontSize: "13px",
                    fontWeight: "700",
                    border: "1px solid rgba(255, 255, 255, 0.15)",
                    textDecoration: "none",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px"
                  }}
                >
                  📞 Contact Clinic Reception: +91 91403 01849
                </a>

                <button
                  onClick={handleLogout}
                  style={{
                    width: "100%",
                    padding: "10px",
                    borderRadius: "12px",
                    background: "transparent",
                    color: "#94a3b8",
                    fontSize: "13px",
                    fontWeight: "600",
                    border: "none",
                    cursor: "pointer",
                    marginTop: "4px"
                  }}
                >
                  🚪 Sign Out of Portal
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* ================================================================= */}
            {/* TAB 1: DASHBOARD */}
            {/* ================================================================= */}
            {activeTab === "dashboard" && (
              <div className="tab-pane dashboard-pane mobile-app-home-view">
                {/* 1. Dynamic Greeting & Patient Identity with Sleek Top Dock */}
                <div className="mobile-app-greeting-card">
                  <div style={{
                    width: "100%",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                    marginBottom: "6px",
                    padding: "5px 8px",
                    background: "rgba(30, 58, 95, 0.42)",
                    border: "1px solid rgba(147, 197, 253, 0.35)",
                    borderRadius: "14px"
                  }}>
                    {(() => {
                      const hasRejectedAlert = notificationsList.some(n => n.type === "rejected");
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            const nextState = !showNotifDropdown;
                            setShowNotifDropdown(nextState);
                            if (nextState) markAllNotificationsAsRead();
                          }}
                          title="Clinical Updates & Appointment Notifications"
                          aria-label="Notifications"
                          style={{
                            position: "relative",
                            background: hasRejectedAlert
                              ? "rgba(239, 68, 68, 0.28)"
                              : unreadNotifCount > 0
                                ? "rgba(245, 158, 11, 0.25)"
                                : "rgba(255, 255, 255, 0.14)",
                            border: hasRejectedAlert
                              ? "1.5px solid #fca5a5"
                              : unreadNotifCount > 0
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
                          <span>
                            {unreadNotifCount > 0
                              ? `${unreadNotifCount} New`
                              : hasRejectedAlert
                                ? "Update"
                                : "Alerts"}
                          </span>
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      className={`vindhy-refresh-btn ${isManualRefreshing ? "is-syncing" : ""} ${patientRefreshDone ? "is-refresh-done" : ""}`}
                      onClick={handlePatientRefresh}
                      disabled={isManualRefreshing}
                      style={{
                        background: patientRefreshDone
                          ? "linear-gradient(135deg, #10b981, #059669)"
                          : "linear-gradient(135deg, #1E3A8A, #2563EB)",
                        color: "#ffffff",
                        border: patientRefreshDone ? "1.5px solid #6EE7B7" : "1px solid rgba(255,255,255,0.35)",
                        borderRadius: "10px",
                        padding: "5px 12px",
                        minHeight: "30px",
                        fontSize: "11.5px",
                        fontWeight: "800",
                        cursor: isManualRefreshing ? "wait" : "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        boxShadow: patientRefreshDone ? "0 4px 14px rgba(16, 185, 129, 0.42)" : "0 2px 8px rgba(2, 132, 199, 0.35)"
                      }}
                      title="Refresh visits, receipts & check updates"
                    >
                      <RefreshCircleIcon syncing={isManualRefreshing} done={patientRefreshDone} size={14} />
                      <span>{isManualRefreshing ? "Syncing..." : (patientRefreshDone ? "Synced!" : "Refresh")}</span>
                    </button>
                  </div>
                  <div className="mobile-hero-brand">
                    {CLINIC_LOGO_B64 && (
                      <img
                        src={CLINIC_LOGO_B64}
                        alt="Vindhy Physiotherapy & Rehab Center"
                        className="mobile-hero-logo"
                      />
                    )}
                  </div>

                  <div className="greeting-text-col">
                    <span className="greeting-salutation">👋 Hello, {patientFirstName}</span>
                    <h2 className="greeting-headline" style={{ color: "#ffffff", margin: "4px 0", fontSize: "22px", fontWeight: "800", textShadow: "0 2px 4px rgba(0,0,0,0.4)" }}>Take Charge of Your Recovery!</h2>

                    <div className="patient-hero-id-badge" style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        <span className="id-sub-label">PATIENT ID</span>
                        <span className="id-main-code">{patientProfile?.patientId || "VPR-0001"}</span>
                      </div>
                      {isPatientCompleted && (
                        <span style={{
                          background: "linear-gradient(135deg, #10b981, #059669)",
                          color: "#ffffff",
                          padding: "5px 12px",
                          borderRadius: "999px",
                          fontSize: "11px",
                          fontWeight: "900",
                          letterSpacing: "0.4px",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          border: "1px solid rgba(255,255,255,0.4)",
                          boxShadow: "0 2px 8px rgba(16, 185, 129, 0.35)"
                        }}>
                          ✓ COMPLETED &amp; RECOVERED
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. Desktop Only: Status / Next Appointment Highlight */}
                <div className="app-status-highlight-card desktop-only-widget">
                  {isPatientCompleted ? (
                    <div className="status-highlight-body" style={{ borderLeft: "4px solid #10b981" }}>
                      <div className="status-badge-row">
                        <span className="status-indicator-dot green"></span>
                        <span className="status-tag-text" style={{ color: "#059669" }}>TREATMENT COURSE COMPLETED</span>
                        <span className="status-date-sub">Recovered &amp; Discharged</span>
                      </div>
                      <div className="status-highlight-content">
                        <h4>{patientProfile?.recoveredCondition || patientProfile?.firstVisitReason || "Full Physiotherapy Course Completed"}</h4>
                        <p>Total {recordsData?.visits?.length || 0} sessions attended • All official receipts permanently available</p>
                      </div>
                      <button className="status-action-btn" onClick={() => selectTab("receipts")}>
                        View All Receipts ({recordsData?.visits?.length || 0}) →
                      </button>
                    </div>
                  ) : (recordsData?.appointments?.length || 0) > 0 ? (
                    <div className="status-highlight-body">
                      <div className="status-badge-row">
                        <span className="status-indicator-dot green"></span>
                        <span className="status-tag-text">NEXT APPOINTMENT</span>
                      </div>
                      <div className="status-highlight-content">
                        <h4>{cleanDateOnly(recordsData?.appointments?.[0]?.date)} • {cleanTimeOnly(recordsData?.appointments?.[0]?.time)}</h4>
                        <p>{recordsData?.appointments?.[0]?.reason || "Physiotherapy & Rehabilitation Session"}</p>
                      </div>
                      <button className="status-action-btn" onClick={() => selectTab("appointments")}>
                        View Appointment →
                      </button>
                    </div>
                  ) : latestVisit ? (
                    <div className="status-highlight-body">
                      <div className="status-badge-row">
                        <span className="status-indicator-dot blue"></span>
                        <span className="status-tag-text">RECENT VISIT</span>
                        <span className="status-date-sub">{cleanDateOnly(latestVisit.date)}</span>
                      </div>
                      <div className="status-highlight-content">
                        <h4>{latestVisit.diagnosis || "Active Clinical Rehabilitation"}</h4>
                        <p>✓ {latestVisit.status || "Completed"}</p>
                      </div>
                      <button className="status-action-btn" onClick={() => selectTab("visits")}>
                        View Visit Details →
                      </button>
                    </div>
                  ) : (
                    <div className="status-highlight-body">
                      <div className="status-badge-row">
                        <span className="status-indicator-dot green"></span>
                        <span className="status-tag-text">CARE STATUS</span>
                      </div>
                      <div className="status-highlight-content">
                        <h4>Active Clinic Rehabilitation</h4>
                        <p>Consultant: Dr. Satyam Vishwakarma (D.P.T., B.P.T.)</p>
                      </div>
                      <button className="status-action-btn" onClick={openContact}>
                        Contact Clinic →
                      </button>
                    </div>
                  )}
                </div>

                {/* 3. EXACTLY SIX PROMINENT FEATURE BOXES (2x3 Touch Grid) */}
                <div className="mobile-app-grid-6">
                  <button className="mobile-app-card" onClick={() => selectTab("appointments")}>
                    <div className="card-icon-bubble blue">
                      <span>📅</span>
                    </div>
                    <strong className="card-title">My Appointments</strong>
                    <span className="card-caption">
                      {(recordsData?.appointments?.length || 0) > 0
                        ? `${recordsData.appointments.length} Scheduled`
                        : "View & manage"}
                    </span>
                  </button>

                  <button className="mobile-app-card" onClick={() => selectTab("visits")}>
                    <div className="card-icon-bubble green">
                      <span>📋</span>
                    </div>
                    <strong className="card-title">My Visits</strong>
                    <span className="card-caption">
                      {(recordsData?.visits?.length || 0) > 0
                        ? `${recordsData.visits.length} Completed`
                        : "Visit history"}
                    </span>
                  </button>

                  <button className="mobile-app-card" onClick={() => selectTab("receipts")}>
                    <div className="card-icon-bubble emerald">
                      <span>🧾</span>
                    </div>
                    <strong className="card-title">My Receipts</strong>
                    <span className="card-caption">
                      {(recordsData?.visits?.length || 0) > 0
                        ? `${recordsData.visits.length} Official Slips`
                        : "Official slips"}
                    </span>
                  </button>

                  <button className="mobile-app-card" onClick={() => selectTab("exercises")}>
                    <div className="card-icon-bubble cyan">
                      <span>🏃</span>
                    </div>
                    <strong className="card-title">My Exercises</strong>
                    <span className="card-caption">Recovery exercises</span>
                  </button>

                  <button className="mobile-app-card" onClick={() => selectTab("security")}>
                    <div className="card-icon-bubble purple">
                      <span>👤</span>
                    </div>
                    <strong className="card-title">My Profile</strong>
                    <span className="card-caption">Personal details</span>
                  </button>

                  <button className="mobile-app-card" onClick={openContact}>
                    <div className="card-icon-bubble green-phone">
                      <span>📞</span>
                    </div>
                    <strong className="card-title">Contact Clinic</strong>
                    <span className="card-caption">Call & WhatsApp</span>
                  </button>
                </div>

                {/* 4. SLEEK HIGH-CONTRAST RECOVERY CERTIFICATE SUMMARY CARD (BELOW 6-BOX GRID) */}
                {isPatientCompleted && (
                  <div
                    className="patient-treatment-completed-banner"
                    style={{
                      background: "linear-gradient(135deg, #ffffff 0%, #ecfdf5 100%)",
                      borderRadius: "18px",
                      padding: "16px 18px",
                      margin: "12px 14px 16px 14px",
                      boxShadow: "0 8px 24px rgba(5, 150, 105, 0.12)",
                      border: "1.5px solid #6ee7b7",
                      textAlign: "left",
                      boxSizing: "border-box"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "8px", flexWrap: "wrap" }}>
                      <span style={{
                        background: "#059669",
                        color: "#ffffff",
                        padding: "4px 10px",
                        borderRadius: "999px",
                        fontSize: "10.5px",
                        fontWeight: "900",
                        letterSpacing: "0.04em",
                        textTransform: "uppercase"
                      }}>
                        🏆 Discharged &amp; Recovered
                      </span>
                      <span style={{ fontSize: "11.5px", fontWeight: "700", color: "#047857" }}>
                        {recordsData?.visits?.length || 0} Sessions • Permanent Records
                      </span>
                    </div>

                    <h3 style={{ fontSize: "16px", fontWeight: "900", margin: "0 0 4px 0", color: "#064e3b", letterSpacing: "-0.2px" }}>
                      Treatment Completed Successfully
                    </h3>

                    <p style={{ fontSize: "12.5px", lineHeight: "1.5", margin: "0 0 10px 0", color: "#1e293b", fontWeight: "600" }}>
                      Congratulations <strong>{patientDisplayName}</strong>! Recovered from <strong>{completedJourney.condition}</strong> — all visits, receipts, exercises, and follow-up bookings remain permanently available.
                    </p>

                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, 1fr)",
                      gap: "6px",
                      marginBottom: "10px"
                    }}>
                      <div style={{ background: "#ffffff", border: "1px solid #a7f3d0", borderRadius: "10px", padding: "7px 8px", textAlign: "center" }}>
                        <span style={{ display: "block", fontSize: "9.5px", fontWeight: "800", color: "#047857", textTransform: "uppercase" }}>Started</span>
                        <strong style={{ fontSize: "11.5px", color: "#0f172a" }}>{completedJourney.startDate}</strong>
                      </div>
                      <div style={{ background: "#ffffff", border: "1px solid #a7f3d0", borderRadius: "10px", padding: "7px 8px", textAlign: "center" }}>
                        <span style={{ display: "block", fontSize: "9.5px", fontWeight: "800", color: "#047857", textTransform: "uppercase" }}>Completed</span>
                        <strong style={{ fontSize: "11.5px", color: "#0f172a" }}>{completedJourney.endDate}</strong>
                      </div>
                      <div style={{ background: "#ffffff", border: "1px solid #a7f3d0", borderRadius: "10px", padding: "7px 8px", textAlign: "center" }}>
                        <span style={{ display: "block", fontSize: "9.5px", fontWeight: "800", color: "#047857", textTransform: "uppercase" }}>Total Visits</span>
                        <strong style={{ fontSize: "11.5px", color: "#0f172a" }}>{completedJourney.visitsCount} ({completedJourney.durationDays}d)</strong>
                      </div>
                    </div>

                    <div style={{
                      background: "#ffffff",
                      border: "1px solid #a7f3d0",
                      borderRadius: "10px",
                      padding: "7px 12px",
                      fontSize: "11.5px",
                      fontWeight: "700",
                      color: "#065f46",
                      marginBottom: "12px",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px"
                    }}>
                      <span>🩺</span>
                      <span>Certified by Dr. Satyam Vishwakarma (D.P.T., B.P.T.)</span>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                      <button
                        type="button"
                        onClick={() => selectTab("receipts")}
                        style={{
                          background: "#059669",
                          color: "#ffffff",
                          border: "none",
                          padding: "10px 12px",
                          borderRadius: "10px",
                          fontWeight: "800",
                          fontSize: "12.5px",
                          cursor: "pointer",
                          boxShadow: "0 3px 10px rgba(5, 150, 105, 0.25)",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "5px"
                        }}
                      >
                        🧾 All Receipts ({recordsData?.visits?.length || 0})
                      </button>
                      <button
                        type="button"
                        onClick={() => selectTab("visits")}
                        style={{
                          background: "#ffffff",
                          color: "#065f46",
                          border: "1.5px solid #34d399",
                          padding: "10px 12px",
                          borderRadius: "10px",
                          fontWeight: "800",
                          fontSize: "12.5px",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "5px"
                        }}
                      >
                        📅 Recovery Calendar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================= */}
            {/* TAB 2: APPOINTMENTS */}
            {/* ================================================================= */}
            {activeTab === "appointments" && (
              <div className="tab-pane appointments-pane">
                <div className="section-title-box">
                  <h2 style={{ color: "#ffffff", fontWeight: "800", fontSize: "20px", margin: 0, textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>My Appointments &amp; Bookings</h2>
                </div>

                {isPatientCompleted && (
                  <div style={{ background: "#ecfdf5", border: "2px solid #86efac", borderRadius: "14px", padding: "18px 20px", marginBottom: "20px", color: "#166534" }}>
                    <strong style={{ fontSize: "17px", display: "flex", alignItems: "center", gap: "8px" }}>
                      🎉 Treatment Course Completed &amp; Recovered!
                    </strong>
                    <p style={{ margin: "8px 0 0 0", fontSize: "14px", color: "#15803d", lineHeight: "1.5" }}>
                      Your physiotherapy rehabilitation is successfully finished. Routine daily visits are complete. If you ever need advice, routine checkups, or SOS consultations, you can directly book a checkup below or call Dr. Satyam Vishwakarma at <strong>+91 9793093316</strong>.
                    </p>
                  </div>
                )}

                <div className="appointment-booking-card" style={{ background: "#ffffff", border: "2px solid #2E6CF6", borderRadius: "20px", padding: "20px 22px", marginBottom: "20px", boxShadow: "0 10px 28px rgba(29, 86, 224, 0.12)" }}>
                  <div className="booking-info" style={{ marginBottom: "16px" }}>
                    <span style={{ fontSize: "11px", fontWeight: "800", background: "#EFF6FF", color: "#1D56E0", border: "1px solid #BFDBFE", padding: "4px 10px", borderRadius: "999px", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                      {isPatientCompleted ? "🗓️ Request Follow-Up or SOS Checkup" : "🗓️ Schedule Your Next Visit"}
                    </span>
                    <h3 className="appointment-schedule-title" style={{ color: "#0f172a", fontSize: "19px", fontWeight: "900", margin: "8px 0 4px 0" }}>
                      {isPatientCompleted ? "Need a post-recovery follow-up or checkup?" : "Need to schedule your next session?"}
                    </h3>
                    <p style={{ color: "#475569", fontSize: "13.5px", margin: 0 }}>
                      Choose your preferred clinic date and time slot below. Your appointment will be booked instantly and sent to Dr. Satyam Vishwakarma for confirmation.
                    </p>
                  </div>

                  {/* Interactive Calendar Date & Slot Selector */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!schedInlineDate) {
                        alert("Please select your preferred appointment date.");
                        return;
                      }
                      setSchedInlineLoading(true);
                      setSchedInlineSuccess("");
                      try {
                        const parts = schedInlineDate.split("-");
                        const ddmmyyyy = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : schedInlineDate;
                        const chosenTime = schedInlineTime || "10:00 AM";
                        const chosenReason = schedInlineReason || "Follow-up Rehabilitation Session";
                        const res = await patientApi.scheduleAppointment({
                          date: ddmmyyyy,
                          appointmentDate: ddmmyyyy,
                          time: chosenTime,
                          reason: chosenReason,
                          status: "Pending Approval",
                          requestedBy: "Patient"
                        });
                        if (res && res.ok === false) {
                          alert("⚠️ Booking Notice: " + (res.error || "Slot conflict detected. Please select another slot."));
                          return;
                        }
                        setSchedInlineSuccess(`✅ Appointment requested for ${ddmmyyyy} at ${chosenTime}! Status is ⏳ Pending Doctor Confirmation. Dr. Satyam Vishwakarma will review and confirm your session shortly.`);
                        setSubmittedApptWaPrompt({
                          date: ddmmyyyy,
                          time: chosenTime,
                          reason: chosenReason
                        });
                        await loadPatientData();
                      } catch (err) {
                        console.error("Booking error:", err);
                        alert("Error scheduling appointment: " + (err.message || "Please try again."));
                      } finally {
                        setSchedInlineLoading(false);
                      }
                    }}
                    style={{ background: "#f8fafc", border: "1.5px solid #cbd5e1", borderRadius: "14px", padding: "16px 18px", marginBottom: "16px" }}
                  >
                    {/* 1. Date Selection — 6-Day Capsule Strip Matching Main Booking UI */}
                    <div style={{ marginBottom: "16px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", gap: "6px" }}>
                        <label style={{ fontSize: "13px", fontWeight: "800", color: "#1e293b" }}>
                          📅 1. Choose Clinic Date
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowCustomApptDate((prev) => !prev)}
                          style={{
                            background: showCustomApptDate ? "#DBEAFE" : "#EFF6FF",
                            color: "#1D56E0",
                            border: "1px solid #BFDBFE",
                            borderRadius: "999px",
                            padding: "3px 10px",
                            fontSize: "11px",
                            fontWeight: "800",
                            cursor: "pointer"
                          }}
                        >
                          {showCustomApptDate ? "✕ Hide Calendar" : "📅 Other Date"}
                        </button>
                      </div>

                      <div className="hdc-date-capsules appt-date-capsules" role="radiogroup" aria-label="Select clinic date">
                        {(() => {
                          const days = [];
                          const base = new Date();
                          for (let i = 0; i < 6; i++) {
                            const d = new Date(base);
                            d.setDate(base.getDate() + i);
                            const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                            const shortDay = d.toLocaleDateString("en-IN", { weekday: "short" });
                            const dayNum = d.getDate();
                            days.push({ iso, label: i === 0 ? "Today" : shortDay, dayNum });
                          }
                          return days.map((day) => {
                            const isActive = schedInlineDate === day.iso;
                            return (
                              <button
                                key={day.iso}
                                type="button"
                                className={`hdc-date-cap ${isActive ? "active" : ""}`}
                                onClick={() => setSchedInlineDate(day.iso)}
                              >
                                <small>{day.label}</small>
                                <strong>{day.dayNum}</strong>
                              </button>
                            );
                          });
                        })()}
                      </div>

                      {showCustomApptDate && (
                        <input
                          type="date"
                          min={new Date().toISOString().split("T")[0]}
                          value={schedInlineDate}
                          onChange={(e) => setSchedInlineDate(e.target.value)}
                          required
                          style={{
                            width: "100%",
                            marginTop: "10px",
                            padding: "10px 14px",
                            borderRadius: "12px",
                            border: "1.5px solid #2E6CF6",
                            fontSize: "16px",
                            fontWeight: "700",
                            color: "#0f172a",
                            background: "#ffffff",
                            boxSizing: "border-box"
                          }}
                        />
                      )}
                    </div>

                    {/* 2. Preferred Timing Slot — Clean 5 Capsule Pills Matching Reference */}
                    <div style={{ marginBottom: "16px" }}>
                      <label style={{ display: "block", fontSize: "13px", fontWeight: "800", color: "#1e293b", marginBottom: "8px" }}>
                        🕒 2. Choose Time Slot
                      </label>
                      <div className="hdc-time-chips appt-time-chips" role="radiogroup" aria-label="Select clinic timing">
                        {["10:00 AM", "12:00 PM", "05:00 PM", "06:30 PM", "07:30 PM"].map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            className={`hdc-time-chip ${schedInlineTime === slot ? "active" : ""}`}
                            onClick={() => setSchedInlineTime(slot)}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 3. Reason / Treatment Focus */}
                    <div style={{ marginBottom: "16px" }}>
                      <label style={{ display: "block", fontSize: "13px", fontWeight: "800", color: "#1e293b", marginBottom: "6px" }}>
                        🎯 3. Rehabilitation Focus / Reason:
                      </label>
                      <select
                        value={schedInlineReason}
                        onChange={(e) => setSchedInlineReason(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "9px 12px",
                          borderRadius: "8px",
                          border: "1.5px solid #cbd5e1",
                          fontSize: "13px",
                          color: "#0f172a",
                          background: "#ffffff",
                          boxSizing: "border-box"
                        }}
                      >
                        <option value="Follow-up Rehabilitation Session">Follow-up Rehabilitation Session</option>
                        <option value="Spine & Lower Back Pain Therapy">Spine &amp; Lower Back Pain Therapy</option>
                        <option value="Cervical / Neck Mobilization">Cervical / Neck Mobilization</option>
                        <option value="Knee & Joint Mobility Therapy">Knee &amp; Joint Mobility Therapy</option>
                        <option value="Shoulder / Frozen Shoulder Session">Shoulder / Frozen Shoulder Session</option>
                        <option value="Post-Surgical Functional Recovery">Post-Surgical Functional Recovery</option>
                        <option value="Routine Clinical Consultation">Routine Clinical Consultation</option>
                      </select>
                    </div>

                    {/* Submit Button */}
                    <button
                      type="submit"
                      disabled={schedInlineLoading}
                      style={{
                        width: "100%",
                        background: "linear-gradient(135deg, #2E6CF6 0%, #1D56E0 100%)",
                        color: "#ffffff",
                        border: "none",
                        borderRadius: "12px",
                        padding: "13px 18px",
                        fontSize: "14.5px",
                        fontWeight: "800",
                        cursor: schedInlineLoading ? "wait" : "pointer",
                        boxShadow: "0 6px 18px rgba(29, 86, 224, 0.32)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "8px"
                      }}
                    >
                      <span>{schedInlineLoading ? "Booking & Alerting Doctor..." : "📅 Confirm & Request Visit"}</span>
                    </button>
                  </form>

                  {/* Success Notification Banner */}
                  {schedInlineSuccess && (
                    <div style={{ background: "#ecfdf5", border: "1.5px solid #86efac", borderRadius: "10px", padding: "12px 14px", marginBottom: "14px", color: "#166534", fontSize: "13px", lineHeight: "1.4" }}>
                      <strong>{schedInlineSuccess}</strong>
                    </div>
                  )}

                  {/* Direct WhatsApp & Phone Action Buttons */}
                  <div className="booking-actions" style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <a
                      href={`https://wa.me/919793093316?text=Hello%20Dr.%20Satyam,%20I%20am%20${encodeURIComponent(patientProfile.name)}%20(ID:%20${patientProfile.patientId}).%20I%20would%20like%20to%20schedule%20my%20next%20physiotherapy%20visit.`}
                      target="_blank"
                      rel="noreferrer"
                      className="patient-primary-btn"
                      style={{ flex: 1, minHeight: "38px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "8px 14px", fontSize: "12.5px", fontWeight: "700", borderRadius: "8px", background: "linear-gradient(135deg, #16a34a, #15803d)", color: "#ffffff", textDecoration: "none", border: "none" }}
                    >
                      💬 Schedule via WhatsApp
                    </a>
                    <a
                      href="tel:+919793093316"
                      className="patient-secondary-btn"
                      style={{ flex: 1, minHeight: "40px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "8px 14px", fontSize: "12.5px", fontWeight: "800", borderRadius: "10px", background: "linear-gradient(135deg, #2E6CF6 0%, #1D56E0 100%)", color: "#ffffff", textDecoration: "none", border: "none", boxShadow: "0 4px 12px rgba(29, 86, 224, 0.25)" }}
                    >
                      📞 Call +91 9793093316
                    </a>
                  </div>
                </div>

                {/* DOCTOR PRESCRIBED NEXT FOLLOW-UP SCHEDULE (ONLY UPCOMING OR TODAY) */}
                {(() => {
                  const visitWithFollowUp = sortedVisits.find(v => {
                    const s = v?.followUpDate ? String(v.followUpDate).trim() : "";
                    return s &&
                      s.toLowerCase() !== "none" &&
                      s.toLowerCase() !== "sos" &&
                      !s.toLowerCase().includes("as advised") &&
                      !s.toLowerCase().includes("completed") &&
                      isDateUpcomingOrToday(s);
                  });

                  if (!visitWithFollowUp) return null;
                  const followUpStr = String(visitWithFollowUp.followUpDate).trim();

                  return (
                    <div className="followup-schedule-box" style={{
                      background: "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)",
                      border: "2px solid #16a34a",
                      borderRadius: "16px",
                      padding: "16px 18px",
                      marginBottom: "16px",
                      boxShadow: "0 4px 14px rgba(22, 163, 74, 0.12)"
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px", marginBottom: "8px" }}>
                        <span style={{ background: "#16a34a", color: "#ffffff", padding: "4px 10px", borderRadius: "6px", fontSize: "11.5px", fontWeight: "800", textTransform: "uppercase" }}>
                          📅 Scheduled Doctor Follow-Up
                        </span>
                        <span style={{ fontSize: "12.5px", fontWeight: "700", color: "#15803d" }}>
                          From Visit #{visitWithFollowUp.visitNumber || 1}
                        </span>
                      </div>
                      <div style={{ fontSize: "16px", fontWeight: "800", color: "#14532d", marginBottom: "4px" }}>
                        Follow-Up Date: {cleanDateOnly(followUpStr)} {visitWithFollowUp.followUpTime ? `• 🕒 ${visitWithFollowUp.followUpTime}` : ""}
                      </div>
                      <div style={{ fontSize: "13px", color: "#166534", marginBottom: "12px" }}>
                        <strong>Clinical Purpose:</strong> {visitWithFollowUp.diagnosis || visitWithFollowUp.reason || "Rehabilitation Progress & Pain Assessment"} with Dr. Satyam Vishwakarma (D.P.T., B.P.T.)
                      </div>
                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <a
                          href={`https://wa.me/919793093316?text=Hello%20Dr.%20Satyam,%20I%20am%20confirming%20my%20scheduled%20follow-up%20on%20${encodeURIComponent(cleanDateOnly(followUpStr))}%20for%20${encodeURIComponent(patientProfile?.name || 'Patient')}%20(ID:%20${patientProfile?.patientId || ''}).`}
                          target="_blank"
                          rel="noreferrer"
                          className="patient-primary-btn"
                          style={{ flex: 1, minHeight: "38px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "8px 14px", fontSize: "12.5px", fontWeight: "700", borderRadius: "8px", background: "linear-gradient(135deg, #16a34a, #15803d)", color: "#ffffff", textDecoration: "none", border: "none" }}
                        >
                          💬 Confirm on WhatsApp
                        </a>
                        <a
                          href="tel:+919793093316"
                          className="patient-secondary-btn"
                          style={{ flex: 1, minHeight: "38px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "8px 14px", fontSize: "12.5px", fontWeight: "700", borderRadius: "8px", background: "linear-gradient(135deg, #0284c7, #0369a1)", color: "#ffffff", textDecoration: "none", border: "none" }}
                        >
                          📞 Call Clinic
                        </a>
                      </div>
                    </div>
                  );
                })()}

                {(() => {
                  const allAppointments = (recordsData?.appointments || []).filter((appt) => {
                    if (appt.status === "Hidden" || appt.status === "Hidden / Spam") return false;
                    return true;
                  });

                  if (allAppointments.length === 0) return null;

                  return (
                    <div className="appointments-list-container">
                      <h3 className="appointments-history-title" style={{ color: "#0f172a" }}>
                        Appointment History &amp; Booking Enquiries ({allAppointments.length})
                      </h3>
                      <div className="appointments-grid">
                        {allAppointments.map((appt) => {
                          const stLower = String(appt.status || "").trim().toLowerCase();
                          const isApproved = stLower === "approved" || stLower === "confirmed" || stLower === "booked";
                          const isRejected = stLower === "rejected" || stLower === "doctor not available" || stLower === "cancelled";
                          const isCompleted = stLower === "completed";
                          const slotTime = cleanTimeOnly(appt.time);
                          return (
                            <div className="appointment-card" key={appt.id}>
                              <div className="appt-head">
                                <span className="appt-id">{appt.id}</span>
                                <span
                                  className="status-pill"
                                  style={{
                                    background: isCompleted ? "#f1f5f9" : isApproved ? "#dcfce7" : isRejected ? "#fee2e2" : "#fef3c7",
                                    color: isCompleted ? "#475569" : isApproved ? "#15803d" : isRejected ? "#b91c1c" : "#b45309",
                                    fontWeight: "800",
                                    border: isCompleted ? "1px solid #cbd5e1" : isApproved ? "1px solid #86efac" : isRejected ? "1px solid #fca5a5" : "1px solid #fde68a"
                                  }}
                                >
                                  {isCompleted ? "✅ Completed" : isApproved ? "✅ Booked & Confirmed" : isRejected ? "❌ Appointment Rejected" : "⏳ Pending Doctor Confirmation"}
                                </span>
                              </div>
                              <div className="appt-body">
                                <p><strong>Preferred Date:</strong> {cleanDateOnly(appt.appointmentDate || appt.date)}{slotTime ? ` • 🕒 ${slotTime}` : ""}</p>
                                <p><strong>Condition:</strong> {appt.painArea || appt.service || "Physiotherapy Consultation"}</p>
                                {appt.concern && <p><strong>Notes:</strong> {appt.concern}</p>}
                                {isRejected && (
                                  <p style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "8px", padding: "6px 10px", color: "#991b1b", fontWeight: "700", marginTop: "6px" }}>
                                    <strong>Doctor Reason:</strong> {appt.rejectionReason || "Doctor unavailable on requested date — please choose another slot."}
                                  </p>
                                )}
                                <small>Submitted on {cleanDateOnly(appt.date)} {slotTime ? `at ${slotTime}` : ""}</small>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* ================================================================= */}
            {/* TAB 3: MY VISITS */}
            {/* ================================================================= */}
            {activeTab === "visits" && (
              <div className="tab-pane visits-pane">
                <div className="section-title-box">
                  <h2 style={{ color: "#ffffff", fontWeight: "800", fontSize: "20px", margin: 0, textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>Clinical Records &amp; Visit History ({recordsData?.visits?.length || 0})</h2>
                </div>

                {/* View Mode Switcher: Full Width 2-Column Segmented Bar */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "10px",
                    margin: "14px 0 16px 0",
                    width: "100%",
                    boxSizing: "border-box"
                  }}
                >
                  <button
                    type="button"
                    className={`secondary-btn ${visitViewMode === "calendar" ? "active" : ""}`}
                    style={{
                      background:
                        visitViewMode === "calendar"
                          ? "linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%)"
                          : "#ffffff",
                      color: visitViewMode === "calendar" ? "#ffffff" : "#1e293b",
                      border: visitViewMode === "calendar" ? "2px solid #60a5fa" : "1.5px solid #cbd5e1",
                      borderRadius: "12px",
                      padding: "12px 8px",
                      fontWeight: "800",
                      fontSize: "13px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                      textAlign: "center",
                      width: "100%",
                      boxShadow:
                        visitViewMode === "calendar"
                          ? "0 4px 14px rgba(37, 99, 235, 0.45)"
                          : "0 2px 6px rgba(0, 0, 0, 0.05)",
                      transition: "all 0.2s ease"
                    }}
                    onClick={() => setVisitViewMode("calendar")}
                  >
                    <span>📅</span>
                    <span>Interactive Calendar</span>
                  </button>
                  <button
                    type="button"
                    className={`secondary-btn ${visitViewMode === "timeline" ? "active" : ""}`}
                    style={{
                      background:
                        visitViewMode === "timeline"
                          ? "linear-gradient(135deg, #0d9488 0%, #0f766e 100%)"
                          : "#ffffff",
                      color: visitViewMode === "timeline" ? "#ffffff" : "#1e293b",
                      border: visitViewMode === "timeline" ? "2px solid #5eead4" : "1.5px solid #cbd5e1",
                      borderRadius: "12px",
                      padding: "12px 8px",
                      fontWeight: "800",
                      fontSize: "13px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                      textAlign: "center",
                      width: "100%",
                      boxShadow:
                        visitViewMode === "timeline"
                          ? "0 4px 14px rgba(13, 148, 136, 0.45)"
                          : "0 2px 6px rgba(0, 0, 0, 0.05)",
                      transition: "all 0.2s ease"
                    }}
                    onClick={() => setVisitViewMode("timeline")}
                  >
                    <span>📋</span>
                    <span>Timeline List ({recordsData?.visits?.length || 0})</span>
                  </button>
                </div>

                {visitViewMode === "calendar" ? (
                  <PatientVisitCalendar
                    visits={recordsData?.visits || []}
                    appointments={recordsData?.appointments || []}
                    patientName={patientProfile?.name}
                    patientId={patientProfile?.patientId}
                    phone={patientProfile?.phone}
                    condition={patientProfile?.firstVisitReason || patientProfile?.reason || patientProfile?.complaint || "Physiotherapy"}
                    readOnly={true}
                    isDailyCourse={!!patientProfile?.isDailyCourse}
                    dailyCourseDuration={patientProfile?.dailyCourseDuration || ""}
                    dailyCourseStartDate={patientProfile?.dailyCourseStartDate || patientProfile?.enrollmentDate || ""}
                    dailyCourseEndDate={patientProfile?.dailyCourseEndDate || ""}
                    isCompleted={isPatientCompleted}
                    onSelectVisit={(v) => setPreviewReceipt(makeReceiptObj(v))}
                    onScheduleAppointment={() => setActiveTab("appointments")}
                    onSaveAppointment={async (payload) => {
                      await patientApi.scheduleAppointment(payload);
                      await loadPatientData();
                    }}
                  />
                ) : (
                  (recordsData?.visits?.length || 0) === 0 ? (
                    <div className="empty-state-box">
                      <span>🩺</span>
                      <p>No clinic visits logged yet. Records are added in real-time during your consultation with Dr. Satyam Vishwakarma.</p>
                    </div>
                  ) : (
                    <>
                      {/* RECENT / LATEST VISIT PROMINENT HIGHLIGHT CARD */}
                      {latestVisit && (
                        <div
                          className="recent-visit-highlight-card"
                          style={{
                            background: "#ffffff",
                            border: "2px solid #0284c7",
                            borderRadius: "18px",
                            padding: "16px 18px",
                            marginBottom: "16px",
                            boxShadow: "0 4px 16px rgba(2, 132, 199, 0.08)"
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              <span style={{
                                background: "#0284c7",
                                color: "#ffffff",
                                padding: "4px 10px",
                                borderRadius: "6px",
                                fontSize: "11.5px",
                                fontWeight: "800",
                                letterSpacing: "0.5px",
                                textTransform: "uppercase"
                              }}>
                                ⚡ RECENT VISIT
                              </span>
                              <span style={{ fontWeight: "800", color: "#0369a1", fontSize: "14px" }}>
                                Visit #{latestVisit.visitNumber || 1}
                              </span>
                            </div>
                            <span style={{ fontSize: "13px", fontWeight: "700", color: "#0f172a" }}>
                              📅 {cleanDateOnly(latestVisit.date)} {latestVisit.time ? `• 🕒 ${cleanTimeOnly(latestVisit.time)}` : ""}
                            </span>
                          </div>

                          {/* Inside box: Light background color with clean medical border */}
                          <div style={{
                            background: "linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)",
                            borderRadius: "12px",
                            padding: "14px 16px",
                            border: "1.5px solid #38bdf8",
                            marginBottom: "12px",
                            boxShadow: "0 1px 4px rgba(2, 132, 199, 0.06)"
                          }}>
                            <div style={{ fontSize: "15px", fontWeight: "800", color: "#0f172a", display: "flex", alignItems: "center", gap: "6px" }}>
                              <span>🩺</span>
                              <span>{latestVisit.diagnosis || latestVisit.reason || patientProfile?.firstVisitReason || "Active Physiotherapy Rehabilitation"}</span>
                            </div>
                            <div style={{ fontSize: "12.5px", color: "#475569", marginTop: "4px" }}>
                              Condition / Focus: <strong style={{ color: "#0f172a" }}>{latestVisit.reason || latestVisit.diagnosis || "Clinical Session"}</strong>
                              {patientProfile?.age ? ` • Patient: ${patientProfile.name} (${patientProfile.age}y)` : ""}
                            </div>

                            <div style={{
                              background: "#ffffff",
                              border: "1px solid #bae6fd",
                              borderRadius: "8px",
                              padding: "8px 12px",
                              marginTop: "10px",
                              display: "flex",
                              justifyContent: "space-between",
                              flexWrap: "wrap",
                              gap: "10px",
                              fontSize: "12.5px"
                            }}>
                              <div>
                                <span style={{ color: "#64748b" }}>Fee & Payment: </span>
                                <strong style={{ color: "#16a34a" }}>
                                  {(() => {
                                    const f = latestVisit.fee || patientProfile?.lastFee || "500";
                                    return String(f).startsWith("₹") ? f : `₹${f}`;
                                  })()} (Paid)
                                </strong>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>Next Follow-Up: </span>
                                <strong style={{ color: latestVisit.followUpDate ? "#0284c7" : "#64748b" }}>
                                  {latestVisit.followUpDate ? cleanDateOnly(latestVisit.followUpDate) : "As advised / SOS"}
                                </strong>
                              </div>
                            </div>
                          </div>

                          <div style={{ display: "flex", gap: "8px", width: "100%" }}>
                            <button
                              type="button"
                              style={{
                                flex: 1,
                                minHeight: "42px",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "6px",
                                padding: "8px 14px",
                                fontSize: "13px",
                                fontWeight: "700",
                                borderRadius: "8px",
                                background: "linear-gradient(135deg, #0284c7, #0369a1)",
                                color: "#ffffff",
                                border: "none",
                                cursor: "pointer",
                                boxShadow: "0 2px 6px rgba(2, 132, 199, 0.25)"
                              }}
                              onClick={() => setPreviewReceipt(makeReceiptObj(latestVisit))}
                            >
                              <span>👁️ View PDF</span>
                            </button>
                            <button
                              type="button"
                              style={{
                                flex: 1,
                                minHeight: "42px",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "6px",
                                padding: "8px 14px",
                                fontSize: "13px",
                                fontWeight: "700",
                                borderRadius: "8px",
                                background: "linear-gradient(135deg, #059669, #10b981)",
                                color: "#ffffff",
                                border: "none",
                                cursor: "pointer",
                                boxShadow: "0 2px 6px rgba(16, 185, 129, 0.25)"
                              }}
                              onClick={() => downloadReceiptPDF(makeReceiptObj(latestVisit))}
                            >
                              <span>📥 Download PDF</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* 1. Quick Select Visit Boxes (Sorted Newest to Oldest) */}
                      <div style={{
                        display: "flex",
                        gap: "8px",
                        overflowX: "auto",
                        paddingBottom: "10px",
                        marginBottom: "14px",
                        WebkitOverflowScrolling: "touch"
                      }}>
                        {sortedVisits.map((v) => {
                          const isExp = !!expandedVisitIds[v.visitId];
                          return (
                            <button
                              key={v.visitId}
                              type="button"
                              onClick={() => toggleVisitExpand(v.visitId)}
                              style={{
                                flex: "0 0 auto",
                                padding: "8px 14px",
                                borderRadius: "10px",
                                border: isExp ? "2px solid #0284c7" : "1.5px solid #38bdf8",
                                background: isExp ? "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)" : "linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)",
                                color: isExp ? "#ffffff" : "#0369a1",
                                fontWeight: "800",
                                fontSize: "13px",
                                cursor: "pointer",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "flex-start",
                                boxShadow: isExp ? "0 4px 10px rgba(2, 132, 199, 0.25)" : "0 1px 3px rgba(2, 132, 199, 0.08)",
                                transition: "all 0.2s ease"
                              }}
                            >
                              <span style={{ color: isExp ? "#ffffff" : "#0284c7" }}>Visit #{v.visitNumber || 1}</span>
                              <span style={{ fontSize: "11px", fontWeight: "600", color: isExp ? "#e0f2fe" : "#0369a1" }}>
                                {cleanDateOnly(v.date)}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* 2. Compact Expandable Visit Cards (With Unified Gradient Box Styling) */}
                      <div className="visits-full-list" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                        {sortedVisits.map((v) => {
                          const receiptObj = makeReceiptObj(v);
                          const isExpanded = !!expandedVisitIds[v.visitId];
                          return (
                            <div
                              className="visit-detailed-card"
                              key={v.visitId}
                              style={{
                                background: "#ffffff",
                                border: isExpanded ? "2px solid #0284c7" : "2px solid #0284c7",
                                borderRadius: "18px",
                                padding: "16px 18px",
                                boxShadow: isExpanded ? "0 6px 20px rgba(2, 132, 199, 0.12)" : "0 3px 12px rgba(2, 132, 199, 0.06)",
                                transition: "all 0.2s ease"
                              }}
                            >
                              {/* 1. Header: Visit Num, Date/Time & Right-Aligned View Details Toggle Arrow */}
                              <div
                                className="detailed-card-header"
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  gap: "10px",
                                  cursor: "pointer",
                                  marginBottom: "12px"
                                }}
                                onClick={() => toggleVisitExpand(v.visitId)}
                                title="Click to expand/collapse clinical details"
                              >
                                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                  <span className="visit-num-tag" style={{ background: "#0284c7", color: "#ffffff", padding: "4px 10px", borderRadius: "6px", fontWeight: "800", fontSize: "12.5px" }}>
                                    Visit #{v.visitNumber || 1}
                                  </span>
                                  <span className="visit-date-meta" style={{ fontWeight: "700", color: "#0f172a", fontSize: "13.5px" }}>
                                    📅 {cleanDateOnly(v.date)} {v.time ? `• 🕒 ${cleanTimeOnly(v.time)}` : ""}
                                  </span>
                                  {v.fee && (
                                    <span style={{ fontWeight: "800", color: "#16a34a", background: "#dcfce7", padding: "2px 8px", borderRadius: "6px", fontSize: "12px" }}>
                                      {String(v.fee).startsWith("₹") ? v.fee : `₹${v.fee}`}
                                    </span>
                                  )}
                                </div>

                                {/* Right-Aligned Details Toggle Arrow Button */}
                                <div style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  padding: "4px 10px",
                                  borderRadius: "6px",
                                  background: isExpanded ? "#0284c7" : "#f0f9ff",
                                  color: isExpanded ? "#ffffff" : "#0284c7",
                                  border: "1px solid #bae6fd",
                                  fontSize: "12px",
                                  fontWeight: "700",
                                  flexShrink: 0
                                }}>
                                  <span>{isExpanded ? "▲ Hide Details" : "▼ View Details"}</span>
                                </div>
                              </div>

                              {/* 2. Patient Condition & Problem Heading with Light Background & Border */}
                              <div style={{
                                background: "linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)",
                                borderRadius: "12px",
                                padding: "14px 16px",
                                border: "1.5px solid #38bdf8",
                                marginBottom: "12px",
                                boxShadow: "0 1px 4px rgba(2, 132, 199, 0.06)"
                              }}>
                                <div style={{ fontSize: "15px", fontWeight: "800", color: "#0f172a", display: "flex", alignItems: "center", gap: "6px" }}>
                                  <span>🩺</span>
                                  <span>{v.diagnosis || v.reason || patientProfile?.firstVisitReason || "Physiotherapy Rehabilitation"}</span>
                                </div>
                                <div style={{ fontSize: "12.5px", color: "#475569", marginTop: "4px" }}>
                                  Condition / Focus: <strong style={{ color: "#0f172a" }}>{v.reason || v.diagnosis || "Clinical Session"}</strong>
                                  {patientProfile?.age ? ` • Patient: ${patientProfile.name} (${patientProfile.age}y)` : ""}
                                </div>

                                <div style={{
                                  background: "#ffffff",
                                  border: "1px solid #bae6fd",
                                  borderRadius: "8px",
                                  padding: "8px 12px",
                                  marginTop: "10px",
                                  display: "flex",
                                  justifyContent: "space-between",
                                  flexWrap: "wrap",
                                  gap: "10px",
                                  fontSize: "12.5px"
                                }}>
                                  <div>
                                    <span style={{ color: "#64748b" }}>Fee & Payment: </span>
                                    <strong style={{ color: "#16a34a" }}>
                                      {(() => {
                                        const f = v.fee || patientProfile?.lastFee || "500";
                                        return String(f).startsWith("₹") ? f : `₹${f}`;
                                      })()} (Paid)
                                    </strong>
                                  </div>
                                  <div>
                                    <span style={{ color: "#64748b" }}>Next Follow-Up: </span>
                                    <strong style={{ color: v.followUpDate ? "#0284c7" : "#64748b" }}>
                                      {v.followUpDate ? cleanDateOnly(v.followUpDate) : "As advised / SOS"}
                                    </strong>
                                  </div>
                                </div>
                              </div>

                              {/* 3. Action Buttons in ONE Single Row & Equal Size */}
                              <div
                                className="detailed-card-actions-row"
                                style={{
                                  display: "flex",
                                  gap: "8px",
                                  width: "100%"
                                }}
                              >
                                <button
                                  type="button"
                                  className="patient-secondary-btn"
                                  style={{
                                    flex: 1,
                                    minHeight: "42px",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: "6px",
                                    padding: "8px 14px",
                                    fontSize: "13px",
                                    fontWeight: "700",
                                    borderRadius: "8px",
                                    background: "linear-gradient(135deg, #0284c7, #0369a1)",
                                    color: "#ffffff",
                                    border: "none",
                                    cursor: "pointer",
                                    boxShadow: "0 2px 6px rgba(2, 132, 199, 0.25)"
                                  }}
                                  onClick={() => setPreviewReceipt(receiptObj)}
                                >
                                  <span>👁️ View PDF</span>
                                </button>
                                <button
                                  type="button"
                                  className="patient-primary-btn"
                                  style={{
                                    flex: 1,
                                    minHeight: "42px",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: "6px",
                                    padding: "8px 14px",
                                    fontSize: "13px",
                                    fontWeight: "700",
                                    borderRadius: "8px",
                                    background: "linear-gradient(135deg, #059669, #10b981)",
                                    color: "#ffffff",
                                    border: "none",
                                    cursor: "pointer",
                                    boxShadow: "0 2px 6px rgba(16, 185, 129, 0.25)"
                                  }}
                                  onClick={() => downloadReceiptPDF(receiptObj)}
                                  title="Download PDF"
                                >
                                  <span>📥 Download PDF</span>
                                </button>
                              </div>

                              {/* Collapsible Details Content Inside the Box */}
                              {isExpanded && (
                                <div
                                  className="detailed-card-body"
                                  style={{
                                    marginTop: "12px",
                                    paddingTop: "12px",
                                    borderTop: "1px dashed #cbd5e1",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "8px",
                                    fontSize: "13.5px",
                                    color: "#334155"
                                  }}
                                >
                                  <div className="info-block">
                                    <strong style={{ color: "#0f172a", display: "block", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                                      🩺 Clinical Diagnosis / Assessment:
                                    </strong>
                                    <div className="diagnosis-highlight" style={{ marginTop: "2px", fontWeight: "700", color: "#0369a1" }}>
                                      {v.diagnosis || "Initial Clinical Evaluation"}
                                    </div>
                                  </div>

                                  {v.reason && (
                                    <div className="info-block">
                                      <strong style={{ color: "#0f172a", display: "block", fontSize: "12px" }}>Focus:</strong>
                                      <p style={{ margin: "2px 0 0 0" }}>{v.reason}</p>
                                    </div>
                                  )}

                                  {v.complaint && (
                                    <div className="info-block">
                                      <strong style={{ color: "#0f172a", display: "block", fontSize: "12px" }}>Patient Complaint:</strong>
                                      <p style={{ margin: "2px 0 0 0" }}>{v.complaint}</p>
                                    </div>
                                  )}

                                  {v.treatmentNotes && (
                                    <div className="info-block">
                                      <strong style={{ color: "#0f172a", display: "block", fontSize: "12px" }}>Therapy Delivered & Protocol:</strong>
                                      <p style={{ margin: "2px 0 0 0", color: "#0284c7" }}>{v.treatmentNotes}</p>
                                    </div>
                                  )}

                                  <div className="info-row-split" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", marginTop: "4px" }}>
                                    <div className="split-item">
                                      <span style={{ fontSize: "11.5px", color: "#64748b" }}>Consulting Doctor: </span>
                                      <strong>{v.doctor || "Dr. Satyam Vishwakarma (D.P.T., B.P.T.)"}</strong>
                                    </div>
                                    <div className="split-item">
                                      <span style={{ fontSize: "11.5px", color: "#64748b" }}>Next Follow-Up: </span>
                                      <strong style={{ color: "#16a34a" }}>{v.followUpDate ? cleanDateOnly(v.followUpDate) : "As needed / SOS"}</strong>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ))}
              </div>
            )}

            {/* ================================================================= */}
            {/* TAB 4: MY RECEIPTS */}
            {/* ================================================================= */}
            {activeTab === "receipts" && (
              <div className="tab-pane receipts-pane">
                <div className="section-title-box receipts-hero-banner">
                  <h2>Official Consultation &amp; Fee Receipts</h2>
                </div>

                {/* Official Billing Portfolio Summary Banner */}
                {sortedVisits.length > 0 && (
                  <div className="patient-billing-summary-banner">
                    <div className="pbs-left">
                      <span className="pbs-eyebrow">
                        ⭐ OFFICIAL BILLING &amp; TREATMENT PORTFOLIO
                      </span>
                      <div role="heading" aria-level="3" className="pbs-title">
                        {patientProfile?.name || "Patient"} • {sortedVisits.length} Official Session Receipt(s)
                      </div>
                      <div className="pbs-plan">
                        Active Plan: <strong>{patientProfile?.isDailyCourse ? (patientProfile?.dailyCourseDuration || "Daily Rehabilitation Course") : "Per-Day Pay-As-You-Go"}</strong>
                      </div>
                    </div>
                    {(() => {
                      let totalSettledAmount = sortedVisits.reduce((acc, v) => {
                        const feeStr = v.fee ?? v.amount ?? v.charges;
                        if (feeStr !== undefined && feeStr !== null && feeStr !== "" && feeStr !== "0" && feeStr !== 0) {
                          const num = parseInt(cleanFeeAmount(feeStr, "0"), 10);
                          if (!isNaN(num) && num > 0) return acc + num;
                        }
                        if (!v.isPrepaid) {
                          const num = parseInt(cleanFeeAmount(v.fee ?? "200", "200"), 10);
                          return acc + (isNaN(num) ? 200 : num);
                        }
                        return acc;
                      }, 0);

                      if (totalSettledAmount === 0) {
                        if (patientProfile?.dailyCoursePrice && Number(patientProfile.dailyCoursePrice) > 0) {
                          totalSettledAmount = Number(patientProfile.dailyCoursePrice);
                        } else if (sortedVisits.length > 0) {
                          totalSettledAmount = sortedVisits.length * 200;
                        }
                      }

                      return (
                        <div className="pbs-total-card">
                          <span className="pbs-total-lbl">TOTAL SETTLED</span>
                          <strong className="pbs-total-val">
                            ₹{totalSettledAmount.toLocaleString("en-IN")}
                          </strong>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {sortedVisits.length === 0 ? (
                  <div className="empty-state-box">
                    <span>🧾</span>
                    <p>No receipts available yet. When a visit is recorded, your official slip will be available here immediately.</p>
                  </div>
                ) : (
                  <div className="receipts-grid">
                    {sortedVisits.map((v) => {
                      const receiptObj = makeReceiptObj(v);
                      const rawFee = (v.fee !== undefined && v.fee !== null && String(v.fee).trim() !== "") ? v.fee : (patientProfile?.lastFee || "200");
                      const cleanFeeNum = cleanFeeAmount(rawFee, "200");
                      const isPrepaid = cleanFeeNum === "0" || String(rawFee).toLowerCase().includes("pkg") || String(rawFee).toLowerCase().includes("package");

                      return (
                        <div className="receipt-summary-card receipt-card-vibrant" key={v.visitId}>
                          <div className="receipt-card-top">
                            <span className={`receipt-badge ${isPrepaid ? "is-package" : "is-official"}`}>
                              {isPrepaid ? "PACKAGE SESSION SLIP" : "OFFICIAL CLINIC SLIP"}
                            </span>
                            <span className="receipt-no">{receiptObj.receiptNumber}</span>
                          </div>

                          <div className="receipt-card-center receipt-price-box">
                            <div className="amount-display">
                              <span className="currency">₹</span>
                              <strong className="amount">{cleanFeeNum}</strong>
                            </div>
                            <span className={`payment-mode ${isPrepaid ? "is-package" : "is-verified"}`}>
                              {isPrepaid ? "Covered under Active Rehabilitation Package" : `✓ Paid via ${receiptObj.paymentMode || "Cash / UPI"} • Verified`}
                            </span>
                          </div>

                          <div className="receipt-card-meta">
                            <div className="receipt-meta-row">
                              <span className="meta-label">Treatment:</span>
                              <span className="meta-val">{v.treatmentGiven || v.reason || "Physical Therapy & Rehabilitation"}</span>
                            </div>
                            <div className="receipt-meta-row">
                              <span className="meta-label">Visit & Date:</span>
                              <span className="meta-val">Visit #{v.visitNumber || 1} • {cleanDateOnly(v.date)}</span>
                            </div>
                            <div className="receipt-meta-row">
                              <span className="meta-label">Next Follow-Up:</span>
                              <span className="meta-val" style={{ color: v.followUpDate ? "#16a34a" : "#64748b", fontWeight: "700" }}>
                                {v.followUpDate ? cleanDateOnly(v.followUpDate) : "None Required / SOS"}
                              </span>
                            </div>
                            <div className="receipt-meta-row">
                              <span className="meta-label">Doctor:</span>
                              <span className="meta-val">Dr. Satyam Vishwakarma (D.P.T., B.P.T. - BHU)</span>
                            </div>
                            <div className="receipt-meta-row">
                              <span className="meta-label">Clinic:</span>
                              <span className="meta-val">Vindhy Physiotherapy & Rehab Center</span>
                            </div>
                          </div>

                          <div className="receipt-card-actions" style={{ display: "flex", gap: "8px", width: "100%" }}>
                            <button
                              className="patient-primary-btn"
                              style={{
                                flex: 1,
                                minHeight: "42px",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "6px",
                                padding: "8px 14px",
                                fontSize: "13px",
                                fontWeight: "700",
                                borderRadius: "8px",
                                background: "linear-gradient(135deg, #059669, #10b981)",
                                color: "#ffffff",
                                border: "none",
                                cursor: "pointer",
                                boxShadow: "0 2px 6px rgba(16, 185, 129, 0.25)"
                              }}
                              onClick={() => downloadReceiptPDF(receiptObj)}
                            >
                              📥 Download PDF
                            </button>
                            <button
                              className="patient-secondary-btn"
                              style={{
                                flex: 1,
                                minHeight: "42px",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "6px",
                                padding: "8px 14px",
                                fontSize: "13px",
                                fontWeight: "700",
                                borderRadius: "8px",
                                background: "linear-gradient(135deg, #0284c7, #0369a1)",
                                color: "#ffffff",
                                border: "none",
                                cursor: "pointer",
                                boxShadow: "0 2px 6px rgba(2, 132, 199, 0.25)"
                              }}
                              onClick={() => setPreviewReceipt(receiptObj)}
                            >
                              👁️ View Slip
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ================================================================= */}
            {/* TAB 5: MY TREATMENT */}
            {/* ================================================================= */}
            {activeTab === "treatment" && (
              <div className="tab-pane treatment-pane">
                <div className="section-title-box">
                  <h2 style={{ color: "#ffffff", fontWeight: "800", fontSize: "20px", margin: 0, textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>My Treatment &amp; Care Summary</h2>
                </div>

                <div className="treatment-overview-card">
                  <div className="overview-header">
                    <h3>Current Physical Rehabilitation Profile</h3>
                    <span
                      className="care-tag"
                      style={{
                        background: isPatientCompleted ? "#dcfce7" : undefined,
                        color: isPatientCompleted ? "#15803d" : undefined,
                        border: isPatientCompleted ? "1.5px solid #86efac" : undefined,
                        fontWeight: "800"
                      }}
                    >
                      {isPatientCompleted ? "✅ Treatment Course Completed & Recovered" : "Under Active Care"}
                    </span>
                  </div>

                  <div className="overview-grid">
                    <div className="grid-box">
                      <label>Primary Diagnosis</label>
                      <h4>{latestVisit?.diagnosis || patientProfile.firstVisitReason || "Under Comprehensive Evaluation"}</h4>
                    </div>
                    <div className="grid-box">
                      <label>Consulting Physiotherapist</label>
                      <h4>Dr. Satyam Vishwakarma (D.P.T., B.P.T.)</h4>
                    </div>
                    <div className="grid-box">
                      <label>Initial Assessment Date</label>
                      <h4>{cleanDateOnly(recordsData?.stats?.firstVisitDate || patientProfile?.registrationDate)}</h4>
                    </div>
                    <div className="grid-box">
                      <label>Total Sessions Attended</label>
                      <h4>{totalVisitsCount} Clinical Sessions</h4>
                    </div>
                  </div>

                  <div className="care-guidance-box">
                    <h4>🩺 General Rehabilitation Guidelines &amp; Precautions</h4>
                    <ul className="guidance-list">
                      <li>
                        <strong>Consistency:</strong> Perform prescribed exercises at least 1–2 times daily as instructed by Dr. Satyam.
                      </li>
                      <li>
                        <strong>Pain Rule:</strong> If sharp or sudden shooting pain occurs during any movement, stop immediately and contact the clinic. Mild muscular stretching sensation is normal.
                      </li>
                      <li>
                        <strong>Ergonomics &amp; Posture:</strong> Avoid prolonged sitting or slouching without lumbar support. Take short 2-minute posture breaks every 45 minutes.
                      </li>
                      <li>
                        <strong>Hydration &amp; Recovery:</strong> Keep well-hydrated to aid muscle tissue recovery and reduce post-therapy stiffness.
                      </li>
                    </ul>
                  </div>

                  <div className="treatment-contact-bar">
                    <span>Questions about your care plan?</span>
                    <a
                      href="https://wa.me/919793093316"
                      target="_blank"
                      rel="noreferrer"
                      className="patient-primary-btn"
                    >
                      💬 Ask Dr. Satyam on WhatsApp
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* TAB 6: MY EXERCISES (EXACT & SIMILAR PROBLEM MATCH ONLY) */}
            {/* ================================================================= */}
            {activeTab === "exercises" && (() => {
              const patientProblemText = [
                patientProfile?.lastDiagnosis,
                patientProfile?.firstVisitReason,
                latestVisit?.diagnosis,
                latestVisit?.reason,
                latestVisit?.complaint,
                recordsData?.visits?.[0]?.diagnosis,
                recordsData?.stats?.activeCondition !== "Under Evaluation" ? recordsData?.stats?.activeCondition : ""
              ].filter(Boolean).join(" • ");

              const matchResult = matchPatientExercises(patientProblemText);
              const primaryCat = matchResult?.primaryCat || null;
              const similarCat = matchResult?.similarCat || null;

              const renderCardTile = (card) => (
                <div
                  key={card.src}
                  className="ex-card-tile"
                  onClick={() => setZoomExerciseImg(card)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setZoomExerciseImg(card); } }}
                  aria-label={`${card.title} exercise chart`}
                >
                  <div className="ex-card-thumb">
                    <img
                      src={card.thumbSrc || card.src}
                      alt={card.alt}
                      width="680"
                      height="384"
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <div className="ex-card-meta">
                    <h3>{card.title}</h3>
                    <div className="ex-card-tags">
                      <span className={`ex-tag ex-tag-focus focus-${card.focus.toLowerCase()}`}>{card.focus}</span>
                      <span className={`ex-tag ex-tag-level level-${card.level.toLowerCase()}`}>{card.level}</span>
                    </div>
                    <p className="ex-card-dosage">{card.dosage}</p>
                    <button
                      type="button"
                      className="ex-start-btn"
                      onClick={(e) => { e.stopPropagation(); setZoomExerciseImg(card); }}
                    >
                      <span className="ex-start-tri">▶</span> Start Exercise
                    </button>
                  </div>
                </div>
              );

              return (
                <div className="tab-pane exercises-pane">
                  <div className="section-title-box">
                    <h2 style={{ color: "#ffffff", fontWeight: "800", fontSize: "20px", margin: 0, textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>My Rehabilitation Exercises</h2>
                  </div>

                  {!primaryCat ? (
                    <div className="ex-no-match-box">
                      <img src="/vindhy-symbol.png" alt="Vindhy Physiotherapy Logo" className="ex-empty-circle-logo" />
                      <h3>No Exercise Found</h3>
                      <p>
                        {patientProblemText
                          ? `No matching exercise program found for "${patientProblemText}". Consult Dr. Satyam Vishwakarma for personalized exercises.`
                          : "No clinical problem or diagnosis is recorded yet. Consult Dr. Satyam Vishwakarma to unlock your matched recovery plan."}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="patient-ex-match-banner">
                        <div className="pem-left-brand">
                          <img src="/vindhy-symbol.png" alt="Vindhy Circle Logo" className="ex-portal-logo" />
                          <div className="pem-left">
                            <span className="pem-badge">
                              {matchResult.matchType === "exact" ? "🎯 EXACT MATCH FOR YOUR PROBLEM" : "✨ SIMILAR RECOVERY EXERCISES"}
                            </span>
                            <h3>{primaryCat.label}</h3>
                            {patientProblemText && (
                              <p>Problem / Diagnosis: <strong>{patientProblemText}</strong></p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="exercise-library-grid">
                        {primaryCat.cards.map(renderCardTile)}
                      </div>

                      {similarCat && (
                        <div className="ex-similar-section">
                          <div className="ex-similar-head">
                            <span className="ex-similar-pill">SIMILAR SUPPORTING CARE</span>
                            <h4>{similarCat.label}</h4>
                          </div>
                          <div className="exercise-library-grid">
                            {similarCat.cards.map(renderCardTile)}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  <div className="exercise-notice-box">
                    <strong>⚠️ Important Exercise Safety Notice:</strong>
                    <p>
                      Perform only the exercises specifically advised for your condition by Dr. Satyam Vishwakarma during your clinic assessment. If you experience pain, dizziness, or numbness, stop immediately and contact the clinic.
                    </p>
                  </div>

                  <ExerciseSessionModal card={zoomExerciseImg} onClose={() => setZoomExerciseImg(null)} />
                </div>
              );
            })()}

            {/* ================================================================= */}
            {/* TAB 7: PROFILE & PASSWORD SETTINGS */}
            {/* ================================================================= */}
            {activeTab === "security" && (
              <div className="tab-pane security-pane">
                <div className="section-title-box" style={{ marginBottom: "16px" }}>
                  <h2 style={{ color: "#ffffff", fontSize: "20px", fontWeight: "800", margin: 0, textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>My Profile &amp; Password Settings</h2>
                </div>

                {/* 1. MASTER TOP HEADER BOX */}
                <div className="profile-master-header-box" style={{
                  background: "linear-gradient(135deg, #1E40AF 0%, #1D56E0 55%, #2E6CF6 100%)",
                  borderRadius: "20px",
                  padding: "22px",
                  color: "#ffffff",
                  marginBottom: "16px",
                  boxShadow: "0 10px 28px rgba(29, 86, 224, 0.26)",
                  border: "1px solid rgba(255, 255, 255, 0.2)",
                  display: "flex",
                  alignItems: "center",
                  gap: "18px",
                  flexWrap: "wrap"
                }}>
                  <PatientAvatar patient={patientProfile} size={76} />
                  <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" }}>
                      <span style={{
                        background: "rgba(255, 255, 255, 0.18)",
                        color: "#ffffff",
                        border: "1px solid rgba(255, 255, 255, 0.36)",
                        fontWeight: "800",
                        fontSize: "12.5px",
                        padding: "3px 10px",
                        borderRadius: "999px"
                      }}>
                        {patientProfile?.patientId || "VPR-2026-1001"}
                      </span>
                      <span style={{
                        fontSize: "12px",
                        background: isPatientCompleted ? "rgba(16, 185, 129, 0.28)" : "rgba(255, 255, 255, 0.16)",
                        color: isPatientCompleted ? "#a7f3d0" : "#e0f2fe",
                        padding: "3px 10px",
                        borderRadius: "999px",
                        fontWeight: "800",
                        border: isPatientCompleted ? "1px solid rgba(110, 231, 183, 0.55)" : "1px solid rgba(255,255,255,0.28)"
                      }}>
                        {isPatientCompleted ? "✅ Completed & Recovered (Discharged)" : (patientProfile?.status || "Active")}
                      </span>
                    </div>

                    <div
                      className="patient-profile-name-text"
                      style={{
                        margin: "2px 0 6px 0",
                        fontSize: "24px",
                        fontWeight: "900",
                        color: "#ffffff",
                        letterSpacing: "-0.3px",
                        wordBreak: "break-word",
                        textShadow: "0 2px 10px rgba(0, 0, 0, 0.25)"
                      }}
                    >
                      {patientProfile?.name || "Patient"}
                    </div>

                    <div style={{ fontSize: "13.5px", color: "#e2e8f0", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span>{patientProfile?.age || "--"} Yrs • {patientProfile?.gender || "Not specified"}</span>
                      <span>•</span>
                      <a
                        href={`tel:+91${patientProfile?.phone}`}
                        style={{ color: "#ffffff", textDecoration: "none", fontWeight: "800", display: "inline-flex", alignItems: "center", gap: "4px", background: "rgba(255,255,255,0.14)", padding: "2px 9px", borderRadius: "999px" }}
                      >
                        📞 +91 {patientProfile?.phone}
                      </a>
                    </div>
                  </div>
                </div>

                {/* 1B. COMPLETED TREATMENT JOURNEY CARD INSIDE MY PROFILE */}
                {isPatientCompleted && (
                  <div
                    className="patient-profile-completed-journey"
                    style={{
                      background: "linear-gradient(135deg, #ffffff 0%, #ecfdf5 100%)",
                      border: "1.5px solid #6ee7b7",
                      borderRadius: "16px",
                      padding: "16px 18px",
                      marginBottom: "16px",
                      boxShadow: "0 6px 20px rgba(5, 150, 105, 0.1)"
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
                      <span style={{ background: "#059669", color: "#ffffff", padding: "4px 10px", borderRadius: "999px", fontSize: "10.5px", fontWeight: "900", textTransform: "uppercase" }}>
                        🏆 Treatment Course Completed
                      </span>
                      <span style={{ fontSize: "12px", fontWeight: "800", color: "#065f46" }}>
                        {completedJourney.visitsCount} {completedJourney.visitsCount === 1 ? "Visit" : "Visits"} • {completedJourney.durationDays} {completedJourney.durationDays === 1 ? "Day" : "Days"}
                      </span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px" }}>
                      <div style={{ background: "#ffffff", border: "1px solid #a7f3d0", borderRadius: "10px", padding: "9px 12px" }}>
                        <span style={{ display: "block", fontSize: "10.5px", fontWeight: "800", color: "#047857", textTransform: "uppercase" }}>📅 Start Date</span>
                        <strong style={{ fontSize: "13.5px", color: "#0f172a" }}>{completedJourney.startDate}</strong>
                      </div>
                      <div style={{ background: "#ffffff", border: "1px solid #a7f3d0", borderRadius: "10px", padding: "9px 12px" }}>
                        <span style={{ display: "block", fontSize: "10.5px", fontWeight: "800", color: "#047857", textTransform: "uppercase" }}>🏁 End Date</span>
                        <strong style={{ fontSize: "13.5px", color: "#0f172a" }}>{completedJourney.endDate}</strong>
                      </div>
                      <div style={{ background: "#ffffff", border: "1px solid #a7f3d0", borderRadius: "10px", padding: "9px 12px" }}>
                        <span style={{ display: "block", fontSize: "10.5px", fontWeight: "800", color: "#047857", textTransform: "uppercase" }}>🩺 Completed In</span>
                        <strong style={{ fontSize: "13.5px", color: "#0f172a" }}>{completedJourney.visitsCount} {completedJourney.visitsCount === 1 ? "Visit" : "Visits"} ({completedJourney.durationDays} {completedJourney.durationDays === 1 ? "Day" : "Days"})</strong>
                      </div>
                      <div style={{ background: "#ffffff", border: "1px solid #a7f3d0", borderRadius: "10px", padding: "9px 12px" }}>
                        <span style={{ display: "block", fontSize: "10.5px", fontWeight: "800", color: "#047857", textTransform: "uppercase" }}>🌟 Recovered From</span>
                        <strong style={{ fontSize: "13px", color: "#064e3b" }}>{completedJourney.condition}</strong>
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. DEMOGRAPHICS DETAILS BOXES */}
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                  gap: "12px",
                  marginBottom: "16px"
                }}>
                  <div className="profile-detail-card" style={{ background: "var(--bg-card, #ffffff)", border: "1.5px solid #cbd5e1", borderRadius: "14px", padding: "14px 16px", boxShadow: "0 4px 14px rgba(15, 23, 42, 0.04)" }}>
                    <div style={{ fontSize: "11px", fontWeight: "800", color: "#1D56E0", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "4px" }}>
                      🩺 Chief Concern / Problem
                    </div>
                    <div style={{ fontSize: "14.5px", fontWeight: "800", color: "var(--heading, #0f172a)" }}>
                      {patientProfile?.firstVisitReason || patientProfile?.reasonForVisit || patientProfile?.lastDiagnosis || "Physiotherapy Rehabilitation"}
                    </div>
                  </div>

                  <div className="profile-detail-card" style={{ background: "var(--bg-card, #ffffff)", border: "1.5px solid #cbd5e1", borderRadius: "14px", padding: "14px 16px", boxShadow: "0 4px 14px rgba(15, 23, 42, 0.04)" }}>
                    <div style={{ fontSize: "11px", fontWeight: "800", color: "#1D56E0", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "4px" }}>
                      📍 Clinic / Home Address
                    </div>
                    <div style={{ fontSize: "14px", fontWeight: "800", color: "var(--heading, #0f172a)", marginBottom: "6px" }}>
                      {patientProfile?.address || "Vindhyachal, Mirzapur"}
                    </div>
                    <a
                      href={CLINIC_SHARE_URL}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: "block",
                        background: "#EFF6FF",
                        border: "1px solid #93C5FD",
                        borderRadius: "8px",
                        padding: "7px 10px",
                        color: "#1D56E0",
                        fontSize: "11.5px",
                        fontWeight: "800",
                        textDecoration: "none",
                        lineHeight: "1.35"
                      }}
                    >
                      🏥 Vindhy Clinic: Atal Chauraha (Amravati), Vindhyachal, Mirzapur ↗
                    </a>
                    <div style={{ fontSize: "10.5px", color: "#047857", fontWeight: "700", marginTop: "4px" }}>
                      👆 Click address above to open and see exact location on Google Maps
                    </div>
                  </div>

                  <div className="profile-detail-card" style={{ background: "var(--bg-card, #ffffff)", border: "1.5px solid #cbd5e1", borderRadius: "14px", padding: "14px 16px", boxShadow: "0 4px 14px rgba(15, 23, 42, 0.04)" }}>
                    <div style={{ fontSize: "11px", fontWeight: "800", color: "#1D56E0", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "4px" }}>
                      📱 Alternate Mobile
                    </div>
                    <div style={{ fontSize: "14.5px", fontWeight: "800", color: "var(--heading, #0f172a)" }}>
                      {patientProfile?.altPhone ? `+91 ${patientProfile.altPhone}` : "Not provided"}
                    </div>
                  </div>

                  <div className="profile-detail-card" style={{ background: "var(--bg-card, #ffffff)", border: "1.5px solid #cbd5e1", borderRadius: "14px", padding: "14px 16px", boxShadow: "0 4px 14px rgba(15, 23, 42, 0.04)" }}>
                    <div style={{ fontSize: "11px", fontWeight: "800", color: "#1D56E0", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "4px" }}>
                      📅 Registration Date
                    </div>
                    <div style={{ fontSize: "14.5px", fontWeight: "800", color: "var(--heading, #0f172a)" }}>
                      {cleanDateOnly(patientProfile?.registrationDate)}
                    </div>
                  </div>
                </div>

                {/* 3. UNIVERSAL PASSWORD INFORMATION CARD */}
                <div className="security-card credentials-info-box" style={{ borderRadius: "16px", border: "1.5px solid #cbd5e1", padding: "18px 20px", marginBottom: "16px", background: "var(--bg-card, #ffffff)", boxShadow: "0 4px 14px rgba(15, 23, 42, 0.04)" }}>
                  <div className="pin-head">
                    <div className="pin-title-row">
                      <span className="pin-icon">🔑</span>
                      <div>
                        <h3 style={{ margin: "0 0 4px 0", fontSize: "16px", fontWeight: "900", color: "var(--heading)" }}>Clinic Login Credentials</h3>
                        <p style={{ margin: 0, fontSize: "13px", color: "var(--text-secondary)" }}>
                          Your account was enrolled at Vindhy Physiotherapy & Rehab Center by Dr. Satyam Vishwakarma.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "10px", marginTop: "14px" }}>
                    <div style={{ background: "#EFF6FF", padding: "11px 14px", borderRadius: "12px", border: "1.5px solid #BFDBFE" }}>
                      <label style={{ fontSize: "11px", color: "#1E40AF", fontWeight: "800", display: "block", marginBottom: "2px" }}>LOGIN ID</label>
                      <strong style={{ color: "#1D56E0", fontSize: "14px" }}>+91 {patientProfile?.phone || ""} <small style={{ color: "var(--text-muted)", fontWeight: "normal" }}>({patientProfile?.patientId || "VPR"})</small></strong>
                    </div>
                    <div style={{ background: "rgba(22, 163, 74, 0.06)", padding: "11px 14px", borderRadius: "12px", border: "1.5px solid rgba(22, 163, 74, 0.25)" }}>
                      <label style={{ fontSize: "11px", color: "#15803d", fontWeight: "800", display: "block", marginBottom: "2px" }}>INITIAL DEFAULT PASSWORD</label>
                      <strong style={{ fontFamily: "monospace", letterSpacing: "1px", color: "#16a34a", fontSize: "14px" }}>vindhy</strong>
                    </div>
                  </div>

                  <div className="pin-security-tips" style={{ marginTop: "14px" }}>
                    <span>🛡️ Security Tip:</span>
                    <p>
                      The initial default password for all patients is <strong>vindhy</strong>. You can change your password below to your own private password anytime. If you ever forget it, the doctor can reset it back to default for you at the clinic.
                    </p>
                  </div>
                </div>

                {/* 4. CHANGE PASSWORD FORM */}
                <div className="security-card" style={{ borderRadius: "16px", border: "1.5px solid #cbd5e1", padding: "18px 20px", background: "var(--bg-card, #ffffff)", boxShadow: "0 4px 14px rgba(15, 23, 42, 0.04)" }}>
                  <h3 style={{ margin: "0 0 6px 0", fontSize: "16px", fontWeight: "900", color: "var(--heading)" }}>Change Your Password</h3>
                  <p className="card-subtext" style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "14px" }}>
                    Enter your current password (enter <strong>vindhy</strong> if this is your first time) and choose a new password.
                  </p>

                  {changePassMsg.text && (
                    <div className={`patient-alert ${changePassMsg.isError ? "error" : "success"}`}>
                      {changePassMsg.text}
                    </div>
                  )}

                  <form onSubmit={handleChangePassword} className="patient-login-form">
                    <label>
                      Current Password
                      <input
                        type="password"
                        required
                        placeholder="Enter current password (default: vindhy)"
                        value={changePassForm.currentPassword}
                        onChange={(e) => setChangePassForm({ ...changePassForm, currentPassword: e.target.value })}
                      />
                    </label>

                    <div className="form-row-double">
                      <label>
                        New Password
                        <input
                          type="password"
                          required
                          minLength={4}
                          placeholder="Minimum 4 characters"
                          value={changePassForm.newPassword}
                          onChange={(e) => setChangePassForm({ ...changePassForm, newPassword: e.target.value })}
                        />
                      </label>

                      <label>
                        Confirm New Password
                        <input
                          type="password"
                          required
                          minLength={4}
                          placeholder="Re-enter new password"
                          value={changePassForm.confirmPassword}
                          onChange={(e) => setChangePassForm({ ...changePassForm, confirmPassword: e.target.value })}
                        />
                      </label>
                    </div>

                    <button type="submit" className="patient-primary-btn" disabled={loading} style={{ alignSelf: "flex-start", minWidth: "180px", marginTop: "8px" }}>
                      {loading ? "Updating..." : "Update Password"}
                    </button>
                  </form>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Digital Receipt Preview Modal */}
      {
        previewReceipt && (
          <div className="patient-submodal-overlay" onClick={() => setPreviewReceipt(null)}>
            <div className="receipt-preview-dialog" onClick={(e) => e.stopPropagation()}>
              <div className="preview-dialog-head">
                <h3>Official Clinic Receipt Slip</h3>
                <button className="submodal-close" onClick={() => setPreviewReceipt(null)}>✕</button>
              </div>

              <div className="digital-slip-sheet">
                <div className="slip-top-bar">
                  <div>
                    <h4>VINDHY PHYSIOTHERAPY &amp; REHAB CENTER</h4>
                    <p>Atal Chauraha (Amravati), Vindhyachal, Mirzapur (U.P.)</p>
                    <p>Phone: +91 9793093316 | WhatsApp: +91 9793093316</p>
                  </div>
                  <div className="slip-doctor-right">
                    <strong>DR. SATYAM VISHWAKARMA</strong>
                    <p>Consultant Physiotherapist (D.P.T., B.P.T.)</p>
                    <small style={{ color: "#0284c7", fontWeight: "700" }}>Reg. No: PHY/11123</small>
                  </div>
                </div>

                <div className="slip-meta-grid">
                  <div>
                    <span className="lbl">Patient Name:</span>
                    <strong>{previewReceipt.patient?.name}</strong>
                  </div>
                  <div>
                    <span className="lbl">Patient ID:</span>
                    <strong>{previewReceipt.patient?.patientId}</strong>
                  </div>
                  <div>
                    <span className="lbl">Receipt No:</span>
                    <strong>{previewReceipt.receiptNumber}</strong>
                  </div>
                  <div>
                    <span className="lbl">Date:</span>
                    <strong>{cleanDateOnly(previewReceipt.receiptDate)}</strong>
                  </div>
                </div>

                <div className="slip-treatment-details">
                  <p><strong>Clinical Reason:</strong> {previewReceipt.visit?.reason || "Physiotherapy & Rehabilitation"}</p>
                  <p><strong>Diagnosis:</strong> {previewReceipt.visit?.diagnosis || "Under Evaluation"}</p>
                  <p><strong>Complaint:</strong> {previewReceipt.visit?.complaint || "None logged"}</p>
                  <p><strong>Treatment Done:</strong> {previewReceipt.visit?.treatmentNotes || "Physical assessment & therapy"}</p>
                  <p><strong>Next Follow-Up:</strong> {previewReceipt.visit?.followUpDate ? cleanDateOnly(previewReceipt.visit.followUpDate) : "As advised / SOS"}</p>
                </div>

                <div className="slip-fee-box">
                  <span>Session Fee & Settlement:</span>
                  {(() => {
                    const amt = cleanFeeAmount(previewReceipt.fee, "500");
                    const isPrepaid = amt === "0" || String(previewReceipt.fee || "").toLowerCase().includes("pkg") || String(previewReceipt.fee || "").toLowerCase().includes("package");
                    return (
                      <strong style={{ color: isPrepaid ? "#0284c7" : "#059669" }}>
                        {isPrepaid ? "₹0 (Prepaid in Active Package)" : `₹${amt} (${previewReceipt.paymentMode || "Paid via Cash / UPI"})`}
                      </strong>
                    );
                  })()}
                </div>

                <div className="slip-footer">
                  <small>Thank you for choosing Vindhy Physiotherapy &amp; Rehab Center</small>
                  <div className="slip-doc-sign" style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                    <img src="/signature.png" alt="Doctor Signature" style={{ height: "32px", width: "auto", objectFit: "contain", marginBottom: "2px" }} />
                    <div className="sign-line" style={{ width: "140px" }}></div>
                    <strong>Authorized Signatory</strong>
                    <span>Dr. Satyam Vishwakarma (D.P.T., B.P.T.)</span>
                    <span style={{ fontSize: "10.5px", color: "#0284c7", fontWeight: "700" }}>Reg. No: PHY/11123</span>
                  </div>
                </div>
              </div>

              <div className="preview-dialog-actions" style={{ display: "flex", gap: "10px", width: "100%", marginTop: "16px" }}>
                <button
                  className="patient-primary-btn"
                  style={{
                    flex: 1,
                    minHeight: "44px",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    padding: "10px 16px",
                    fontSize: "13.5px",
                    fontWeight: "700",
                    borderRadius: "8px",
                    background: "linear-gradient(135deg, #059669, #10b981)",
                    color: "#ffffff",
                    border: "none",
                    cursor: "pointer",
                    boxShadow: "0 2px 6px rgba(16, 185, 129, 0.25)"
                  }}
                  onClick={() => downloadReceiptPDF(previewReceipt)}
                >
                  📥 Download Official PDF File
                </button>
                <button
                  className="patient-secondary-btn"
                  style={{
                    flex: 1,
                    minHeight: "44px",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    padding: "10px 16px",
                    fontSize: "13.5px",
                    fontWeight: "700",
                    borderRadius: "8px",
                    background: "linear-gradient(135deg, #0284c7, #0369a1)",
                    color: "#ffffff",
                    border: "none",
                    cursor: "pointer",
                    boxShadow: "0 2px 6px rgba(2, 132, 199, 0.25)"
                  }}
                  onClick={() => setPreviewReceipt(null)}
                >
                  ✕ Close Preview
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* ================================================================= */}
      {/* FIXED 4-ITEM MOBILE BOTTOM NAVIGATION */}
      {/* ================================================================= */}
      {
        !isAwaitingConsultation && (
          <nav className="mobile-bottom-nav-4" aria-label="Mobile Bottom Navigation">
            <button
              className={`nav-item-4 ${activeTab === "dashboard" && !showMoreSheet ? "active" : ""}`}
              onClick={() => { setActiveTab("dashboard"); setShowMoreSheet(false); }}
            >
              <span className="nav-icon-4">🏠</span>
              <span className="nav-label-4">Home</span>
            </button>

            <button
              className={`nav-item-4 ${activeTab === "appointments" && !showMoreSheet ? "active" : ""}`}
              onClick={() => { setActiveTab("appointments"); setShowMoreSheet(false); }}
            >
              <span className="nav-icon-4">📅</span>
              <span className="nav-label-4">Appointments</span>
              {pendingAppointmentsCount > 0 && (
                <span className="bottom-nav-badge">{pendingAppointmentsCount}</span>
              )}
            </button>

            <button
              className={`nav-item-4 ${activeTab === "visits" && !showMoreSheet ? "active" : ""}`}
              onClick={() => selectTab("visits")}
            >
              <span className="nav-icon-4">🗓️</span>
              <span className="nav-label-4">Calendar</span>
            </button>

            <button
              className={`nav-item-4 ${showMoreSheet ? "active" : ""}`}
              onClick={toggleMoreSheet}
            >
              <span className="nav-icon-4">☰</span>
              <span className="nav-label-4">More</span>
            </button>
          </nav>
        )
      }

      {/* ================================================================= */}
      {/* "MORE" SECONDARY ESSENTIAL FEATURES SHEET */}
      {/* ================================================================= */}
      {
        showMoreSheet && (
          <div className="app-more-sheet-overlay" onClick={() => setShowMoreSheet(false)}>
            <div className="app-more-sheet app-more-sheet-clean" onClick={(e) => e.stopPropagation()}>
              <div className="more-sheet-handle"></div>
              <div className="more-sheet-head more-sheet-head-clean">
                <div>
                  <h3>Clinic Tools &amp; Account</h3>
                  <p className="more-sheet-sub">Vindhy Physiotherapy &amp; Rehab Center</p>
                </div>
                <button className="more-sheet-close" onClick={() => setShowMoreSheet(false)}>✕</button>
              </div>

              <div className="more-sheet-list">
                <button
                  className="more-sheet-item"
                  onClick={() => selectTab("treatment")}
                >
                  <span className="more-item-icon blue">📋</span>
                  <div className="more-item-text">
                    <strong>Treatment Plan &amp; Clinical Diagnosis</strong>
                  </div>
                  <span className="more-arrow">›</span>
                </button>

                <button
                  className="more-sheet-item"
                  onClick={() => selectTab("security")}
                >
                  <span className="more-item-icon purple">🔐</span>
                  <div className="more-item-text">
                    <strong>Recovery PIN &amp; Password Settings</strong>
                  </div>
                  <span className="more-arrow">›</span>
                </button>

                <button
                  className="more-sheet-item"
                  onClick={() => { setShowMoreSheet(false); openContact(); }}
                >
                  <span className="more-item-icon green-phone">📞</span>
                  <div className="more-item-text">
                    <strong>Contact Clinic &amp; Doctor</strong>
                  </div>
                  <span className="more-arrow">›</span>
                </button>

                <button
                  type="button"
                  className="more-sheet-item exit-clinic-highlight-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMoreSheet(false);
                    try {
                      localStorage.setItem("active_portal", "closed");
                      sessionStorage.removeItem("vindhy_patient_active_tab");
                      if (window.location.hash === "#patient") {
                        history.replaceState(null, "", window.location.pathname);
                      }
                    } catch (err) { }
                    if (onClose) onClose();
                  }}
                >
                  <span className="more-item-icon indigo">🌐</span>
                  <div className="more-item-text">
                    <strong>Exit to Clinic Website</strong>
                  </div>
                  <span className="more-arrow">›</span>
                </button>

                {/* Styled Dedicated Logout Button */}
                <button
                  type="button"
                  className="more-sheet-logout-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMoreSheet(false);
                    handleLogout();
                  }}
                >
                  <span className="logout-icon">🔒</span>
                  <span>Logout Patient Session</span>
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* ================================================================= */}
      {/* PATIENT CLINICAL NOTIFICATIONS MODAL (MOBILE & DESKTOP) */}
      {/* ================================================================= */}
      {
        showNotifDropdown && (
          <div className="patient-submodal-overlay" style={{ zIndex: 10010 }} onClick={() => setShowNotifDropdown(false)}>
            <div
              className="patient-submodal-card"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: "440px", width: "95%", maxHeight: "82vh", display: "flex", flexDirection: "column", borderRadius: "18px" }}
            >
              <div className="submodal-head" style={{ borderBottom: "1.5px solid #e2e8f0", paddingBottom: "10px", marginBottom: "10px" }}>
                <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: "6px", color: "#0f172a" }}>
                  <span>🔔</span>
                  <span>Clinic Notifications</span>
                </h3>
                <button type="button" className="submodal-close" onClick={() => setShowNotifDropdown(false)} aria-label="Close notifications">✕</button>
              </div>
              <div style={{ overflowY: "auto", flex: 1, paddingRight: "2px" }}>
                {notificationsList.length === 0 ? (
                  <div style={{ padding: "24px 14px", textAlign: "center", color: "#64748b", fontSize: "13px", background: "#f8fafc", borderRadius: "12px", border: "1px dashed #cbd5e1" }}>
                    <span style={{ fontSize: "24px" }}>🎉</span>
                    <p style={{ margin: "6px 0 0 0", fontWeight: "700" }}>No notifications right now. You are all up to date!</p>
                  </div>
                ) : (
                  notificationsList.map((notif) => (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => {
                        if (notif.actionTab) setActiveTab(notif.actionTab);
                        setShowNotifDropdown(false);
                      }}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "11px 13px",
                        borderRadius: "12px",
                        marginBottom: "8px",
                        background: notif.type === "rejected"
                          ? "#fef2f2"
                          : notif.type === "approved"
                            ? "#f0fdf4"
                            : notif.type === "followup"
                              ? "#eff6ff"
                              : "#f8fafc",
                        border: notif.type === "rejected"
                          ? "1.5px solid #fca5a5"
                          : notif.type === "approved"
                            ? "1.5px solid #86efac"
                            : notif.type === "followup"
                              ? "1.5px solid #93c5fd"
                              : "1px solid #e2e8f0",
                        cursor: "pointer"
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                        <span>{notif.icon}</span>
                        <strong style={{
                          fontSize: "13px",
                          color: notif.type === "rejected"
                            ? "#b91c1c"
                            : notif.type === "approved"
                              ? "#15803d"
                              : notif.type === "followup"
                                ? "#1e40af"
                                : "#0f172a"
                        }}>
                          {notif.title}
                        </strong>
                      </div>
                      <p style={{ margin: 0, fontSize: "12.5px", color: "#334155", lineHeight: "1.45" }}>
                        {notif.message}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )
      }

      {/* ================================================================= */}
      {/* OPTIONAL WHATSAPP SEND PROMPT AFTER CONFIRMING VISIT REQUEST */}
      {/* ================================================================= */}
      {
        submittedApptWaPrompt && (
          <div className="patient-submodal-overlay" style={{ zIndex: 10015 }} onClick={() => setSubmittedApptWaPrompt(null)}>
            <div
              className="patient-submodal-card"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: "430px", width: "94%", borderRadius: "20px", border: "2px solid #2E6CF6", padding: "18px 20px" }}
            >
              <div className="submodal-head" style={{ borderBottom: "1.5px solid #e2e8f0", paddingBottom: "10px", marginBottom: "12px" }}>
                <h3 style={{ margin: 0, fontSize: "16.5px", fontWeight: "900", color: "#0f172a" }}>
                  ✅ Appointment Request Sent!
                </h3>
                <button
                  type="button"
                  className="submodal-close"
                  onClick={() => setSubmittedApptWaPrompt(null)}
                  aria-label="Close"
                  style={{ background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "8px", width: "32px", height: "32px", fontWeight: "900", cursor: "pointer", color: "#0f172a" }}
                >
                  ✕
                </button>
              </div>
              <div style={{ background: "#f8fafc", border: "1.5px solid #cbd5e1", borderRadius: "12px", padding: "12px 14px", marginBottom: "14px", fontSize: "13px", color: "#1e293b", lineHeight: 1.5 }}>
                <div><strong>📅 Date:</strong> {submittedApptWaPrompt.date}</div>
                <div><strong>⏰ Time Slot:</strong> {submittedApptWaPrompt.time}</div>
                <div><strong>🎯 Reason:</strong> {submittedApptWaPrompt.reason}</div>
                <div style={{ marginTop: "6px", color: "#b45309", fontWeight: "800" }}>⏳ Status: Pending Doctor Confirmation</div>
              </div>
              <p style={{ margin: "0 0 14px 0", fontSize: "12.5px", color: "#475569", lineHeight: 1.45 }}>
                Would you like to send this appointment message directly to Dr. Satyam Vishwakarma on WhatsApp, or tap <strong>✕</strong> to close?
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <a
                  href={`https://api.whatsapp.com/send?phone=919793093316&text=${encodeURIComponent(
                    `Namaste Dr. Satyam Vishwakarma ji 🙏\n\nI have requested a follow-up physiotherapy appointment via Patient Portal:\n👤 *Patient:* ${patientProfile?.name || "Patient"} (${patientProfile?.patientId || "VPR"})\n📅 *Date:* ${submittedApptWaPrompt.date}\n⏰ *Time Slot:* ${submittedApptWaPrompt.time}\n🎯 *Focus:* ${submittedApptWaPrompt.reason}\n\nKindly confirm my slot. Thank you!`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setSubmittedApptWaPrompt(null)}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    background: "linear-gradient(135deg, #16a34a, #15803d)",
                    color: "#ffffff",
                    borderRadius: "12px",
                    padding: "13px 16px",
                    fontSize: "14px",
                    fontWeight: "800",
                    textDecoration: "none",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    boxShadow: "0 4px 12px rgba(22, 163, 74, 0.3)"
                  }}
                >
                  <span>💬 Send Appointment Message to Doctor on WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={() => setSubmittedApptWaPrompt(null)}
                  style={{
                    width: "100%",
                    background: "#f1f5f9",
                    color: "#334155",
                    border: "1px solid #cbd5e1",
                    borderRadius: "10px",
                    padding: "10px 14px",
                    fontSize: "13px",
                    fontWeight: "700",
                    cursor: "pointer"
                  }}
                >
                  Close (Don't Send on WhatsApp)
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* ================================================================= */}
      {/* QUICK CONTACT CLINIC & LOCATION MODAL */}
      {/* ================================================================= */}
      {
        showContactModal && (
          <div className="patient-submodal-overlay" onClick={() => setShowContactModal(false)}>
            <div className="patient-submodal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "520px", width: "100%", maxHeight: "90vh", overflowY: "auto" }}>
              <div className="submodal-head">
                <h3>📍 Clinic Location &amp; Contact</h3>
                <button className="submodal-close" onClick={() => setShowContactModal(false)}>✕</button>
              </div>

              <div style={{ margin: "10px 0 14px 0", background: "linear-gradient(135deg, rgba(2, 132, 199, 0.08), rgba(16, 185, 129, 0.08))", border: "1.5px solid #0284c7", borderRadius: "12px", padding: "14px" }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", marginBottom: "10px" }}>
                  <span style={{ fontSize: "24px" }}>🏥</span>
                  <div>
                    <strong style={{ fontSize: "15px", color: "var(--text, #0f172a)", display: "block" }}>
                      Vindhy Physiotherapy &amp; Rehab Center
                    </strong>
                    <span style={{ fontSize: "12.5px", color: "#0284c7", fontWeight: "700", display: "block", marginTop: "2px" }}>
                      Dr. Satyam Vishwakarma (D.P.T., B.P.T.)
                    </span>
                  </div>
                </div>

                {/* Clickable Google Maps Address Link */}
                <a
                  href={CLINIC_SHARE_URL}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: "block",
                    background: "#ffffff",
                    border: "2px solid #0284c7",
                    borderRadius: "10px",
                    padding: "10px 14px",
                    color: "#0369a1",
                    textDecoration: "none",
                    fontWeight: "700",
                    fontSize: "13px",
                    lineHeight: "1.45",
                    boxShadow: "0 2px 8px rgba(2, 132, 199, 0.15)",
                    transition: "all 0.2s ease"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                    <span>📍 Atal Chauraha (Amravati), Vindhyachal, Mirzapur, Uttar Pradesh 231001</span>
                    <span style={{ fontSize: "16px", color: "#0284c7" }}>↗</span>
                  </div>
                </a>

                {/* Explicit Text Instruction */}
                <div style={{ marginTop: "6px", fontSize: "12px", color: "#047857", fontWeight: "700", textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: "5px" }}>
                  <span>👆</span>
                  <span>Click address above to open and see exact location on Google Maps</span>
                </div>

                {/* Another Interactive Road Map (OpenStreetMap Leaflet Map) */}
                <div style={{ marginTop: "12px", borderRadius: "10px", overflow: "hidden", border: "1.5px solid #cbd5e1" }}>
                  <div style={{ padding: "6px 10px", background: "#f1f5f9", fontSize: "11.5px", fontWeight: "700", color: "#334155", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span>🗺️ Interactive Clinic Navigation Map</span>
                    <span style={{ color: "#0284c7", fontSize: "10.5px" }}>Vindhyachal - Mirzapur</span>
                  </div>
                  <ClinicLeafletMap height="180px" autoOpenPopup={true} />
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <a
                  href={`https://wa.me/919793093316?text=Hello%20Dr.%20Satyam,%20I%20am%20${encodeURIComponent(patientProfile?.name || "Patient")}%20(ID:%20${patientProfile?.patientId || "VPR"}).%20I%20have%20an%20inquiry%20regarding%20my%20physiotherapy.`}
                  target="_blank"
                  rel="noreferrer"
                  className="patient-primary-btn"
                  style={{ background: "#25D366", color: "#fff", textDecoration: "none", textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", padding: "10px" }}
                >
                  <span>💬</span>
                  <span>Message Doctor on WhatsApp (+91 9793093316)</span>
                </a>
                <a
                  href="tel:+919793093316"
                  className="patient-secondary-btn"
                  style={{ textDecoration: "none", textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", padding: "10px" }}
                >
                  <span>📞</span>
                  <span>Call Clinic Reception (+91 9793093316)</span>
                </a>
              </div>
            </div>
          </div>
        )
      }
    </div >
  );
}
