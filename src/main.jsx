import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import DoctorPortal from "./DoctorPortal";
import PatientPortal from "./PatientPortal";
import ErrorBoundary from "./ErrorBoundary";
import { api, fastCloudSync, isDoctorSessionValid, getPublicReviewsLocal, getReviewDeviceLock, syncPublicReviewsFromCloud, submitPublicReview, updatePublicReviewName, getOrCreateAutoReviewerIdentity } from "./apiService";
import { useTheme } from "./useTheme";
import ThemeToggle from "./ThemeToggle";
import AppUpdateNotifier, { isRunningInInstalledApp } from "./AppUpdateNotifier";
import ClinicLeafletMap, { CLINIC_SHARE_URL, CLINIC_EXACT_LOCATION } from "./ClinicLeafletMap";
import { EXERCISE_CATEGORIES } from "./exerciseLibraryData";
import ExerciseSessionModal from "./ExerciseSessionModal";
import RefreshCircleIcon from "./RefreshCircleIcon";

const phonePrimary = "9793093316";
const phoneWhatsApp = "9793093316";
const clinicAddress = "Vindhy Physiotherapy & Rehab Center, Atal Chauraha (Amravati), Vindhyachal, Mirzapur, Uttar Pradesh 231001";

const navItems = [
  ["Home", "#home"],
  ["Clinical Services", "#treatments"],
  ["Body Map", "#body-map"],
  ["Book Free", "#consultation"],
  ["Reviews", "#reviews"],
  ["Contact & Map", "#contact"]
];

function SvgIcon({ name, size = 18, className = "" }) {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", className, "aria-hidden": "true" };
  switch (name) {
    case "refresh":
      return <svg {...p}><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" /><path d="M16 16h5v5" /></svg>;
    case "menu":
      return <svg {...p}><line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="20" y2="18" /></svg>;
    case "user":
      return <svg {...p}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>;
    case "lock":
      return <svg {...p}><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>;
    case "home":
      return <svg {...p}><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>;
    case "activity":
      return <svg {...p}><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>;
    case "star":
      return <svg {...p}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>;
    case "grid":
      return <svg {...p}><rect width="7" height="7" x="3" y="3" rx="1.5" /><rect width="7" height="7" x="14" y="3" rx="1.5" /><rect width="7" height="7" x="14" y="14" rx="1.5" /><rect width="7" height="7" x="3" y="14" rx="1.5" /></svg>;
    case "pin":
      return <svg {...p}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></svg>;
    case "check":
      return <svg {...p}><polyline points="20 6 9 17 4 12" /></svg>;
    case "card":
      return <svg {...p}><rect width="20" height="14" x="2" y="5" rx="2" /><line x1="2" y1="10" x2="22" y2="10" /></svg>;
    case "exercise":
      return <svg {...p} strokeWidth="2.2"><path d="M6 7v10" /><path d="M18 7v10" /><path d="M3 9v6" /><path d="M21 9v6" /><path d="M6 12h12" /></svg>;
    case "download":
      return <svg {...p} strokeWidth="2.3"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>;
    case "phone":
      return <svg {...p}><rect width="14" height="20" x="5" y="2" rx="2" ry="2" /><line x1="12" y1="18" x2="12.01" y2="18" /></svg>;
    default:
      return null;
  }
}

const stats = [
  ["DPT, BPT", "Clinical Diagnostics & Therapeutics"],
  ["CCYP BHU", "Yoga & Movement Biomechanics"],
  ["Neuro + Sports", "Advanced Clinical Protocols"]
];

const treatments = [
  [
    "spine",
    "Spine & Back Pain",
    "Slip disc, sciatica, cervical spondylosis, postural correction, spinal decompression, and chronic ache relief.",
    "/back.jpg",
    "Most Requested"
  ],
  [
    "cup",
    "Cup Therapy / Cupping",
    "Deep myofascial decompression, micro-circulation boost, localized pain release, and muscle toxin clearance.",
    "/cupping.png",
    "Specialized"
  ],
  [
    "paralysis",
    "Neuro & Paralysis Rehab",
    "Stroke & hemiplegia recovery, Parkinson's, ataxia, spasticity control, balance retraining, and functional mobility.",
    "/stroke.jpg",
    "Neuro Care"
  ],
  [
    "child",
    "CP (Child) Therapy",
    "Cerebral palsy neuro-developmental therapy, pediatric motor milestone training, and posture support.",
    "/cp-child.png",
    "Pediatric"
  ]
];

const bodyProblems = [
  ["neck", "Neck & Cervical", "Cervical spondylosis, tech neck, headaches, arm numbness", "01", "/neck.jpg"],
  ["shoulder", "Shoulder & Rotator Cuff", "Frozen shoulder, rotator cuff tear, bursitis, impingement", "02", "/shoulder.jpg"],
  ["elbow", "Elbow & Forearm", "Tennis elbow, golfer's elbow, tendon strain, grip weakness", "03", "/elbow.jpg"],
  ["hand", "Wrist & Hand", "Carpal tunnel, tendonitis, post-fracture stiffness", "04", "/hand.jpg"],
  ["upperback", "Upper Back & Thoracic", "Thoracic stiffness, posture fatigue, rib strain", "05", "/back.jpg"],
  ["lowerback", "Lower Back & Sciatica", "L4-L5 disc bulge, slip disc, severe muscle spasms, sciatica", "06", "/lowerback.jpg"],
  ["hip", "Hip & Pelvis", "Hip arthritis, bursitis, gait imbalance, mobility loss", "07", "/hip.jpg"],
  ["knee", "Knee & ACL", "ACL rehab, meniscus tear, osteoarthritis, patella tracking", "08", "/knee.jpg"],
  ["ankle", "Ankle & Foot", "Ankle sprain, plantar fasciitis, heel pain, Achilles strain", "09", "/ankle.jpg"],
  ["trauma", "Sports Trauma", "Acute muscle tears, ligament overload, performance recovery", "10", "/trauma.jpg"],
  ["stroke", "Paralysis & Neuro Care", "Neuro-muscular retraining, gait therapy, functional recovery", "11", "/stroke.jpg"],
  ["postop", "Post-Surgery Recovery", "Knee & hip replacement, fracture rehab, mobility restoration", "12", "/postop.jpg"]
];

const programs = [
  ["Clinical Assessment", "In-depth diagnostic movement screen, pain history, joint biomechanics, and recovery mapping."],
  ["Personalized Therapy", "A staged rehabilitation blueprint progressing from acute pain relief to strength, mobility, and confidence."],
  ["Recovery & Progress", "Targeted corrective exercises, ergonomic posture strategy, and home exercise routines to prevent relapse."]
];

const timeline = [
  ["Clinical Foundation & Training", "Advanced diagnostic expertise and clinical therapeutics strengthened through DPT & BPT degrees."],
  ["BHU CCYP Depth", "Combining evidence-based physiotherapy with CCYP depth from Banaras Hindu University for holistic recovery."],
  ["Specialized Clinical Focus", "Tailored treatment tracks for spine care, cupping therapy, neuro & paralysis rehab, and pediatric care."],
  ["Patient-Centered Results", "Serving patients across Vindhyachal, Mirzapur, and Eastern U.P. with compassionate, evidence-based care."]
];

const testimonials = [];

function ClinicLogo() {
  return (
    <div className="clinic-logo-wrap">
      <img
        src="/vindhy-logo.png"
        alt="Vindhy Physiotherapy & Rehab Center"
        className="clinic-logo-img"
        loading="eager"
      />
    </div>
  );
}

function LineIcon({ type = "runner" }) {
  return (
    <svg className="line-icon" viewBox="0 0 64 64" aria-hidden="true">
      {type === "spine" && <><path d="M32 8c8 7 8 14 1 21 8 5 10 14 0 27" /><path d="M23 14h14M22 24h16M25 34h18M24 44h15M27 54h10" /></>}
      {type === "cup" && <><path d="M18 20a14 14 0 0 1 28 0v18a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V20z" /><circle cx="32" cy="12" r="4" /><path d="M22 42v6M42 42v6M26 28h12M28 34h8" /></>}
      {type === "runner" && <><circle cx="40" cy="12" r="5" /><path d="M34 22l-10 12 13 5 7 14" /><path d="M29 38L17 53M39 25l10 8 8-3M28 22l-10 2" /></>}
      {type === "neuro" && <><path d="M31 12c-10 0-18 7-18 17 0 8 5 14 13 16v7h12v-7c8-2 13-8 13-16 0-10-9-17-20-17Z" /><path d="M24 29c3-5 10-5 14 0M22 38c5 4 14 4 19 0M31 12v36" /></>}
      {type === "paralysis" && <><circle cx="32" cy="14" r="6" /><path d="M22 30h20M32 20v24M24 44l-6 12M40 44l6 12M20 34l-6 8M44 34l6 8" /></>}
      {type === "stroke" && <><circle cx="22" cy="18" r="7" /><path d="M28 25l11 10 8-4M31 33l-6 16M24 49h18M14 34h13" /></>}
      {type === "child" && <><circle cx="24" cy="16" r="5" /><circle cx="42" cy="20" r="4" /><path d="M24 21v16M18 27h12M20 37l-4 13M28 37l4 13M42 24v12M38 29h8M39 36l-3 10M45 36l3 10" /></>}
      {type === "postop" && <><path d="M18 48h28M32 14v34M22 24h20M24 34h16" /><path d="M14 14h36v10H14z" /></>}
      {type === "neck" && <><path d="M24 12h16l-3 18 7 16H20l7-16-3-18Z" /><path d="M25 23h14M23 46h18" /></>}
      {type === "shoulder" && <><circle cx="23" cy="22" r="8" /><path d="M31 23c10 2 17 8 20 19M17 30c-5 6-7 12-7 20" /></>}
      {type === "elbow" && <><path d="M16 22h20l13 14" /><path d="M36 22c1 10-2 18-11 24" /><circle cx="38" cy="25" r="5" /></>}
      {type === "hand" && <><path d="M20 34V16M28 34V11M36 35V15M44 38V22" /><path d="M20 34c0 14 7 20 18 20 8 0 14-5 14-14V29" /></>}
      {type === "upperback" && <><path d="M24 12c-8 9-9 22-5 40M40 12c8 9 9 22 5 40" /><path d="M25 22h14M23 34h18M22 46h20" /></>}
      {type === "lowerback" && <><path d="M32 10c6 8 6 16 0 24 7 5 8 12 1 20" /><path d="M20 42c8-4 16-4 24 0M23 52h18" /></>}
      {type === "hip" && <><path d="M24 12c2 12 1 20-5 30" /><path d="M40 12c-2 12-1 20 5 30" /><circle cx="32" cy="34" r="9" /></>}
      {type === "knee" && <><path d="M25 10l14 18-5 26" /><path d="M21 29h23M26 54h18" /><circle cx="37" cy="30" r="5" /></>}
      {type === "ankle" && <><path d="M28 10v24l-8 14h28" /><path d="M28 34h14M20 48c5 6 14 7 28 4" /></>}
      {type === "trauma" && <><path d="M32 8l7 16 17 2-13 11 4 17-15-9-15 9 4-17L8 26l17-2 7-16Z" /></>}
    </svg>
  );
}

function CallIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '18px', height: '18px', marginRight: '6px', verticalAlign: 'middle' }}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: '20px', height: '20px', marginRight: '6px', verticalAlign: 'middle' }}>
      <path d="M12.031 0C5.399 0 0 5.399 0 12.031c0 2.115.553 4.18 1.603 5.998L.057 24l6.163-1.615a12.01 12.01 0 0 0 5.811 1.493h.005c6.632 0 12.031-5.399 12.031-12.031.001-3.214-1.25-6.234-3.523-8.508C18.271 1.25 15.245 0 12.031 0zm0 22.046h-.004a9.98 9.98 0 0 1-5.088-1.39l-.365-.217-3.778.991 1.008-3.684-.237-.378a9.986 9.986 0 0 1-1.533-5.337c0-5.514 4.486-10 10-10 2.671 0 5.183 1.04 7.073 2.93a9.94 9.94 0 0 1 2.926 7.073c0 5.515-4.486 10.002-10 10.002zm5.485-7.492c-.3-.15-1.777-.876-2.053-.976-.276-.1-.476-.15-.676.15-.2.3-.776.976-.951 1.176-.176.2-.351.225-.652.075-.3-.15-1.267-.467-2.414-1.489-.893-.796-1.496-1.78-1.671-2.08-.175-.3-.019-.463.132-.612.135-.135.301-.351.451-.526.151-.176.201-.301.301-.502.101-.2.05-.376-.025-.526-.075-.15-.677-1.63-.927-2.233-.244-.587-.492-.507-.677-.517l-.577-.01c-.2 0-.526.075-.802.376-.276.3-1.053 1.028-1.053 2.508s1.078 2.91 1.228 3.11c.15.201 2.122 3.24 5.141 4.544.718.31 1.279.495 1.716.634.721.23 1.377.197 1.895.12.578-.087 1.777-.727 2.028-1.43.251-.702.251-1.304.176-1.43-.075-.125-.276-.2-.577-.35z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: '18px', height: '18px', marginRight: '6px', verticalAlign: 'middle' }}>
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: '18px', height: '18px', marginRight: '6px', verticalAlign: 'middle' }}>
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function Header({ onOpenDoctorPortal, onOpenPatientPortal, onOpenExercisePortal, onOpenDownloadApp, themeProps }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isDark = true;

  useEffect(() => {
    const onOpenDrawer = () => setMobileMenuOpen(true);
    window.addEventListener("open-portal-menu", onOpenDrawer);
    return () => window.removeEventListener("open-portal-menu", onOpenDrawer);
  }, []);

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.classList.add("modal-open");
      document.documentElement.classList.add("modal-open");
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    } else {
      document.body.classList.remove("modal-open");
      document.documentElement.classList.remove("modal-open");
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    }
    return () => {
      document.body.classList.remove("modal-open");
      document.documentElement.classList.remove("modal-open");
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  const [quickSyncState, setQuickSyncState] = useState("idle"); // "idle" | "syncing" | "done"
  const [inInstalledApp, setInInstalledApp] = useState(() => isRunningInInstalledApp());

  useEffect(() => {
    const syncInstalledState = () => setInInstalledApp(isRunningInInstalledApp());
    syncInstalledState();
    window.addEventListener("appinstalled", syncInstalledState);
    window.addEventListener("vindhy-display-mode-check", syncInstalledState);
    const mq = window.matchMedia ? window.matchMedia("(display-mode: standalone)") : null;
    if (mq && mq.addEventListener) mq.addEventListener("change", syncInstalledState);
    return () => {
      window.removeEventListener("appinstalled", syncInstalledState);
      window.removeEventListener("vindhy-display-mode-check", syncInstalledState);
      if (mq && mq.removeEventListener) mq.removeEventListener("change", syncInstalledState);
    };
  }, []);

  const handleHeaderQuickRefresh = async () => {
    if (quickSyncState === "syncing") return;
    setQuickSyncState("syncing");
    try {
      window.dispatchEvent(new CustomEvent("check-app-update"));
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.getRegistration().then(r => r && r.update().catch(() => { })).catch(() => { });
      }
      await Promise.all([
        fastCloudSync().catch(() => { }),
        new Promise((resolve) => setTimeout(resolve, 480))
      ]);
      window.dispatchEvent(new CustomEvent("patient-records-updated"));
      window.dispatchEvent(new CustomEvent("vindhy-reviews-updated"));
      setQuickSyncState("done");
      setTimeout(() => setQuickSyncState("idle"), 2000);
    } catch (e) {
      setQuickSyncState("idle");
    }
  };

  const handleNavClick = () => {
    setMobileMenuOpen(false);
  };

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="#home" aria-label="Vindhy Physiotherapy & Rehab Center home" onClick={handleNavClick}>
            <ClinicLogo isDark={true} />
          </a>

          <nav className="desktop-nav" aria-label="Primary navigation">
            {navItems.map(([label, href]) => (
              <a href={href} key={href}>{label}</a>
            ))}
          </nav>

          <div className="header-actions-group">
            {inInstalledApp && (
              <button
                type="button"
                className={`header-rect-btn header-refresh-pill vindhy-refresh-btn ${quickSyncState === "syncing" ? "is-syncing" : ""} ${quickSyncState === "done" ? "is-refresh-done" : ""}`}
                onClick={handleHeaderQuickRefresh}
                disabled={quickSyncState === "syncing"}
                title="Fast Refresh & Check for App Updates"
              >
                <span className="portal-rect-icon">
                  <RefreshCircleIcon syncing={quickSyncState === "syncing"} done={quickSyncState === "done"} size={16} />
                </span>
                <span className="rect-btn-text">{quickSyncState === "syncing" ? "Syncing..." : quickSyncState === "done" ? "Synced!" : "Refresh"}</span>
              </button>
            )}

            <button
              type="button"
              className="header-rect-btn header-exercise-pill"
              onClick={() => { setMobileMenuOpen(false); onOpenExercisePortal(); }}
              title="Open Dedicated Exercise Library Portal (12 Categories • 48 Exercises)"
              aria-label="Open Exercise Library Portal"
            >
              <span className="portal-rect-icon"><SvgIcon name="exercise" size={18} /></span>
              <span className="ex-btn-text">Exercise</span>
            </button>
            <a
              className="header-cta desktop-only-cta"
              href="#consultation"
              onClick={() => window.dispatchEvent(new CustomEvent("highlight-assessment"))}
            >
              Book Consultation
            </a>

            <button
              className="mobile-menu-toggle-btn header-more-pill"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open menu & portals"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <span className="menu-icon-cross">✕</span>
              ) : (
                <SvgIcon name="menu" size={20} />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Menu outside header so backdrop-filter does not trap position:fixed */}
      {mobileMenuOpen && (
        <div className="mobile-drawer-overlay" onClick={() => setMobileMenuOpen(false)}>
          <div className="mobile-drawer-content" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-drawer-header">
              <ClinicLogo isDark={true} />
              <button
                className="mobile-drawer-close"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
              >
                ✕
              </button>
            </div>
            <div className="mobile-drawer-nav">
              {navItems.map(([label, href]) => (
                <a
                  href={href}
                  key={href}
                  className="mobile-drawer-link"
                  onClick={handleNavClick}
                >
                  {label}
                </a>
              ))}
            </div>
            <div className="mobile-drawer-actions">
              <button
                type="button"
                className="mobile-drawer-btn drawer-exercise-btn"
                onClick={() => { setMobileMenuOpen(false); onOpenExercisePortal(); }}
                title="Open Dedicated Exercise Library Portal"
              >
                <SvgIcon name="exercise" size={17} />
                <span>Exercise Library (12 Categories)</span>
              </button>
              <button
                className="mobile-drawer-btn patient-btn"
                onClick={() => { setMobileMenuOpen(false); onOpenPatientPortal(); }}
              >
                <SvgIcon name="user" size={17} />
                <span>Patient Portal</span>
              </button>
              <button
                className="mobile-drawer-btn doctor-btn"
                onClick={() => { setMobileMenuOpen(false); onOpenDoctorPortal(); }}
              >
                <SvgIcon name="lock" size={17} />
                <span>Doctor Portal</span>
              </button>
              <button
                className="mobile-drawer-btn download-btn android-download-btn"
                onClick={() => { setMobileMenuOpen(false); onOpenDownloadApp(); }}
                title="Download & Install Vindhy Physio App"
              >
                <SvgIcon name="download" size={18} />
                <span>Download Vindhy Physio App</span>
              </button>
              {inInstalledApp && (
                <button
                  type="button"
                  className={`mobile-drawer-btn refresh-sync-btn vindhy-refresh-btn ${quickSyncState === "syncing" ? "is-syncing" : ""} ${quickSyncState === "done" ? "is-refresh-done" : ""}`}
                  onClick={async () => {
                    await handleHeaderQuickRefresh();
                    setTimeout(() => setMobileMenuOpen(false), 700);
                  }}
                  title="Refresh clinic data and check latest app updates"
                >
                  <RefreshCircleIcon syncing={quickSyncState === "syncing"} done={quickSyncState === "done"} size={17} />
                  <span>{quickSyncState === "syncing" ? "Syncing App..." : quickSyncState === "done" ? "App Synced!" : "Refresh App & Sync Updates"}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function getUpcomingClinicDays(count = 6) {
  const days = [];
  const d = new Date();
  while (days.length < count) {
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const shortDay = d.toLocaleDateString("en-IN", { weekday: "short" });
    const dayNum = d.getDate();
    const isToday = days.length === 0;
    days.push({ iso, shortDay, dayNum, isToday });
    d.setDate(d.getDate() + 1);
  }
  return days;
}

function Hero() {
  return (
    <section id="home" className="hero hero-2026 hero-clean-surface hero-cutout-fullpage">
      <div className="hero-inner hero-inner-2026 hero-inner-showcase-only">
        <div className="hero-copy hero-copy-2026 hero-showcase-minimal hero-showcase-full">
          <div className="hero-text-top-zone">
            <h1 className="hero-headline hero-headline-2026 hero-slogan-title">
              Move Better.<br />
              Feel Better.<br />
              <span className="hero-headline-blue">Live Better.</span>
              <svg className="hero-ecg-pulse" viewBox="0 0 88 28" aria-hidden="true">
                <path d="M2 15h18l5-9 6 19 6-22 6 17 5-5h38" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </h1>
            <div className="hero-cutout-doc-caption">
              <strong>Dr. Satyam Vishwakarma</strong>
              <span>Physiotherapist • DPT, BPT, CCYP (BHU)</span>
            </div>
          </div>

          <div className="hero-clean-photo-stage hero-cutout-doctor-stage">
            <img
              src="/doctor_cutout_hero.png"
              alt="Dr. Satyam Vishwakarma - Chief Physiotherapist"
              className="hero-cutout-doctor-img"
            />
            <a
              className="hero-get-started-pill hero-overlay-cta"
              href="#consultation"
              onClick={() => window.dispatchEvent(new CustomEvent("highlight-assessment"))}
            >
              <span>Book Free Consultation</span>
              <span className="hero-pill-arrow-circle" aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function DoctorVisitingCard() {
  const [isFlipped, setIsFlipped] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const [sendingImg, setSendingImg] = useState(false);

  const painListBack = [
    "Spine & Slip Disc",
    "Sciatica Nerve Pain",
    "Cervical & Neck Pain",
    "Frozen Shoulder",
    "Knee Pain & Arthritis",
    "Paralysis & Stroke",
    "Cupping (Hijama)",
    "CP (Child) Therapy",
    "Post-Surgical Rehab",
    "Sports Injuries"
  ];

  // Generate a vertical HD 2x (1800x2800) visiting card image with ALL essential info & crisp WhatsApp sharpness
  const generateCardPngBlob = () =>
    new Promise((resolve) => {
      const W = 900;
      const H = 1400;
      const SCALE = 2;
      const canvas = document.createElement("canvas");
      canvas.width = W * SCALE;
      canvas.height = H * SCALE;
      const ctx = canvas.getContext("2d");
      ctx.scale(SCALE, SCALE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // Rich Royal Slate-Indigo outer frame
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#0F2544");
      bg.addColorStop(0.5, "#1E3A5F");
      bg.addColorStop(1, "#1D4ED8");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Decorative subtle rings on outer backdrop
      ctx.strokeStyle = "rgba(147, 197, 253, 0.14)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(820, 120, 180, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(80, 1280, 200, 0, Math.PI * 2);
      ctx.stroke();

      // Main crisp ivory-white vertical card container
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(34, 34, W - 68, H - 68, 36);
      ctx.fill();

      // Top Header Banner inside card
      const topGrad = ctx.createLinearGradient(34, 34, W - 34, 210);
      topGrad.addColorStop(0, "#1E3A5F");
      topGrad.addColorStop(1, "#2563EB");
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.roundRect(34, 34, W - 68, 174, [36, 36, 0, 0]);
      ctx.fill();

      // Gold luxury accent line under header
      const goldLine = ctx.createLinearGradient(34, 208, W - 34, 208);
      goldLine.addColorStop(0, "#F59E0B");
      goldLine.addColorStop(0.5, "#FDE68A");
      goldLine.addColorStop(1, "#F59E0B");
      ctx.fillStyle = goldLine;
      ctx.fillRect(34, 208, W - 68, 6);

      // Brand texts on header
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "900 31px sans-serif";
      ctx.fillText("VINDHY PHYSIOTHERAPY", 164, 96);
      ctx.font = "800 22px sans-serif";
      ctx.fillStyle = "#DBEAFE";
      ctx.fillText("& REHAB CENTER", 164, 130);
      ctx.font = "italic 700 18px sans-serif";
      ctx.fillStyle = "#FDE68A";
      ctx.fillText("Move Better. Feel Better. Live Better.", 164, 166);

      // Top-right "7+ YRS EXP" badge inside header
      ctx.fillStyle = "#FEF3C7";
      ctx.beginPath();
      ctx.roundRect(688, 72, 150, 44, 22);
      ctx.fill();
      ctx.fillStyle = "#92400E";
      ctx.font = "900 20px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("7+ YRS EXP", 763, 101);
      ctx.textAlign = "left";

      // Soft studio backdrop panel for vertical stethoscope portrait
      const studioBg = ctx.createRadialGradient(W / 2, 410, 30, W / 2, 410, 290);
      studioBg.addColorStop(0, "#EFF6FF");
      studioBg.addColorStop(1, "#DBEAFE");
      ctx.fillStyle = studioBg;
      ctx.beginPath();
      ctx.roundRect(68, 232, W - 136, 360, 28);
      ctx.fill();

      // Subtle border around studio panel
      ctx.strokeStyle = "#BFDBFE";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Doctor Nameplate & Credentials centered below portrait
      ctx.textAlign = "center";
      ctx.fillStyle = "#0F172A";
      ctx.font = "900 38px sans-serif";
      ctx.fillText("Dr. Satyam Vishwakarma (PT)", W / 2, 648);

      ctx.fillStyle = "#1D4ED8";
      ctx.font = "800 23px sans-serif";
      ctx.fillText("Chief Physiotherapist  •  DPT, BPT, CCYP (BHU)", W / 2, 686);

      // Trust quote banner
      ctx.fillStyle = "#EFF6FF";
      ctx.beginPath();
      ctx.roundRect(72, 710, W - 144, 62, 16);
      ctx.fill();
      ctx.strokeStyle = "#93C5FD";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#1E293B";
      ctx.font = "italic 800 21px sans-serif";
      ctx.fillText("“Here is your trusted doctor that helps you get free from pain.”", W / 2, 748);

      // Specialized Pain Care Section Title
      ctx.fillStyle = "#1E3A8A";
      ctx.font = "900 18px sans-serif";
      ctx.fillText("— SPECIALIZED TREATMENTS & PAIN CARE —", W / 2, 814);

      // 2-Column Vertical Pills for All 10 Essential Conditions
      ctx.textAlign = "left";
      const colW = 366;
      const pillH = 44;
      const gapX = 24;
      const startX = 72;
      const startY = 834;
      painListBack.forEach((label, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const px = startX + col * (colW + gapX);
        const py = startY + row * (pillH + 12);
        ctx.fillStyle = "#F8FAFC";
        ctx.beginPath();
        ctx.roundRect(px, py, colW, pillH, 12);
        ctx.fill();
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#16A34A";
        ctx.font = "900 19px sans-serif";
        ctx.fillText("✓", px + 14, py + 29);
        ctx.fillStyle = "#0F172A";
        ctx.font = "800 19px sans-serif";
        ctx.fillText(label, px + 40, py + 29);
      });

      // Home Visit + 1st Visit FREE Gold Strip
      ctx.fillStyle = "#FEF3C7";
      ctx.beginPath();
      ctx.roundRect(72, 1126, W - 144, 58, 16);
      ctx.fill();
      ctx.strokeStyle = "#F59E0B";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillStyle = "#92400E";
      ctx.font = "900 22px sans-serif";
      ctx.fillText("🏠 HOME VISIT FACILITY AVAILABLE  •  1st Consultation FREE", W / 2, 1163);

      // Dark Navy Contact Footer Inside Vertical Card
      const ftGrad = ctx.createLinearGradient(34, 1202, W - 34, H - 34);
      ftGrad.addColorStop(0, "#1E3A5F");
      ftGrad.addColorStop(1, "#0F2544");
      ctx.fillStyle = ftGrad;
      ctx.beginPath();
      ctx.roundRect(34, 1202, W - 68, H - 34 - 1202, [0, 0, 36, 36]);
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "900 27px sans-serif";
      ctx.fillText("📞 Call / WhatsApp: +91 9793093316", W / 2, 1248);

      ctx.fillStyle = "#DBEAFE";
      ctx.font = "700 20px sans-serif";
      ctx.fillText("⏰ Mon–Sat: 9:00 AM – 8:00 PM   •   Sunday By Appointment", W / 2, 1286);

      ctx.fillStyle = "#FDE68A";
      ctx.font = "800 19px sans-serif";
      ctx.fillText("📍 Atal Chauraha (Amravati), Vindhyachal, Mirzapur (U.P.)", W / 2, 1322);

      ctx.fillStyle = "#93C5FD";
      ctx.font = "700 17px sans-serif";
      ctx.fillText("vindhyaphysio.netlify.app", W / 2, 1352);
      ctx.textAlign = "left";

      const loadImg = (src) =>
        new Promise((res) => {
          const im = new Image();
          im.crossOrigin = "anonymous";
          im.onload = () => res(im);
          im.onerror = () => res(null);
          im.src = src;
        });

      Promise.all([loadImg("/icon-512.png?v=8"), loadImg("/doctor_cutout_hero.png")]).then(([emblem, doc]) => {
        if (emblem) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(104, 120, 44, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(60, 76, 88, 88);
          ctx.drawImage(emblem, 60, 76, 88, 88);
          ctx.restore();
        }
        if (doc) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(68, 232, W - 136, 360, 28);
          ctx.clip();
          // Zoom cleanly onto upper portrait (head to mid-arms) for sharp, high-detail framing
          const natW = doc.naturalWidth || 1086;
          const natH = doc.naturalHeight || 1448;
          const srcH = Math.round(natH * 0.74);
          const drawH = 368;
          const aspect = natW / srcH;
          const drawW = drawH * aspect;
          const drawX = (W - drawW) / 2;
          ctx.drawImage(doc, 0, 0, natW, srcH, drawX, 232, drawW, drawH);
          ctx.restore();

          // Experience pill docked cleanly at bottom of doctor studio panel
          ctx.fillStyle = "#0F2544";
          ctx.beginPath();
          ctx.roundRect(W / 2 - 155, 558, 310, 40, 20);
          ctx.fill();
          ctx.strokeStyle = "#F59E0B";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.fillStyle = "#FDE68A";
          ctx.font = "900 18px sans-serif";
          ctx.fillText("🏆  7+ YEARS CLINICAL EXPERIENCE", W / 2, 584);
          ctx.textAlign = "left";
        }
        canvas.toBlob((blob) => resolve(blob), "image/png");
      });
    });

  // Send ONLY the vertical PNG image (ZERO accompanying WhatsApp text)
  const handleSendCardImage = async (e) => {
    e.stopPropagation();
    if (sendingImg) return;
    setSendingImg(true);
    try {
      const blob = await generateCardPngBlob();
      if (blob && typeof File !== "undefined" && navigator.canShare) {
        const file = new File([blob], "Dr_Satyam_Visiting_Card.png", { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file] });
          setShareNote("✅ Visiting card image shared!");
          setTimeout(() => setShareNote(""), 2800);
          setSendingImg(false);
          return;
        }
      }
      if (blob) {
        const dlUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = dlUrl;
        a.download = "Dr_Satyam_Visiting_Card.png";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
      }
      setShareNote("✅ Card image saved — select it in WhatsApp to send without text!");
      setTimeout(() => setShareNote(""), 3600);
    } catch (err) {
      if (err?.name !== "AbortError") {
        setShareNote("Tap again to send visiting card image.");
        setTimeout(() => setShareNote(""), 2500);
      }
    } finally {
      setSendingImg(false);
    }
  };

  const renderSendIconBtn = () => (
    <button
      type="button"
      className="did-send-img-btn"
      onClick={handleSendCardImage}
      disabled={sendingImg}
      title="Send Visiting Card Image"
      aria-label="Send Visiting Card Image"
    >
      {sendingImg ? (
        <span className="did-send-spinner" aria-hidden="true" />
      ) : (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M22 2L11 13" />
          <path d="M22 2L15 22l-4-9-9-4 20-7z" />
        </svg>
      )}
    </button>
  );

  return (
    <section id="doctor" className="section visiting-card-section">
      <div className="section-heading center">
        <p className="eyebrow">SAVE OR SHARE</p>
        <h2>Clinic Visiting Card</h2>
      </div>

      <div
        className="visiting-flip-container scroll-reveal-el"
        data-reveal="flip-up"
        onClick={() => setIsFlipped((prev) => !prev)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setIsFlipped((prev) => !prev); } }}
        aria-label="Interactive Vertical Visiting Card — tap to flip between front and back"
      >
        <div className={`visiting-flip-inner ${isFlipped ? "is-flipped" : ""}`}>
          {/* FRONT FACE: Upright Vertical Medical Visiting Card */}
          <article className="doctor-id-card did-face did-face-front">
            <div className="did-top-strip">
              <div className="did-brand-left">
                <img src="/vindhy-symbol.png" alt="Vindhy Emblem" className="did-emblem" />
                <div className="did-brand-text">
                  <span className="did-clinic-name">Vindhy Physiotherapy &amp; Rehab</span>
                  <span className="did-card-tag">OFFICIAL VISITING CARD</span>
                </div>
              </div>
              {renderSendIconBtn()}
            </div>

            <div className="did-vertical-body">
              <div className="did-portrait-stage">
                <img
                  src="/doctor_cutout_hero.png"
                  alt="Dr. Satyam Vishwakarma - Chief Physiotherapist"
                  className="did-portrait-img"
                  loading="eager"
                />
                <span className="did-exp-badge">🏆 7+ Years Experience</span>
              </div>

              <div className="did-identity-center">
                <h3 className="did-doc-name">Dr. Satyam Vishwakarma (PT)</h3>
                <p className="did-doc-role">Chief Physiotherapist • DPT, BPT, CCYP (BHU)</p>
                <p className="did-trust-quote">
                  “Here is your trusted doctor that helps you get free from pain.”
                </p>
              </div>

              <div className="did-essentials-stack">
                <div className="did-home-visit-box">
                  <span>🏠</span>
                  <strong>Home Visit Facility Available</strong>
                  <small>(Mirzapur &amp; Vindhyachal)</small>
                </div>

                <div className="did-vertical-meta-grid">
                  <div className="did-meta-tile">
                    <span className="did-meta-ico">📞</span>
                    <div>
                      <strong>+91 9793093316</strong>
                      <small>Mon–Sat • 9 AM – 8 PM</small>
                    </div>
                  </div>
                  <div className="did-meta-tile">
                    <span className="did-meta-ico">📍</span>
                    <div>
                      <strong>Atal Chauraha (Amravati)</strong>
                      <small>Vindhyachal, Mirzapur</small>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="did-flip-footer-hint">
              <span>↻ Tap card to flip &amp; view all treatments</span>
            </div>
          </article>

          {/* BACK FACE: Specialized Treatments & Direct Actions */}
          <article className="doctor-id-card did-face did-face-back">
            <div className="did-top-strip">
              <div className="did-brand-left">
                <img src="/vindhy-symbol.png" alt="Vindhy Emblem" className="did-emblem" />
                <div className="did-brand-text">
                  <span className="did-clinic-name">Specialized Care &amp; Treatments</span>
                  <span className="did-card-tag">TAP TO FLIP FRONT ↻</span>
                </div>
              </div>
              {renderSendIconBtn()}
            </div>

            <div className="did-back-body">
              <p className="did-back-subhead">ALL PAIN &amp; REHABILITATION SERVICES</p>
              <div className="did-back-pains-grid">
                {painListBack.map((item) => (
                  <span key={item} className="did-pain-chip">✓ {item}</span>
                ))}
              </div>
              <div className="did-back-info-bar">
                <span>🏠 Home Visit Facility Available</span>
                <span>🎁 1st Clinic Consult FREE</span>
              </div>
              <div className="did-back-timings">
                <span>⏰ Mon–Sat: 9:00 AM – 8:00 PM</span>
                <span>📍 Atal Chauraha, Vindhyachal, Mirzapur</span>
              </div>
              <div className="did-actions-row" onClick={(e) => e.stopPropagation()}>
                <a href={`tel:${phonePrimary}`} className="did-action-btn call">
                  <CallIcon /> Call
                </a>
                <a
                  href={`https://api.whatsapp.com/send?phone=91${phoneWhatsApp}`}
                  target="_blank"
                  rel="noreferrer"
                  className="did-action-btn wa"
                >
                  <WhatsAppIcon /> WhatsApp
                </a>
                <a href="#consultation" className="did-action-btn book" onClick={() => window.dispatchEvent(new CustomEvent("highlight-assessment"))}>
                  Book ↗
                </a>
              </div>
            </div>

            <div className="did-flip-footer-hint">
              <span>↻ Tap anywhere to flip back to front</span>
            </div>
          </article>
        </div>
      </div>

      {shareNote && <div className="did-share-toast">{shareNote}</div>}
    </section>
  );
}

function CareProcess() {
  const steps = [
    {
      num: "01",
      icon: "🩺",
      title: "First Consultation (FREE)",
      desc: "Meet Dr. Satyam & share your pain history, symptoms & old medical reports.",
      href: "#consultation"
    },
    {
      num: "02",
      icon: "🎯",
      title: "Find Exact Pain Area",
      desc: "Pinpoint the exact root cause across spine, nerve, cervical, knee or joint.",
      href: "#body-map"
    },
    {
      num: "03",
      icon: "📋",
      title: "Start Clinical Assessment",
      desc: "Hands-on posture, movement screen & orthopedic/neurological testing.",
      href: "#consultation"
    },
    {
      num: "04",
      icon: "⚡",
      title: "Targeted Therapy & Recovery",
      desc: "Personalized daily sessions with tracked healing & official digital receipts.",
      href: "#treatments"
    }
  ];

  return (
    <section id="care-process" className="section care-process-section">
      <div className="section-heading center">
        <p className="eyebrow">HOW YOUR RECOVERY STARTS</p>
        <h2>First Consult to Complete Assessment</h2>
      </div>
      <div className="care-process-grid">
        {steps.map((s, idx) => (
          <a
            key={s.num}
            href={s.href}
            className={`care-process-card cp-tone-${idx % 4} cp-anim-${idx % 4} scroll-reveal-el`}
            data-reveal={`cp-${idx % 4}`}
            style={{ "--reveal-delay": `${idx * 85}ms` }}
          >
            <div className="cp-top-row">
              <span className="cp-step-pill">Step {s.num}</span>
              <span className="cp-icon">{s.icon}</span>
            </div>
            <h3>{s.title}</h3>
            <p>{s.desc}</p>
          </a>
        ))}
      </div>
    </section>
  );
}

function ClinicBookingSection() {
  const clinicDays = useMemo(() => getUpcomingClinicDays(6), []);
  const heroSlots = ["10:00 AM", "12:00 PM", "05:00 PM", "06:30 PM", "07:30 PM"];
  const genderOptions = ["Male", "Female", "Other"];
  const painOptions = [
    "Spine & Back Pain (Sciatica / Slip Disc)",
    "Neck & Cervical Spondylosis",
    "Knee Pain & Arthritis / ACL",
    "Cupping Therapy / Hijama",
    "Frozen Shoulder & Rotator Cuff",
    "Paralysis & Neuro Rehab",
    "Sports Injury Recovery",
    "Post-Surgical Rehab",
    "Other Pain / General Physio"
  ];

  const [selectedHeroDay, setSelectedHeroDay] = useState(clinicDays[0]?.iso || "");
  const [selectedHeroSlot, setSelectedHeroSlot] = useState("05:00 PM");
  const [quickBookForm, setQuickBookForm] = useState({
    name: "",
    phone: "",
    age: "",
    gender: "Male",
    painArea: painOptions[0]
  });
  const [submittedBooking, setSubmittedBooking] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("vindhy_active_booking") || "null");
      if (saved && saved.createdAt && Date.now() - saved.createdAt < 2 * 60 * 60 * 1000) {
        return saved;
      }
      localStorage.removeItem("vindhy_active_booking");
    } catch { }
    return null;
  });
  const [quickStatus, setQuickStatus] = useState(() => (submittedBooking ? "success" : "idle"));
  const [showRateModal, setShowRateModal] = useState(false);
  const [highlightBookingCard, setHighlightBookingCard] = useState(false);

  const clinicRateCard = [
    { sr: 1, service: "FIRST CONSULTATION & ASSESSMENT", charges: "FREE", isFree: true },
    { sr: 2, service: "PHYSIOTHERAPY SESSION (Per Sitting)", charges: "₹200" },
    { sr: 3, service: "MANUAL THERAPY", charges: "₹200" },
    { sr: 4, service: "CUPPING THERAPY", charges: "₹400" },
    { sr: 5, service: "ELECTROTHERAPY (IFT / TENS / MS)", charges: "₹200" },
    { sr: 6, service: "ULTRASOUND THERAPY", charges: "₹200" },
    { sr: 7, service: "TRACTION THERAPY", charges: "₹200" },
    { sr: 8, service: "EXERCISE THERAPY", charges: "₹200" },
    { sr: 9, service: "KINESIO TAPING", charges: "₹200" },
    { sr: 10, service: "POST SURGERY REHABILITATION (Per Session)", charges: "₹200" },
    { sr: 11, service: "HOME VISIT (Per Visit)", charges: "₹500" }
  ];

  useEffect(() => {
    const onPrefill = (e) => {
      if (e.detail) {
        const match = painOptions.find((opt) => opt.toLowerCase().includes(String(e.detail).toLowerCase().split(" ")[0])) || e.detail;
        setQuickBookForm((cur) => ({ ...cur, painArea: match }));
      }
      setHighlightBookingCard(true);
      setTimeout(() => setHighlightBookingCard(false), 2000);
    };
    const onHighlight = () => {
      setHighlightBookingCard(true);
      setTimeout(() => setHighlightBookingCard(false), 2000);
    };
    window.addEventListener("prefill-assessment", onPrefill);
    window.addEventListener("highlight-assessment", onHighlight);
    return () => {
      window.removeEventListener("prefill-assessment", onPrefill);
      window.removeEventListener("highlight-assessment", onHighlight);
    };
  }, []);

  useEffect(() => {
    if (showRateModal) {
      document.body.classList.add("modal-open");
      document.documentElement.classList.add("modal-open");
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    } else {
      document.body.classList.remove("modal-open");
      document.documentElement.classList.remove("modal-open");
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    }
    return () => {
      document.body.classList.remove("modal-open");
      document.documentElement.classList.remove("modal-open");
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, [showRateModal]);

  const handleQuickHeroSubmit = async (e) => {
    e.preventDefault();
    const cleanName = quickBookForm.name.trim();
    const cleanPhone = quickBookForm.phone.replace(/\D/g, "").slice(-10);
    const cleanAge = String(quickBookForm.age || "").replace(/\D/g, "").slice(0, 3);
    const cleanGender = quickBookForm.gender || "Male";
    if (cleanName.length < 2 || !/^[6-9]\d{9}$/.test(cleanPhone)) {
      setQuickStatus("invalid");
      return;
    }
    setQuickStatus("loading");
    const payload = {
      name: cleanName,
      patientName: cleanName,
      age: cleanAge,
      gender: cleanGender,
      painArea: quickBookForm.painArea,
      duration: "",
      appointmentDate: selectedHeroDay,
      phone: cleanPhone,
      concern: `Slot: ${selectedHeroSlot}${cleanAge ? ` • Age: ${cleanAge}` : ""} • Gender: ${cleanGender}`
    };
    try {
      await api.createEnquiry(payload);
      const record = { ...payload, slot: selectedHeroSlot, waSent: false, createdAt: Date.now() };
      try { localStorage.setItem("vindhy_active_booking", JSON.stringify(record)); } catch { }
      setSubmittedBooking(record);
      setQuickStatus("success");
      setQuickBookForm({ name: "", phone: "", age: "", gender: "Male", painArea: painOptions[0] });
    } catch {
      setQuickStatus("error");
    }
  };

  const handleWhatsAppRemindClick = () => {
    setSubmittedBooking((cur) => {
      if (!cur) return cur;
      const updated = { ...cur, waSent: true };
      try { localStorage.setItem("vindhy_active_booking", JSON.stringify(updated)); } catch { }
      return updated;
    });
  };

  const handleResetBooking = () => {
    try { localStorage.removeItem("vindhy_active_booking"); } catch { }
    setSubmittedBooking(null);
    setQuickStatus("idle");
  };

  return (
    <section id="consultation" className="section consultation-own-section">
      <div className="section-heading center">
        <p className="eyebrow">APPOINTMENT SLOT &amp; TRIAGE</p>
        <h2>Book Your Clinic Consultation</h2>
      </div>

      <div className="consultation-own-card-wrap">
        <div className={`hero-doctor-cobalt-card ${highlightBookingCard ? "review-focus-highlight" : ""}`}>
          <div className="hdc-top-bar">
            <span className="hdc-rating-pill">
              <SvgIcon name="star" size={13} /> Dr. Satyam Vishwakarma • DPT, BPT, CCYP (BHU)
            </span>
            <a href="#contact" className="hdc-map-circle" title="Clinic Location & Map">
              <SvgIcon name="pin" size={15} />
            </a>
          </div>

          <div className="hdc-availability-sheet">
            <div className="hdc-avail-head">
              <strong>Book Consultation (1st Visit FREE)</strong>
              <button
                type="button"
                className="hdc-fees-pill-btn"
                onClick={() => setShowRateModal(true)}
              >
                <SvgIcon name="card" size={13} />
                <span>Treatment Fees</span>
              </button>
            </div>

            {quickStatus === "success" && submittedBooking ? (
              <div className="hdc-booked-success-box">
                <div className="hdc-success-badge">
                  <SvgIcon name="check" size={18} />
                  <span>Consultation Request Submitted!</span>
                </div>
                <p className="hdc-success-meta">
                  <strong>{submittedBooking.name}</strong>{submittedBooking.age ? ` (${submittedBooking.age} Yrs, ${submittedBooking.gender || "Male"})` : ` (${submittedBooking.gender || "Male"})`} • {submittedBooking.appointmentDate} ({submittedBooking.slot})<br />
                  {submittedBooking.painArea}
                </p>
                {!submittedBooking.waSent ? (
                  <a
                    href={`https://api.whatsapp.com/send?phone=91${phoneWhatsApp}&text=${encodeURIComponent(`Hello Dr. Satyam Vishwakarma, reminder for my consultation booking:\n\n👤 Name: ${submittedBooking.name}\n${submittedBooking.age ? `🎂 Age: ${submittedBooking.age} Yrs\n` : ""}⚧️ Gender: ${submittedBooking.gender || "Male"}\n📞 Phone: +91 ${submittedBooking.phone}\n📅 Date: ${submittedBooking.appointmentDate}\n⏰ Time: ${submittedBooking.slot}\n🩺 Pain Area: ${submittedBooking.painArea}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="hdc-wa-remind-btn"
                    onClick={handleWhatsAppRemindClick}
                  >
                    <WhatsAppIcon /> Remind on WhatsApp ➔
                  </a>
                ) : (
                  <div className="hdc-wa-sent-done">
                    ✓ WhatsApp reminder completed
                  </div>
                )}
                <button
                  type="button"
                  className="hdc-book-another-link"
                  onClick={handleResetBooking}
                >
                  Book Another Appointment
                </button>
              </div>
            ) : (
              <form onSubmit={handleQuickHeroSubmit} className="hdc-inline-booking-form">
                <div className="hdc-date-capsules">
                  {clinicDays.map((day) => (
                    <button
                      type="button"
                      key={day.iso}
                      className={`hdc-date-cap ${selectedHeroDay === day.iso ? "active" : ""}`}
                      onClick={() => setSelectedHeroDay(day.iso)}
                    >
                      <small>{day.isToday ? "Today" : day.shortDay}</small>
                      <strong>{day.dayNum}</strong>
                    </button>
                  ))}
                </div>

                <div className="hdc-time-chips">
                  {heroSlots.map((slot) => (
                    <button
                      type="button"
                      key={slot}
                      className={`hdc-time-chip ${selectedHeroSlot === slot ? "active" : ""}`}
                      onClick={() => setSelectedHeroSlot(slot)}
                    >
                      {slot}
                    </button>
                  ))}
                </div>

                <div className="hdc-mini-fields-grid">
                  <input
                    type="text"
                    required
                    placeholder="Patient Name *"
                    value={quickBookForm.name}
                    onChange={(e) => { setQuickStatus("idle"); setQuickBookForm({ ...quickBookForm, name: e.target.value }); }}
                  />
                  <input
                    type="tel"
                    required
                    maxLength="10"
                    inputMode="numeric"
                    placeholder="10-Digit Mobile *"
                    value={quickBookForm.phone}
                    onChange={(e) => { setQuickStatus("idle"); setQuickBookForm({ ...quickBookForm, phone: e.target.value }); }}
                  />
                  <input
                    type="number"
                    min="1"
                    max="120"
                    inputMode="numeric"
                    placeholder="Age (Years)"
                    aria-label="Patient Age in Years"
                    value={quickBookForm.age}
                    onChange={(e) => { setQuickStatus("idle"); setQuickBookForm({ ...quickBookForm, age: e.target.value }); }}
                  />
                  <select
                    value={quickBookForm.gender}
                    onChange={(e) => setQuickBookForm({ ...quickBookForm, gender: e.target.value })}
                    aria-label="Select Gender"
                  >
                    {genderOptions.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                  <select
                    className="hdc-pain-full-select"
                    value={quickBookForm.painArea}
                    onChange={(e) => setQuickBookForm({ ...quickBookForm, painArea: e.target.value })}
                    aria-label="Select Pain Area"
                  >
                    {painOptions.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>

                {quickStatus === "invalid" && (
                  <div className="hdc-inline-err">Please enter valid name and 10-digit mobile number.</div>
                )}
                {quickStatus === "error" && (
                  <div className="hdc-inline-err">Could not send right now. Call +91 9793093316.</div>
                )}

                <button
                  type="submit"
                  disabled={quickStatus === "loading"}
                  className="hdc-book-slot-btn"
                >
                  {quickStatus === "loading" ? "Submitting..." : `Confirm Free Consultation (${selectedHeroSlot}) →`}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Clinic Treatment Fee Rate Card Popup Modal */}
      {showRateModal && (
        <div className="fee-rate-modal-overlay" onClick={() => setShowRateModal(false)}>
          <div className="fee-rate-modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="fee-rate-modal-header">
              <div>
                <div className="fee-rate-badge">OFFICIAL CLINIC RATE CARD</div>
                <h3>Vindhy Physiotherapy &amp; Rehab Center</h3>
                <p>Dr. Satyam Vishwakarma • DPT. BPT. (CCYP), (B.H.U.)</p>
              </div>
              <button type="button" className="fee-rate-close-btn" onClick={() => setShowRateModal(false)}>✕</button>
            </div>
            <div className="fee-rate-table-wrap">
              <table className="fee-rate-table">
                <thead>
                  <tr><th>SR.</th><th>TREATMENT / SERVICE</th><th>CHARGES</th></tr>
                </thead>
                <tbody>
                  {clinicRateCard.map((row) => (
                    <tr key={row.sr} className={row.isFree ? "fee-row-free" : ""}>
                      <td>{row.sr}</td>
                      <td>{row.service}</td>
                      <td><strong className={row.isFree ? "fee-free-tag" : ""}>{row.charges}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function LeadConsultant() {
  return (
    <section id="doctor" className="section consultant-section">
      <div className="consultant-shell-3d">
        <div className="consultant-photo-side">
          <div className="consultant-photo-container">
            <img
              src="/doctor_satyam_green.png"
              alt="Dr. Satyam Vishwakarma - Chief Physiotherapist"
              className="consultant-main-photo"
            />
            <div className="consultant-lead-badge">Lead Consultant</div>
            <div className="consultant-exp-badge" style={{
              position: "absolute",
              bottom: "16px",
              left: "16px",
              background: "linear-gradient(135deg, #059669 0%, #047857 100%)",
              color: "#ffffff",
              padding: "6px 14px",
              borderRadius: "30px",
              fontSize: "12.5px",
              fontWeight: "800",
              boxShadow: "0 6px 16px rgba(0, 0, 0, 0.35)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              border: "1.5px solid rgba(255, 255, 255, 0.3)"
            }}>
              <span>🏆</span>
              <span>7+ Years Experience</span>
            </div>
          </div>
        </div>
        <div className="consultant-info-side">
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "4px" }}>
            <p className="consultant-eyebrow" style={{ margin: 0 }}>CHIEF PHYSIOTHERAPIST & FOUNDER</p>
            <span style={{ fontSize: "11px", fontWeight: "800", background: "#fef3c7", color: "#92400e", padding: "2px 8px", borderRadius: "12px" }}>
              7+ Years Clinical Practice
            </span>
          </div>
          <h2>Dr. Satyam Vishwakarma</h2>
          <p className="consultant-qualification">
            Consultant Physiotherapist • DPT, BPT, CCYP (BHU)
          </p>

          <p className="consultant-bio">
            Dedicated to restoring natural, pain-free movement through clinical diagnostics and advanced rehabilitation. Trained at Banaras Hindu University (BHU), Dr. Satyam specializes in non-surgical spine decompression, paralysis rehabilitation, cupping therapy, pediatric care, and sports injury recovery with over 7 years of trusted practice in Vindhyachal & Mirzapur.
          </p>
          <div className="consultant-specialties" style={{ marginBottom: "20px" }}>
            <span>Spine & Back Pain</span>
            <span>Cupping Therapy</span>
            <span>Neuro & Paralysis</span>
            <span>CP Child Rehab</span>
            <span>Sports Injury</span>
            <span>Post-Surgical</span>
          </div>

          <div className="consultant-btn-group">
            <a
              href="#consultation"
              className="primary-btn consultant-book-btn"
              onClick={() => window.dispatchEvent(new CustomEvent("highlight-assessment"))}
            >
              Book Consultation With Dr. Satyam
            </a>
            <a href={`tel:${phonePrimary}`} className="secondary-btn consultant-call-btn"><CallIcon /> Direct Call</a>
          </div>
        </div>
      </div>
    </section>
  );
}

function QuickActions() {
  const quickItems = [
    {
      icon: "🩺",
      title: "Clinical Services",
      desc: "Specialized pain relief, spine & neuro therapies",
      href: "#treatments",
      badge: "8 Services"
    },
    {
      icon: "🎯",
      title: "Find Pain Area",
      desc: "Pinpoint symptoms across 12 body regions",
      href: "#body-map",
      badge: "12 Regions"
    },
    {
      icon: "📋",
      title: "Rehab Pathways",
      desc: "3-step structured recovery methodology",
      href: "#programs",
      badge: "Methodology"
    },
    {
      icon: "📅",
      title: "Book Consultation",
      desc: "Direct appointment triage with clinic team",
      href: "#consultation",
      badge: "Fast Triage"
    }
  ];

  return (
    <section className="quick-actions-section">
      <div className="quick-actions-grid">
        {quickItems.map((item) => (
          <a href={item.href} className="quick-action-card" key={item.title}>
            <div className="quick-action-top">
              <span className="quick-action-icon">{item.icon}</span>
              <span className="quick-action-badge">{item.badge}</span>
            </div>
            <h3>{item.title}</h3>
            <p>{item.desc}</p>
            <span className="quick-action-arrow">Explore ➔</span>
          </a>
        ))}
      </div>
    </section>
  );
}

function Treatments() {
  const handleBookService = (title) => {
    window.dispatchEvent(new CustomEvent("prefill-assessment", { detail: title }));
    const el = document.getElementById("consultation");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section id="treatments" className="section treatments-section">
      <div className="section-heading center">
        <p className="eyebrow">CLINICAL SERVICES</p>
        <h2>Specialized Physiotherapy &amp; Pain Relief</h2>
      </div>
      <div className="treatment-grid treatment-grid-compact">
        {treatments.map(([icon, title, , imgSrc, tag], idx) => (
          <article
            className={`treatment-card treatment-card-compact tc-tone-${idx % 4} tr-anim-${idx % 4} scroll-reveal-el`}
            data-reveal={`tr-${idx % 4}`}
            style={{ "--reveal-delay": `${idx * 95}ms` }}
            key={title}
            onClick={() => handleBookService(title)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") handleBookService(title); }}
          >
            {imgSrc && (
              <img
                src={imgSrc}
                alt=""
                aria-hidden="true"
                className="tc-watermark-img"
                loading="lazy"
              />
            )}
            <div className="tc-compact-content">
              <div className="treatment-card-header">
                <div className="treatment-icon-wrap">
                  <LineIcon type={icon} />
                </div>
                <span className="card-badge">{tag}</span>
              </div>
              <h3>{title}</h3>
              <span className="tc-compact-tap">Book Free Consult →</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function BodyMap() {
  const clinicDays = useMemo(() => getUpcomingClinicDays(6), []);
  const quickSlots = ["10:00 AM", "12:00 PM", "05:00 PM", "06:30 PM"];
  const [modalRegion, setModalRegion] = useState(null);
  const [modalDate, setModalDate] = useState(clinicDays[0]?.iso || "");
  const [modalTime, setModalTime] = useState("05:00 PM");
  const [modalName, setModalName] = useState("");
  const [modalPhone, setModalPhone] = useState("");
  const [modalAge, setModalAge] = useState("");
  const [modalGender, setModalGender] = useState("Male");
  const [modalState, setModalState] = useState("idle");
  const [modalSubmitted, setModalSubmitted] = useState(null);

  const openRegionConsult = (title) => {
    setModalRegion(title);
    setModalState("idle");
    setModalSubmitted(null);
  };

  // Block all background page scroll while Pain Region consultation modal is open
  useEffect(() => {
    if (!modalRegion) return undefined;
    const savedScrollY = window.scrollY || window.pageYOffset || 0;
    const prevBodyStyle = {
      overflow: document.body.style.overflow,
      position: document.body.style.position,
      top: document.body.style.top,
      left: document.body.style.left,
      right: document.body.style.right,
      width: document.body.style.width
    };
    const prevHtmlOverflow = document.documentElement.style.overflow;

    document.body.classList.add("modal-open");
    document.documentElement.classList.add("modal-open");
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${savedScrollY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";

    return () => {
      document.body.classList.remove("modal-open");
      document.documentElement.classList.remove("modal-open");
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyStyle.overflow;
      document.body.style.position = prevBodyStyle.position;
      document.body.style.top = prevBodyStyle.top;
      document.body.style.left = prevBodyStyle.left;
      document.body.style.right = prevBodyStyle.right;
      document.body.style.width = prevBodyStyle.width;
      window.scrollTo(0, savedScrollY);
    };
  }, [modalRegion]);

  const submitQuickRegion = async (e) => {
    e.preventDefault();
    const cleanPhone = modalPhone.replace(/\D/g, "").slice(-10);
    const cleanName = modalName.trim();
    const cleanAge = String(modalAge || "").replace(/\D/g, "").slice(0, 3);
    const cleanGender = modalGender || "Male";
    if (cleanName.length < 2 || !/^[6-9]\d{9}$/.test(cleanPhone)) {
      setModalState("invalid");
      return;
    }
    setModalState("loading");
    const payload = {
      name: cleanName,
      patientName: cleanName,
      age: cleanAge,
      gender: cleanGender,
      painArea: modalRegion || "Spine & Back Pain",
      duration: "",
      appointmentDate: modalDate,
      phone: cleanPhone,
      concern: `Preferred Slot: ${modalTime}${cleanAge ? ` • Age: ${cleanAge}` : ""} • Gender: ${cleanGender}`
    };
    try {
      await api.createEnquiry(payload);
      setModalSubmitted({ ...payload, slot: modalTime, waSent: false });
      setModalState("success");
    } catch {
      setModalState("error");
    }
  };

  return (
    <section id="body-map" className="section body-section">
      <div className="section-heading center">
        <p className="eyebrow">FIND YOUR PAIN AREA</p>
        <h2>Tap your pain region to choose a clinic slot</h2>
      </div>
      <div className="body-grid body-grid-clean">
        {bodyProblems.map(([, title, , number, image], idx) => (
          <article
            className={`new-body-card body-card-visual-only bm-anim-${idx % 12} scroll-reveal-el`}
            data-reveal={`bm-${idx % 12}`}
            style={{ "--reveal-delay": `${(idx % 3) * 70}ms` }}
            key={title}
            onClick={() => openRegionConsult(title)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openRegionConsult(title); }}
            title={`Book consultation for ${title}`}
          >
            <div className="card-image-box card-image-box-full">
              {image ? <img src={image} alt={title} loading="lazy" /> : <div className="placeholder-img" />}
              <div className="body-card-inline-overlay">
                <span className="card-number-inline">{number}</span>
                <h3>{title}</h3>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* In-Place Quick Date & Timing Consult Modal (Triggered directly on Body Card tap) */}
      {modalRegion && (
        <div className="bm-consult-overlay" onClick={() => setModalRegion(null)}>
          <div className="bm-consult-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="bm-modal-head">
              <div>
                <span className="bm-region-badge">Pain Region Selected</span>
                <h3>{modalRegion}</h3>
              </div>
              <button type="button" className="bm-close-btn" onClick={() => setModalRegion(null)}>✕</button>
            </div>

            {modalState === "success" && modalSubmitted ? (
              <div className="hdc-booked-success-box">
                <div className="hdc-success-badge">
                  <SvgIcon name="check" size={18} />
                  <span>Consultation Submitted!</span>
                </div>
                <p className="hdc-success-meta">
                  <strong>{modalSubmitted.painArea}</strong> • {modalSubmitted.name}{modalSubmitted.age ? ` (${modalSubmitted.age} Yrs, ${modalSubmitted.gender || "Male"})` : ` (${modalSubmitted.gender || "Male"})`}<br />
                  {modalSubmitted.appointmentDate} ({modalSubmitted.slot})
                </p>
                {!modalSubmitted.waSent ? (
                  <a
                    href={`https://api.whatsapp.com/send?phone=91${phoneWhatsApp}&text=${encodeURIComponent(`Hello Dr. Satyam Vishwakarma, reminder for my consultation:\n\n👤 Name: ${modalSubmitted.name}\n${modalSubmitted.age ? `🎂 Age: ${modalSubmitted.age} Yrs\n` : ""}⚧️ Gender: ${modalSubmitted.gender || "Male"}\n📞 Phone: +91 ${modalSubmitted.phone}\n🩺 Pain Area: ${modalSubmitted.painArea}\n📅 Date: ${modalSubmitted.appointmentDate}\n⏰ Time: ${modalSubmitted.slot}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="hdc-wa-remind-btn"
                    onClick={() => setModalSubmitted((cur) => (cur ? { ...cur, waSent: true } : cur))}
                  >
                    <WhatsAppIcon /> Remind on WhatsApp ➔
                  </a>
                ) : (
                  <div className="hdc-wa-sent-done">
                    ✓ WhatsApp reminder completed
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={submitQuickRegion} className="bm-modal-form">
                <div className="bm-step-lbl">1. Choose Date &amp; Timing</div>
                <div className="hdc-date-capsules">
                  {clinicDays.map((d) => (
                    <button
                      type="button"
                      key={d.iso}
                      className={`hdc-date-cap ${modalDate === d.iso ? "active" : ""}`}
                      onClick={() => setModalDate(d.iso)}
                    >
                      <small>{d.isToday ? "Today" : d.shortDay}</small>
                      <strong>{d.dayNum}</strong>
                    </button>
                  ))}
                </div>
                <div className="hdc-time-chips">
                  {quickSlots.map((slot) => (
                    <button
                      type="button"
                      key={slot}
                      className={`hdc-time-chip ${modalTime === slot ? "active" : ""}`}
                      onClick={() => setModalTime(slot)}
                    >
                      {slot}
                    </button>
                  ))}
                </div>

                <div className="bm-step-lbl">2. Your Contact (For Booking Confirmation)</div>
                <div className="bm-contact-row">
                  <input
                    type="text"
                    required
                    placeholder="Your Name *"
                    value={modalName}
                    onChange={(e) => { setModalState("idle"); setModalName(e.target.value); }}
                  />
                  <input
                    type="tel"
                    required
                    maxLength="10"
                    inputMode="numeric"
                    placeholder="10-Digit Mobile *"
                    value={modalPhone}
                    onChange={(e) => { setModalState("idle"); setModalPhone(e.target.value); }}
                  />
                  <input
                    type="number"
                    min="1"
                    max="120"
                    inputMode="numeric"
                    placeholder="Age (Years)"
                    aria-label="Patient Age in Years"
                    value={modalAge}
                    onChange={(e) => { setModalState("idle"); setModalAge(e.target.value); }}
                  />
                  <select
                    value={modalGender}
                    onChange={(e) => setModalGender(e.target.value)}
                    aria-label="Select Gender"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                {modalState === "invalid" && <div className="hdc-inline-err">Please enter valid name and 10-digit mobile number.</div>}
                <button type="submit" disabled={modalState === "loading"} className="hdc-book-slot-btn">
                  {modalState === "loading" ? "Sending..." : `Send Consultation (${modalTime}) →`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function ExercisePortal({ onClose }) {
  const [selectedCatId, setSelectedCatId] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [zoomImg, setZoomImg] = useState(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        if (zoomImg) setZoomImg(null);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomImg, onClose]);

  const groupedSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cats = selectedCatId === "all"
      ? EXERCISE_CATEGORIES
      : EXERCISE_CATEGORIES.filter((c) => c.id === selectedCatId);

    const groups = [];
    for (const cat of cats) {
      const catMatchesQuery = q && (cat.label.toLowerCase().includes(q) || cat.keywords.some((k) => k.includes(q) || q.includes(k)));
      const matchingCards = cat.cards.filter((card) =>
        !q || catMatchesQuery || card.title.toLowerCase().includes(q) || card.focus.toLowerCase().includes(q)
      );
      if (matchingCards.length > 0) {
        groups.push({ ...cat, matchingCards });
      }
    }
    return groups;
  }, [selectedCatId, searchQuery]);

  const totalVisibleCount = groupedSections.reduce((sum, g) => sum + g.matchingCards.length, 0);

  return (
    <div
      className="exercise-portal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Dedicated Physiotherapy Exercise Library Portal"
    >
      <header className="exercise-portal-header">
        <div className="ex-portal-header-inner">
          <div className="ex-portal-brand">
            <img
              src="/vindhy-symbol.png"
              alt="Vindhy Physiotherapy Logo"
              className="ex-portal-logo"
            />
            <div>
              <h2>Exercise Portal</h2>
              <p>Vindhy Physiotherapy • Guided Recovery Charts</p>
            </div>
          </div>
          <button
            type="button"
            className="ex-portal-exit-btn"
            onClick={onClose}
            aria-label="Exit Exercise Portal"
          >
            ✕ Exit
          </button>
        </div>
      </header>

      <div className="exercise-portal-body">
        <div className="ex-filter-bar">
          <div className="ex-select-wrap">
            <label htmlFor="ex-cat-select" className="sr-only">Filter by Body Problem</label>
            <select
              id="ex-cat-select"
              className="ex-cat-select"
              value={selectedCatId}
              onChange={(e) => setSelectedCatId(e.target.value)}
            >
              <option value="all">All Body Problems (48 Exercises)</option>
              {EXERCISE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ex-search-wrap">
            <input
              type="search"
              className="ex-search-input"
              placeholder="Search neck, shoulder, sciatica, knee..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search exercises"
            />
            <span className="ex-count-pill">{totalVisibleCount} {totalVisibleCount === 1 ? "Exercise" : "Exercises"}</span>
          </div>
        </div>

        {groupedSections.length === 0 ? (
          <div className="ex-no-match-box">
            <img src="/vindhy-symbol.png" alt="Vindhy Logo" className="ex-empty-circle-logo" />
            <h3>No Exercise Found</h3>
            <p>No exercise matched "{searchQuery}". Clear search or select another problem from the dropdown above.</p>
            <button type="button" className="ex-reset-filter-btn" onClick={() => { setSelectedCatId("all"); setSearchQuery(""); }}>
              Show All Exercises
            </button>
          </div>
        ) : (
          <div className="ex-cat-sections-wrap">
            {groupedSections.map((group) => (
              <section key={group.id} className="ex-cat-section" aria-label={group.label}>
                <div className="ex-cat-section-head">
                  <div className="ex-cat-section-title">
                    <span className="ex-cat-num-badge">{group.num}</span>
                    <h3>{group.shortTitle}</h3>
                  </div>
                  <span className="ex-cat-sub-count">{group.matchingCards.length} Exercises</span>
                </div>
                <div className="exercise-library-grid">
                  {group.matchingCards.map((card) => (
                    <div
                      key={card.src}
                      className="ex-card-tile"
                      onClick={() => setZoomImg(card)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setZoomImg(card); } }}
                      aria-label={`${card.title} guided exercise`}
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
                          onClick={(e) => { e.stopPropagation(); setZoomImg(card); }}
                        >
                          <span className="ex-start-tri">▶</span> Start Exercise
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <ExerciseSessionModal card={zoomImg} onClose={() => setZoomImg(null)} />
    </div>
  );
}

function Programs() {
  return (
    <section id="programs" className="section programs-section">
      <div className="section-heading center">
        <p className="eyebrow">CLINICAL METHODOLOGY</p>
        <h2>Structured therapy programs engineered for lasting recovery.</h2>
        <p className="section-sublead">
          At <strong>Vindhy Physiotherapy & Rehab Center</strong>, every patient journey begins with diagnostic evaluation, progressing systematically through pain management, tissue healing, functional strengthening, and relapse prevention.
        </p>
      </div>
      <div className="programs-grid">
        {programs.map(([title, copy], index) => (
          <article className="methodology-card" key={title}>
            <div className="methodology-step-badge">Step 0{index + 1}</div>
            <h3>{title}</h3>
            <p>{copy}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function PatientFAQSection() {
  const [openIdx, setOpenIdx] = useState(0);

  const faqs = [
    {
      q: "What clinical conditions are treated by Dr. Satyam Vishwakarma at Vindhy Physiotherapy & Rehab Center?",
      a: "Dr. Satyam Vishwakarma specializes in evidence-based rehabilitation for spine & lower back pain (sciatica, disc herniation, slip disc), cervical spondylosis & neck stiffness, knee osteoarthritis & ACL post-operative recovery, frozen shoulder (adhesive capsulitis), paralysis & stroke neuro-rehabilitation, pediatric motor therapy (CP), sports injuries, and clinical cupping (hijama) for myofascial decompression."
    },
    {
      q: "How does the online Patient Portal & daily attendance calendar work?",
      a: "When you begin physical therapy at Vindhy Physiotherapy & Rehab Center, your digital profile tracks consecutive daily attendance in real-time. Each attended session turns green on your personalized interactive calendar. You can review attended session dates, treatment milestones, recovery percentages, and download clinic-authenticated receipts directly on your phone."
    },
    {
      q: "How are session fees and rehabilitation packages structured?",
      a: "Our clinic provides 100% fee transparency. Standard daily sessions are billed at ₹500, or you can opt for custom subsidized rehabilitation packages (e.g., 15-day or 30-day comprehensive recovery courses) with reserved consecutive daily slots. Official digital receipts with clinic registration PHY/11123 and doctor authentication are generated for every session."
    },
    {
      q: "What qualifications and clinical experience does Dr. Satyam Vishwakarma hold?",
      a: "Dr. Satyam Vishwakarma holds Doctor of Physical Therapy (DPT) and Bachelor of Physiotherapy (BPT) degrees, complemented by Certificate Course in Yoga Practices (CCYP) from Banaras Hindu University (BHU). This unique synthesis unites rigorous modern orthopedic diagnostics with functional movement biomechanics for lasting recovery."
    },
    {
      q: "How do I schedule or confirm my next physiotherapy appointment?",
      a: "You can book appointments directly via the website consultation form, select preferred slots inside your Patient Portal, or message our clinic desk via WhatsApp (+91 9793093316). Dr. Satyam confirms your slot with an official reminder."
    }
  ];

  return (
    <section id="faqs" className="section faq-guide-section" style={{ padding: "64px 20px", background: "var(--bg-secondary, #f8fafc)" }}>
      {/* Anchor for heritage backwards compatibility */}
      <div id="heritage" style={{ position: "relative", top: "-80px" }}></div>
      <div style={{ maxWidth: "880px", margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: "36px" }}>
          <p className="eyebrow" style={{ color: "#0284c7", fontWeight: "800", letterSpacing: "1px", textTransform: "uppercase", fontSize: "12px", marginBottom: "8px" }}>
            PATIENT INFORMATION &amp; CLINICAL GUIDE
          </p>
          <h2 style={{ fontSize: "28px", fontWeight: "900", color: "#0f172a", margin: "0 0 12px 0", letterSpacing: "-0.5px" }}>
            Frequently Asked Questions &amp; Patient Guide
          </h2>
          <p style={{ color: "#64748b", fontSize: "15px", maxWidth: "640px", margin: "0 auto", lineHeight: "1.6" }}>
            Everything you need to know about starting physical therapy, tracking attendance in the digital portal, treatment packages, and Dr. Satyam Vishwakarma's BHU-backed clinical approach.
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {faqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                style={{
                  background: "#ffffff",
                  border: isOpen ? "2px solid #0284c7" : "1.5px solid #e2e8f0",
                  borderRadius: "14px",
                  overflow: "hidden",
                  boxShadow: isOpen ? "0 6px 20px rgba(2, 132, 199, 0.1)" : "0 2px 6px rgba(0,0,0,0.03)",
                  transition: "all 0.2s ease"
                }}
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  style={{
                    width: "100%",
                    padding: "18px 20px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "14px",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    textAlign: "left"
                  }}
                >
                  <span style={{ fontSize: "15.5px", fontWeight: "800", color: isOpen ? "#0284c7" : "#0f172a", lineHeight: "1.4" }}>
                    {faq.q}
                  </span>
                  <span
                    style={{
                      width: "28px",
                      height: "28px",
                      borderRadius: "50%",
                      background: isOpen ? "#e0f2fe" : "#f1f5f9",
                      color: isOpen ? "#0284c7" : "#64748b",
                      display: "grid",
                      placeItems: "center",
                      fontSize: "13px",
                      fontWeight: "900",
                      flexShrink: 0,
                      transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                      transition: "transform 0.2s ease"
                    }}
                  >
                    ▼
                  </span>
                </button>
                {isOpen && (
                  <div style={{ padding: "0 20px 18px 20px", color: "#334155", fontSize: "14px", lineHeight: "1.7", borderTop: "1px solid #f1f5f9", paddingTop: "14px" }}>
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Doctor Heritage & Credentials highlight box */}
        <div
          style={{
            marginTop: "32px",
            background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
            borderRadius: "16px",
            padding: "22px 24px",
            color: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "16px"
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
              <span style={{ background: "#0284c7", color: "#ffffff", padding: "3px 9px", borderRadius: "6px", fontSize: "11px", fontWeight: "800" }}>
                CCYP BHU HERITAGE
              </span>
              <span style={{ fontSize: "12px", color: "#94a3b8" }}>Reg. No: PHY/11123</span>
            </div>
            <h4 style={{ margin: "0 0 4px 0", fontSize: "17px", fontWeight: "800", color: "#f8fafc" }}>
              Dr. Satyam Vishwakarma (DPT, BPT, CCYP BHU)
            </h4>
            <p style={{ margin: 0, fontSize: "13px", color: "#cbd5e1", maxWidth: "560px", lineHeight: "1.5" }}>
              Evidence-based musculoskeletal &amp; neuromuscular rehabilitation at Atal Chauraha (Amravati), Vindhyachal, Mirzapur.
            </p>
          </div>
          <a
            href="#consultation"
            style={{
              background: "linear-gradient(135deg, #10b981, #059669)",
              color: "#ffffff",
              padding: "10px 20px",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "13.5px",
              textDecoration: "none",
              boxShadow: "0 4px 12px rgba(16, 185, 129, 0.35)",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <span>📅</span> Book Clinic Consultation
          </a>
        </div>
      </div>
    </section>
  );
}

function Assessment() {
  const [selectedPainArea, setSelectedPainArea] = useState("Spine & Back Pain (Sciatica / Slip Disc)");
  const [customPainArea, setCustomPainArea] = useState("");
  const [highlightCard, setHighlightCard] = useState(false);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    appointmentDate: new Date().toISOString().split("T")[0],
    concern: ""
  });
  const [lastSubmittedLead, setLastSubmittedLead] = useState(null);
  const [status, setStatus] = useState("idle");
  const [showFeeModal, setShowFeeModal] = useState(false);

  const clinicRateCard = [
    { sr: 1, service: "FIRST CONSULTATION & ASSESSMENT", charges: "FREE", isFree: true },
    { sr: 2, service: "PHYSIOTHERAPY SESSION (Per Sitting)", charges: "₹200" },
    { sr: 3, service: "MANUAL THERAPY", charges: "₹200" },
    { sr: 4, service: "CUPPING THERAPY", charges: "₹400" },
    { sr: 5, service: "ELECTROTHERAPY (IFT / TENS / MS)", charges: "₹200" },
    { sr: 6, service: "ULTRASOUND THERAPY", charges: "₹200" },
    { sr: 7, service: "TRACTION THERAPY", charges: "₹200" },
    { sr: 8, service: "EXERCISE THERAPY", charges: "₹200" },
    { sr: 9, service: "KINESIO TAPING", charges: "₹200" },
    { sr: 10, service: "POST SURGERY REHABILITATION (Per Session)", charges: "₹200" },
    { sr: 11, service: "HOME VISIT (Per Visit)", charges: "₹500" }
  ];

  const treatedConditionsList = [
    "गर्दन का दर्द (Cervical Spondylosis)",
    "घुटने का दर्द (Osteoarthritis Knee)",
    "कमर का दर्द (Lumbar Spondylosis)",
    "बच्चों के पैर का पंजा टेढ़ा होना (C.P.)",
    "एड़ी का दर्द (Plantar Fasciitis)",
    "हड्डी टूटने के बाद जोड़ों का जाम होना (Post Operative)",
    "कंधों का दर्द एवं जाम होना (Frozen Shoulder)",
    "पैरालाइसिस (Paralysis), हाथ, पैर व शरीर के किसी भाग का कमजोर होना"
  ];

  const [selectedSlotTag, setSelectedSlotTag] = useState("10:00 AM");
  const upcomingDays = useMemo(() => getUpcomingClinicDays(6), []);
  const quickTimeSlots = ["9:00 AM", "10:30 AM", "12:00 PM", "4:30 PM", "6:00 PM", "7:30 PM"];

  useEffect(() => {
    const handlePrefill = (e) => {
      if (e.detail) {
        setSelectedPainArea(e.detail);
        setHighlightCard(true);
        setTimeout(() => setHighlightCard(false), 2000);
      }
    };
    const handleSlotPrefill = (e) => {
      if (e.detail) {
        const { dateIso, timeSlot } = e.detail;
        setForm((cur) => ({
          ...cur,
          appointmentDate: dateIso || cur.appointmentDate,
          concern: timeSlot ? `Preferred Slot: ${timeSlot}` : cur.concern
        }));
        if (timeSlot) setSelectedSlotTag(timeSlot);
        setHighlightCard(true);
        setTimeout(() => setHighlightCard(false), 2200);
      }
    };
    const handleHighlight = () => {
      setHighlightCard(true);
      setTimeout(() => setHighlightCard(false), 2000);
    };
    const checkHash = () => {
      if (window.location.hash === "#consultation") {
        setHighlightCard(true);
        setTimeout(() => setHighlightCard(false), 2000);
      }
    };

    window.addEventListener("prefill-assessment", handlePrefill);
    window.addEventListener("prefill-booking-slot", handleSlotPrefill);
    window.addEventListener("highlight-assessment", handleHighlight);
    window.addEventListener("hashchange", checkHash);
    return () => {
      window.removeEventListener("prefill-assessment", handlePrefill);
      window.removeEventListener("prefill-booking-slot", handleSlotPrefill);
      window.removeEventListener("highlight-assessment", handleHighlight);
      window.removeEventListener("hashchange", checkHash);
    };
  }, []);

  const finalPainArea = selectedPainArea === "custom" ? (customPainArea || "Custom Condition") : selectedPainArea;

  const canSubmit = useMemo(() => form.name.trim().length > 1 && /^[6-9]\d{9}$/.test(form.phone.trim()), [form]);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!canSubmit) {
      setStatus("invalid");
      return;
    }
    setStatus("loading");
    const cleanName = form.name.trim();
    const payload = {
      name: cleanName,
      patientName: cleanName,
      age: "",
      painArea: finalPainArea,
      duration: "Direct Online Booking",
      appointmentDate: form.appointmentDate || new Date().toISOString().split("T")[0],
      phone: form.phone.trim(),
      concern: form.concern.trim() || "Consultation Request"
    };

    try {
      await api.createEnquiry(payload);
      setLastSubmittedLead(payload);
      setStatus("success");
      setForm({ name: "", phone: "", appointmentDate: new Date().toISOString().split("T")[0], concern: "" });
      setCustomPainArea("");
      setTimeout(() => {
        setStatus((cur) => (cur === "success" ? "" : cur));
      }, 7000);
    } catch {
      setStatus("error");
    }
  };

  return (
    <section id="consultation" className="portal consultation-section">
      <div className="portal-shell">
        <div className="portal-info">
          <p className="eyebrow">DIRECT CLINIC CONSULTATION</p>
          <h2>Book Your Consultation</h2>
          <p className="portal-lead">
            Share your concern and preferred date. Dr. Satyam Vishwakarma and our clinic team will contact you directly for appointment triage.
          </p>
          <div className="contact-panel">
            <a href={`tel:${phonePrimary}`} className="contact-call-btn"><CallIcon /> Call: +91 9793093316</a>
            <a href={`https://api.whatsapp.com/send?phone=91${phoneWhatsApp}&text=${encodeURIComponent("Hello Dr. Satyam Vishwakarma, I would like to book a physiotherapy consultation.")}`} target="_blank" rel="noreferrer" className="contact-wa-btn"><WhatsAppIcon /> WhatsApp: +91 9793093316</a>
          </div>
          <div className="location-badge-box">
            <strong>📍 Clinic Location:</strong>
            <a
              href={CLINIC_SHARE_URL}
              target="_blank"
              rel="noreferrer"
              style={{ color: "#2E6CF6", fontWeight: "700", textDecoration: "none", display: "block", marginTop: "2px" }}
            >
              {clinicAddress} ↗
            </a>
            <div style={{ fontSize: "11.5px", color: "#059669", fontWeight: "700", marginTop: "3px" }}>
              👆 Click address above to open and see exact location on Google Maps
            </div>
            <span className="timing-note" style={{ display: "block", marginTop: "4px" }}>Mon – Sat: 9:00 AM – 8:00 PM</span>
          </div>
          <div style={{ marginTop: "14px", borderRadius: "16px", overflow: "hidden", border: "1.5px solid #DCE5F3" }}>
            <ClinicLeafletMap lat={CLINIC_EXACT_LOCATION.lat} lng={CLINIC_EXACT_LOCATION.lng} />
          </div>
        </div>
        <form className={`assessment-card ${highlightCard ? "highlight-focus" : ""}`} onSubmit={submit}>
          <div className="form-heading-row" style={{ flexWrap: "wrap", gap: "8px" }}>
            <h3>Quick Consultation Booking</h3>
            <div className="form-heading-pills">
              <button
                type="button"
                className="fee-rate-card-pill-btn"
                onClick={() => setShowFeeModal(true)}
                title="View Complete Clinic Treatment Fee Rate Card"
              >
                💳 Treatment Fees
              </button>
              <span className="form-subnote">1-Step Booking</span>
            </div>
          </div>
          <div className="form-grid">
            <label>
              Patient Full Name *
              <input name="name" value={form.name} onChange={update} placeholder="e.g. Rajesh Sharma" autoComplete="name" required />
            </label>

            <label>
              Mobile Number (10 Digits) *
              <div className="phone-input">
                <span>+91</span>
                <input name="phone" value={form.phone} onChange={update} inputMode="numeric" maxLength="10" placeholder="9876543210" autoComplete="tel" required />
              </div>
            </label>

            <label>
              Pain Area / Clinical Problem *
              <select
                value={selectedPainArea}
                onChange={(e) => setSelectedPainArea(e.target.value)}
              >
                <option value="Spine & Back Pain (Sciatica / Slip Disc)">Lower Back & Spine (Sciatica / Slip Disc)</option>
                <option value="Neck & Cervical Spondylosis">Neck & Cervical Spondylosis</option>
                <option value="Knee & ACL / Arthritis Rehabilitation">Knee Pain & Arthritis / ACL Recovery</option>
                <option value="Cup Therapy / Cupping">Cupping Therapy / Hijama Pain Relief</option>
                <option value="Shoulder & Rotator Cuff">Frozen Shoulder & Rotator Cuff</option>
                <option value="Paralysis & Neuro Care">Paralysis & Neuro Rehabilitation</option>
                <option value="Sports Injury Rehab">Sports Injury & Ligament Recovery</option>
                <option value="Post-Surgical Rehab">Post-Surgical Knee / Spine Rehab</option>
                <option value="General Physiotherapy">General Body Pain / Other Condition</option>
                <option value="custom">✏️ Other Condition (Write Your Own)...</option>
              </select>
            </label>

            {selectedPainArea === "custom" && (
              <label>
                Specify Your Condition *
                <input
                  type="text"
                  required
                  value={customPainArea}
                  onChange={(e) => setCustomPainArea(e.target.value)}
                  placeholder="e.g. Sharp pain in lower ribs"
                />
              </label>
            )}

            <label className="wide">
              Quick Choose Date &amp; Clinic Slot
              <div className="booking-date-capsules">
                {upcomingDays.map((d) => (
                  <button
                    type="button"
                    key={d.iso}
                    className={`slot-day-capsule ${form.appointmentDate === d.iso ? "active" : ""}`}
                    onClick={() => setForm((cur) => ({ ...cur, appointmentDate: d.iso }))}
                  >
                    <small>{d.isToday ? "Today" : d.shortDay}</small>
                    <strong>{d.dayNum}</strong>
                  </button>
                ))}
              </div>
              <div className="booking-time-pills">
                {quickTimeSlots.map((slot) => (
                  <button
                    type="button"
                    key={slot}
                    className={`slot-time-pill ${selectedSlotTag === slot ? "active" : ""}`}
                    onClick={() => {
                      setSelectedSlotTag(slot);
                      setForm((cur) => ({ ...cur, concern: `Preferred Slot: ${slot}` }));
                    }}
                  >
                    <span>{slot}</span>
                    {selectedSlotTag === slot && <span className="slot-check-mark">✓</span>}
                  </button>
                ))}
              </div>
            </label>

            <label>
              Preferred Date of Visit *
              <input
                name="appointmentDate"
                type="date"
                required
                value={form.appointmentDate}
                min={new Date().toISOString().split("T")[0]}
                onChange={update}
              />
            </label>

            <label className="wide">
              Symptoms / Note (Optional)
              <input
                type="text"
                name="concern"
                value={form.concern}
                onChange={update}
                placeholder="e.g. Pain since 2 weeks, worse while sitting"
              />
            </label>
          </div>
          <button className="primary-btn form-submit" type="submit">Confirm Consultation Booking ➔</button>
          {status === "invalid" && <p className="form-status">Please enter patient name and a valid 10-digit Indian mobile number.</p>}
          {status === "loading" && <p className="form-status">Submitting consultation request...</p>}
          {status === "success" && (
            <div className="form-status-box success" style={{ position: "relative", background: "rgba(16, 185, 129, 0.12)", border: "1.5px solid #10b981", borderRadius: "10px", padding: "14px 16px", marginTop: "14px", color: "var(--text-primary)" }}>
              <button
                type="button"
                onClick={() => setStatus("")}
                style={{
                  position: "absolute",
                  top: "10px",
                  right: "12px",
                  background: "transparent",
                  border: "none",
                  fontSize: "18px",
                  fontWeight: "700",
                  color: "#10b981",
                  cursor: "pointer",
                  padding: "2px 6px"
                }}
                title="Dismiss"
              >
                ✕
              </button>
              <div style={{ fontWeight: "700", color: "#10b981", fontSize: "15px", marginBottom: "4px" }}>
                ✅ Consultation Request Successfully Received!
              </div>
              <p style={{ margin: "0 0 10px 0", fontSize: "13px" }}>
                Dr. Satyam Vishwakarma and clinic reception have received your request. (Auto-closing shortly).
              </p>
              {lastSubmittedLead && (
                <a
                  href={`https://api.whatsapp.com/send?phone=91${phoneWhatsApp}&text=${encodeURIComponent(`Hello Dr. Satyam Vishwakarma, I have booked a consultation on your website:\n\n👤 Name: ${lastSubmittedLead.name}\n🎂 Age: ${lastSubmittedLead.age || "N/A"}\n📞 Phone: +91 ${lastSubmittedLead.phone}\n🩺 Problem: ${lastSubmittedLead.painArea}\n⏱️ Duration: ${lastSubmittedLead.duration}\n📅 Preferred Date: ${lastSubmittedLead.appointmentDate || "Flexible"}\n💬 Message: ${lastSubmittedLead.concern || "Consultation requested"}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    background: "#25D366",
                    color: "#ffffff",
                    padding: "8px 14px",
                    borderRadius: "6px",
                    fontSize: "13px",
                    fontWeight: "700",
                    textDecoration: "none"
                  }}
                >
                  <WhatsAppIcon /> Notify Dr. Satyam on WhatsApp ➔
                </a>
              )}
            </div>
          )}
          {status === "error" && <p className="form-status">Form could not be sent online. Please call +91 9793093316 directly.</p>}
        </form>
      </div>

      {/* Official Clinic Treatment Fee Rate Card Modal */}
      {showFeeModal && (
        <div className="fee-rate-modal-overlay" onClick={() => setShowFeeModal(false)}>
          <div className="fee-rate-modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="clinic-rate-card-title">
            <div className="fee-rate-modal-header">
              <div>
                <div className="fee-rate-badge">OFFICIAL CLINIC RATE CARD</div>
                <h3 id="clinic-rate-card-title">Vindhy Physiotherapy &amp; Rehab Center</h3>
                <p>Dr. Satyam Vishwakarma • DPT. BPT. (CCYP), (B.H.U.)</p>
              </div>
              <button
                type="button"
                className="fee-rate-close-btn"
                onClick={() => setShowFeeModal(false)}
                aria-label="Close Fee Structure"
              >
                ✕
              </button>
            </div>

            <div className="fee-rate-table-wrap">
              <table className="fee-rate-table">
                <thead>
                  <tr>
                    <th style={{ width: "44px", textAlign: "center" }}>SR.</th>
                    <th>TREATMENT / SERVICE</th>
                    <th style={{ width: "92px", textAlign: "right" }}>CHARGES</th>
                  </tr>
                </thead>
                <tbody>
                  {clinicRateCard.map((row) => (
                    <tr key={row.sr} className={row.isFree ? "fee-row-free" : ""}>
                      <td style={{ textAlign: "center" }}>
                        <span className="fee-sr-pill">{row.sr}</span>
                      </td>
                      <td className="fee-service-cell">{row.service}</td>
                      <td className={`fee-charge-cell ${row.isFree ? "is-free" : ""}`}>
                        {row.charges}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="fee-conditions-box">
              <div className="fee-conditions-title">हमारे उपचार (Conditions Treated)</div>
              <div className="fee-conditions-grid">
                {treatedConditionsList.map((cond, idx) => (
                  <div key={idx} className="fee-condition-item">
                    <span>•</span>
                    <span>{cond}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="fee-rate-footer">
              <div className="fee-rate-meta">
                <div>🏠 <strong>Home Visit Facility Available</strong></div>
                <div>📞 +91 9793093316, +91 8382024264</div>
                <div>📍 अटल चौराहा (अमरावती), विन्ध्याचल मंदिर मार्ग, मीरजापुर</div>
              </div>
              <button
                type="button"
                className="fee-rate-done-btn"
                onClick={() => setShowFeeModal(false)}
              >
                ✓ Back to Consultation Form
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function Testimonials({ isReviewOnlyMode = false, onExitReviewOnly }) {
  const [feedback, setFeedback] = useState(() => getPublicReviewsLocal());
  const [deviceLock, setDeviceLock] = useState(() => getReviewDeviceLock());
  const [autoIdentity] = useState(() => getOrCreateAutoReviewerIdentity());
  const [feedbackForm, setFeedbackForm] = useState(() => {
    const ptName = getReviewPrefillNameFromUrl();
    const fallbackAutoName = autoIdentity?.name && !/^verified patient/i.test(autoIdentity.name) ? autoIdentity.name : "";
    return {
      name: ptName || fallbackAutoName || "",
      email: autoIdentity?.source === "google" && autoIdentity?.contactKey?.startsWith("email:") ? autoIdentity.contactKey.replace(/^email:/, "") : "",
      quote: "",
      rating: 5
    };
  });
  const [fixLockName, setFixLockName] = useState("");
  const [reviewFilter, setReviewFilter] = useState("all");
  const [reviewSubmittedMsg, setReviewSubmittedMsg] = useState("");
  const [reviewErrorMsg, setReviewErrorMsg] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [isMarqueePaused, setIsMarqueePaused] = useState(false);
  const [isReviewHighlighted, setIsReviewHighlighted] = useState(() => {
    if (typeof window === "undefined") return false;
    const h = String(window.location.hash || "").toLowerCase();
    return h.startsWith("#reviews") || h.startsWith("#review") || h.startsWith("#feedback") || String(window.location.search || "").toLowerCase().includes("review=1");
  });
  const allReviewsNormalized = [
    ...testimonials.map(([name, condition, quote, rating]) => ({
      name,
      condition,
      quote,
      rating: rating || "5",
      reviewType: "written_review"
    })),
    ...feedback.map((item) => ({
      ...item,
      reviewType: item.reviewType || (item.quote && !/^Rated \d\/5 ★/.test(item.quote) ? "written_review" : "star_only")
    }))
  ];

  useEffect(() => {
    let active = true;
    const pullLatestReviews = () => {
      syncPublicReviewsFromCloud().then((list) => {
        if (active && Array.isArray(list)) {
          setFeedback(list);
          setDeviceLock(getReviewDeviceLock());
        }
      }).catch(() => { });
    };

    const onUpdated = (e) => {
      if (!active) return;
      if (Array.isArray(e?.detail)) {
        setFeedback(e.detail);
        setDeviceLock(getReviewDeviceLock());
      } else {
        pullLatestReviews();
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") pullLatestReviews();
    };

    pullLatestReviews();
    window.addEventListener("vindhy-reviews-updated", onUpdated);
    window.addEventListener("patient-records-updated", pullLatestReviews);
    window.addEventListener("focus", pullLatestReviews);
    document.addEventListener("visibilitychange", onVisibility);
    const pollId = setInterval(() => {
      if (document.visibilityState === "visible") pullLatestReviews();
    }, 25000);

    return () => {
      active = false;
      clearInterval(pollId);
      window.removeEventListener("vindhy-reviews-updated", onUpdated);
      window.removeEventListener("patient-records-updated", pullLatestReviews);
      window.removeEventListener("focus", pullLatestReviews);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    const checkReviewHighlight = () => {
      const h = String(window.location.hash || "").toLowerCase();
      if (h.startsWith("#reviews") || h.startsWith("#review") || h.startsWith("#feedback") || String(window.location.search || "").toLowerCase().includes("review=1")) {
        setIsReviewHighlighted(true);
        setTimeout(() => setIsReviewHighlighted(false), 4500);
        const ptName = getReviewPrefillNameFromUrl();
        if (ptName) {
          setFeedbackForm((prev) => ({ ...prev, name: ptName }));
        }
      }
    };
    checkReviewHighlight();
    window.addEventListener("hashchange", checkReviewHighlight);
    return () => window.removeEventListener("hashchange", checkReviewHighlight);
  }, []);

  const addFeedback = async (event) => {
    event.preventDefault();
    if (submittingReview) return;
    setReviewErrorMsg("");
    setReviewSubmittedMsg("");
    const reviewerName = String(feedbackForm.name || "").trim() || "Clinic Patient";
    setSubmittingReview(true);
    try {
      const res = await submitPublicReview({
        name: reviewerName,
        rating: feedbackForm.rating,
        quote: feedbackForm.quote
      });
      if (Array.isArray(res.reviews)) {
        setFeedback(res.reviews);
      }
      setDeviceLock(getReviewDeviceLock());
      const starsCount = Math.min(5, Math.max(1, Number(feedbackForm.rating) || 5));
      setReviewSubmittedMsg(`✅ Thank you${reviewerName !== "Clinic Patient" ? `, ${reviewerName}` : ""}! Your ${starsCount}★ ${feedbackForm.quote.trim() ? "review & feedback" : "star rating"} is saved live.`);
      setFeedbackForm({ name: "", email: "", quote: "", rating: 5 });
    } catch (err) {
      setReviewErrorMsg(err.message || "Unable to submit review. Only 1 review per device is allowed.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleRenameLockedReview = async (e) => {
    e.preventDefault();
    const cleaned = String(fixLockName || "").trim();
    if (!cleaned || !deviceLock) return;
    const res = await updatePublicReviewName(cleaned);
    if (res && Array.isArray(res.reviews)) {
      setFeedback(res.reviews);
    }
    setDeviceLock(getReviewDeviceLock());
    setReviewSubmittedMsg(`✅ Name updated to ${cleaned}!`);
  };

  const activeRatingNum = Math.min(5, Math.max(1, Number(feedbackForm.rating) || 5));
  const ratingLabels = {
    5: "5/5 • Excellent",
    4: "4/5 • Very Good",
    3: "3/5 • Good",
    2: "2/5 • Fair",
    1: "1/5 • Needs Care"
  };

  // Dynamic Google-Reviews style metrics computed live across all submitted reviews
  const totalReviewsCount = allReviewsNormalized.length;
  const starOnlyCount = allReviewsNormalized.filter((r) => r.reviewType === "star_only").length;
  const writtenFeedbackCount = allReviewsNormalized.filter((r) => r.reviewType === "written_review").length;

  const ratingCounts = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: allReviewsNormalized.filter((r) => Math.min(5, Math.max(1, Math.round(Number(r.rating || 5)))) === star).length
  }));
  const averageRating = totalReviewsCount > 0
    ? (allReviewsNormalized.reduce((sum, r) => sum + Math.min(5, Math.max(1, Number(r.rating || 5))), 0) / totalReviewsCount).toFixed(1)
    : "0.0";
  const roundedSummaryStars = totalReviewsCount > 0 ? Math.round(Number(averageRating)) : 0;

  const filteredReviews = allReviewsNormalized.filter((r) => {
    if (reviewFilter === "written") return r.reviewType === "written_review";
    if (reviewFilter === "stars") return r.reviewType === "star_only";
    return true;
  });

  const marqueeItems = filteredReviews.length >= 3
    ? [...filteredReviews, ...filteredReviews]
    : filteredReviews;

  return (
    <section id="reviews" className={`section testimonials-section google-reviews-section ${isReviewOnlyMode ? "is-review-first-mode" : ""}`}>
      {isReviewOnlyMode && (
        <div className="review-only-top-bar">
          <span className="review-only-pill">⭐ Patient Review &amp; Feedback</span>
          <span className="review-scroll-hint-pill">↕ Scroll up or down anytime to browse Clinic Website</span>
        </div>
      )}
      <div className="gr-section-top">
        <p className="eyebrow">VERIFIED CLINIC REVIEWS</p>
        <h2>Patient Ratings &amp; Feedback</h2>
      </div>

      {/* Unified Vindhy Reviews Card: Summary Left + Quick 1-Tap Post Right */}
      <div className={`google-review-unified-card scroll-reveal-el ${isReviewHighlighted ? "review-focus-highlight" : ""}`} data-reveal="slide-up">
        {/* Left: Vindhy Aggregate Rating Summary */}
        <div className="gr-unified-summary">
          <div className="gr-brand-row">
            <img
              src="/vindhy-symbol.png"
              alt="Vindhy Physiotherapy Logo"
              className="gr-vindhy-logo-badge"
            />
            <div>
              <div className="gr-brand-title">Vindhy Physiotherapy &amp; Rehab Center</div>
              <div className="gr-brand-sub">Vindhy Review Summary</div>
            </div>
          </div>

          <div className="gr-score-row">
            <span className="gr-big-score">{averageRating}</span>
            <div className="gr-score-meta">
              <div className={`gr-stars ${totalReviewsCount === 0 ? "is-empty" : ""}`}>
                {"★".repeat(roundedSummaryStars)}{"☆".repeat(5 - roundedSummaryStars)}
              </div>
              <div className="gr-count-text">
                Based on <strong>{totalReviewsCount}</strong> {totalReviewsCount === 1 ? "review" : "reviews"}
              </div>
            </div>
          </div>

          <div className="gr-bars-col">
            {ratingCounts.map(({ star, count }) => {
              const pct = totalReviewsCount > 0 ? Math.round((count / totalReviewsCount) * 100) : 0;
              return (
                <div key={star} className="gr-bar-row">
                  <span className="gr-bar-label">{star}★</span>
                  <div className="gr-bar-track">
                    <div className="gr-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="gr-bar-num">
                    {count} {count === 1 ? "user" : "users"}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="gr-split-summary">
            <span>⭐ <strong>{starOnlyCount}</strong> Star Ratings</span>
            <span>•</span>
            <span>💬 <strong>{writtenFeedbackCount}</strong> Written Feedback</span>
          </div>
        </div>

        {/* Right: Clear Review & Star Rating Composer (Silent Auto-Detect, Zero Name/Email Inputs) */}
        <form className="gr-unified-composer" onSubmit={addFeedback}>
          {deviceLock && deviceLock.contactKey ? (
            <div className="feedback-already-reviewed-card" role="status">
              <div className="far-title">✅ Your Review is Recorded</div>
              <p className="far-desc">
                Thank you, <strong>{deviceLock.name || "Patient"}</strong>! You rated{" "}
                <strong>{deviceLock.rating || 5}★</strong>. Only <strong>1 review</strong> per user/device is permitted.
              </p>
              {/^verified patient/i.test(String(deviceLock.name || "")) && (
                <div className="far-rename-row" style={{ marginTop: "10px", display: "flex", gap: "8px" }}>
                  <input
                    type="text"
                    value={fixLockName}
                    onChange={(e) => setFixLockName(e.target.value)}
                    placeholder="Enter your real name..."
                    style={{ flex: 1, height: "38px", padding: "0 10px", borderRadius: "10px", border: "1.5px solid #2563EB", fontSize: "14px" }}
                  />
                  <button
                    type="button"
                    onClick={handleRenameLockedReview}
                    className="gr-post-btn"
                    style={{ padding: "0 14px", height: "38px", width: "auto" }}
                  >
                    Save Name
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="gr-star-picker-card">
                <div className="star-rating" role="radiogroup" aria-label="Select Star Rating">
                  <div className="star-rating-stars">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        className={star <= activeRatingNum ? "star active" : "star"}
                        onClick={() => { setReviewErrorMsg(""); setFeedbackForm({ ...feedbackForm, rating: star }); }}
                        aria-label={`Rate ${star} out of 5 stars`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <div className="star-rating-label">{ratingLabels[activeRatingNum]}</div>
                </div>
              </div>

              <div className="gr-name-email-grid">
                <label className="gr-review-name-label">
                  Your Name
                  <input
                    type="text"
                    name="reviewerName"
                    value={feedbackForm.name}
                    onChange={(e) => { setReviewErrorMsg(""); setFeedbackForm({ ...feedbackForm, name: e.target.value }); }}
                    placeholder="Enter your name"
                  />
                </label>
              </div>

              <label className="gr-review-textarea-label">
                Enter Your Review / Recovery Feedback
                <textarea
                  name="quote"
                  value={feedbackForm.quote}
                  onChange={(e) => { setReviewErrorMsg(""); setFeedbackForm({ ...feedbackForm, quote: e.target.value }); }}
                  placeholder="Write your review or recovery experience here..."
                  rows="3"
                />
              </label>

              <button type="submit" disabled={submittingReview} className="gr-post-btn">
                {submittingReview
                  ? "Posting..."
                  : (feedbackForm.quote.trim()
                    ? `💬 Post Feedback & ${activeRatingNum}★ Review`
                    : `⭐ Post ${activeRatingNum}★ Star Rating`)}
              </button>
            </>
          )}

          {reviewErrorMsg && (
            <div className="feedback-error-banner" role="alert">
              ⚠️ {reviewErrorMsg}
            </div>
          )}
          {reviewSubmittedMsg && (
            <div className="feedback-submitted-banner" role="status">
              {reviewSubmittedMsg}
            </div>
          )}
        </form>
      </div>

      {/* Separated Filter Tabs + Running Carousel Right Underneath */}
      <div className="gr-reviews-feed-wrap">
        <div className="review-filter-pills" role="tablist" aria-label="Filter patient reviews">
          <button
            type="button"
            className={`review-filter-pill ${reviewFilter === "all" ? "active" : ""}`}
            onClick={() => setReviewFilter("all")}
          >
            All ({totalReviewsCount})
          </button>
          <button
            type="button"
            className={`review-filter-pill ${reviewFilter === "stars" ? "active" : ""}`}
            onClick={() => setReviewFilter("stars")}
          >
            ⭐ Ratings ({starOnlyCount})
          </button>
          <button
            type="button"
            className={`review-filter-pill ${reviewFilter === "written" ? "active" : ""}`}
            onClick={() => setReviewFilter("written")}
          >
            💬 Feedback ({writtenFeedbackCount})
          </button>
        </div>

        {filteredReviews.length === 0 ? (
          <div className="testimonial-empty-box">
            <strong>{totalReviewsCount === 0 ? "0 Reviews Yet" : "No reviews in this filter yet"}</strong>
            <span>
              {totalReviewsCount === 0
                ? "Tap the stars right above to submit the first verified rating."
                : "Switch tabs above to view all ratings and feedback."}
            </span>
          </div>
        ) : (
          <div
            className={`testimonial-window ${isMarqueePaused ? "is-paused" : ""}`}
            aria-label="Continuous Patient Reviews Carousel (Hover to Pause)"
            onMouseEnter={() => setIsMarqueePaused(true)}
            onMouseLeave={() => setIsMarqueePaused(false)}
            onTouchStart={() => setIsMarqueePaused(true)}
            onTouchEnd={() => setIsMarqueePaused(false)}
          >
            <div
              className={`testimonial-track ${filteredReviews.length < 3 ? "single-marquee-track" : ""}`}
              style={isMarqueePaused ? { animationPlayState: "paused" } : undefined}
            >
              {marqueeItems.map((rev, index) => {
                const starCount = Math.min(5, Math.max(1, Number(rev.rating || 5)));
                const initials = String(rev.name || "P").trim().split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase() || "P";
                const isWritten = rev.reviewType === "written_review";
                return (
                  <article className="testimonial-card" key={`${rev.id || rev.name}-${index}`}>
                    <div className="tc-top-row">
                      <div className="tc-avatar">{initials}</div>
                      <div className="tc-user-meta">
                        <h3>{rev.name}</h3>
                        <span>{isWritten ? "💬 Feedback Review" : "⭐ Quick Star Rating"}</span>
                      </div>
                      <span className="tc-verified-pill">✓ Verified</span>
                    </div>
                    <div className="stars">{"★".repeat(starCount)}{"☆".repeat(5 - starCount)}</div>
                    <p>“{rev.quote}”</p>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Footer({ onOpenDoctorPortal, onOpenPatientPortal, isDark = false }) {
  const [clinicLoc, setClinicLoc] = useState(() => {
    try {
      const saved = localStorage.getItem("vindhy_clinic_location");
      if (saved) return JSON.parse(saved);
    } catch (e) { }
    return CLINIC_EXACT_LOCATION;
  });

  useEffect(() => {
    const handleLocUpdate = (e) => {
      if (e.detail) setClinicLoc(e.detail);
    };
    window.addEventListener("clinic-location-updated", handleLocUpdate);
    return () => window.removeEventListener("clinic-location-updated", handleLocUpdate);
  }, []);

  const lat = parseFloat(clinicLoc.lat) || CLINIC_EXACT_LOCATION.lat;
  const lng = parseFloat(clinicLoc.lng) || CLINIC_EXACT_LOCATION.lng;

  return (
    <footer id="contact" className="site-footer">
      <div className="footer-inner">
        <div className="footer-col brand-col">
          <div className="footer-brand">
            <ClinicLogo isDark={true} />
            <h2>DR. SATYAM VISHWAKARMA</h2>
          </div>
          <p className="footer-credentials">Consultant Physiotherapist | DPT, BPT, CCYP (BHU)</p>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "rgba(255, 255, 255, 0.16)", border: "1.5px solid rgba(255, 255, 255, 0.42)", borderRadius: "20px", padding: "4px 10px", margin: "6px 0 10px", color: "#FFFFFF", fontSize: "11.5px", fontWeight: "800" }}>
            <span>⭐</span>
            <span>7+ Years Clinical Excellence</span>
          </div>
          <a
            href={clinicLoc.shareUrl || clinicLoc.mapUrl || CLINIC_SHARE_URL}
            target="_blank"
            rel="noreferrer"
            className="footer-address"
            style={{ textDecoration: "none", display: "block" }}
          >
            📍 {clinicLoc.address || clinicAddress} ↗
          </a>
          <div style={{ fontSize: "11.5px", color: "#BFDBFE", fontWeight: "700", marginTop: "3px" }}>
            👆 Click address above to open and see exact location on Google Maps
          </div>

          {/* Social Media Follow Section */}
          <div style={{ marginTop: "12px" }}>
            <h4 style={{ color: "#ffffff", fontSize: "12.5px", fontWeight: "700", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Follow Dr. Satyam</h4>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <a
                href="https://www.instagram.com/vindhydrsatyam1/"
                target="_blank"
                rel="noreferrer"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 12px",
                  borderRadius: "20px",
                  background: "linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)",
                  color: "#ffffff",
                  fontSize: "12px",
                  fontWeight: "700",
                  textDecoration: "none",
                  boxShadow: "0 2px 8px rgba(220, 39, 67, 0.3)"
                }}
              >
                <InstagramIcon />
                <span>Instagram</span>
              </a>
              <a
                href="https://www.facebook.com/vindhydrsatyam1"
                target="_blank"
                rel="noreferrer"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 12px",
                  borderRadius: "20px",
                  background: "#1877f2",
                  color: "#ffffff",
                  fontSize: "12px",
                  fontWeight: "700",
                  textDecoration: "none",
                  boxShadow: "0 2px 8px rgba(24, 119, 242, 0.3)"
                }}
              >
                <FacebookIcon />
                <span>Facebook</span>
              </a>
              <a
                href={`https://api.whatsapp.com/send?phone=91${phoneWhatsApp}&text=${encodeURIComponent("Hello Dr. Satyam Vishwakarma, I want to connect regarding physiotherapy appointment.")}`}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 12px",
                  borderRadius: "20px",
                  background: "#25D366",
                  color: "#ffffff",
                  fontSize: "12px",
                  fontWeight: "700",
                  textDecoration: "none",
                  boxShadow: "0 2px 8px rgba(37, 211, 102, 0.3)"
                }}
              >
                <WhatsAppIcon />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
        <div className="footer-col contact-col">
          <h3>Clinic Contact & Timings</h3>
          <a href={`tel:${phonePrimary}`} className="footer-link"><CallIcon /> Call: +91 9793093316</a>
          <a href={`https://api.whatsapp.com/send?phone=91${phoneWhatsApp}&text=${encodeURIComponent("Hello Dr. Satyam Vishwakarma, I want to connect regarding physiotherapy appointment.")}`} target="_blank" rel="noreferrer" className="footer-link"><WhatsAppIcon /> WhatsApp: +91 9793093316</a>
          <div className="footer-hours">
            🗓️ Monday – Saturday<br />
            ⏰ 9:00 AM – 8:00 PM
          </div>
        </div>
        <div className="footer-col services-col">
          <h3>Key Clinical Services</h3>
          <a href="#treatments">Spine & Sciatica Care</a>
          <a href="#treatments">Hijama & Cupping Therapy</a>
          <a href="#treatments">Paralysis & Neuro Rehab</a>
          <a href="#treatments">Pediatric (CP Child) Care</a>
          <a href="#treatments">Sports Injury Conditioning</a>
          <a href="#treatments">Post-Surgical Joint Rehab</a>
        </div>
        <div className="footer-col map-col">
          <h3>Clinic Location</h3>
          <ClinicLeafletMap
            lat={lat}
            lng={lng}
            address={clinicLoc.address || clinicAddress}
            height="150px"
          />
          <a
            href={clinicLoc.shareUrl || clinicLoc.mapUrl || CLINIC_SHARE_URL}
            target="_blank"
            rel="noreferrer"
            className="footer-map-link"
          >
            ↗ Open in Google Maps
          </a>
          <div style={{ fontSize: "11.5px", color: "#BFDBFE", fontWeight: "700", marginTop: "4px" }}>
            👆 Click to open and see exact location on Google Maps
          </div>
        </div>
      </div>
      <div className="footer-bottom-bar">
        <p>© {new Date().getFullYear()} Vindhy Physiotherapy & Rehab Center. All rights reserved. Dr. Satyam Vishwakarma (DPT, BPT, CCYP BHU) • 7+ Years Experience.</p>
      </div>
    </footer>
  );
}

function AppDownloadModal({ isOpen, onClose, deferredPrompt, onInstalled }) {
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.body.classList.add("modal-open");
      document.documentElement.classList.add("modal-open");
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    } else {
      document.body.classList.remove("modal-open");
      document.documentElement.classList.remove("modal-open");
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    }
    return () => {
      document.body.classList.remove("modal-open");
      document.documentElement.classList.remove("modal-open");
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDownload = async () => {
    const promptToUse = deferredPrompt || window.deferredPWAInstallPrompt;
    if (promptToUse) {
      try {
        promptToUse.prompt();
        const choice = await promptToUse.userChoice;
        if (choice && choice.outcome === 'accepted') {
          sessionStorage.setItem('vindhy_download_prompt_dismissed', 'true');
          localStorage.setItem('vindhy_app_installed', 'true');
          if (onInstalled) onInstalled();
        }
      } catch (err) {
        console.log("Install prompt error:", err);
      }
      onClose();
    } else if (isIOS) {
      localStorage.setItem('vindhy_app_installed', 'true');
      if (onInstalled) onInstalled();
      onClose();
    } else {
      localStorage.setItem('vindhy_app_installed', 'true');
      if (onInstalled) onInstalled();
      alert("📲 To install Vindhy Physio App on Android:\n1. Tap the three dots (⋮) in Chrome (top right)\n2. Select 'Install app' or 'Add to Home screen'\n3. Tap 'Install'");
      onClose();
    }
  };

  const handleIOSGotIt = () => {
    localStorage.setItem('vindhy_app_installed', 'true');
    if (onInstalled) onInstalled();
    onClose();
  };

  return (
    <div className="app-download-modal-overlay" onClick={onClose}>
      <div className="app-download-card" onClick={(e) => e.stopPropagation()}>
        <button className="download-modal-close" onClick={onClose} aria-label="Close download popup" title="Close">✕</button>

        <div className="app-download-header">
          <img
            src="/icon-192.png?v=6"
            alt="Vindhy Physio"
            className="app-download-logo"
            style={{ borderRadius: "14px", background: "#000b14" }}
          />
          <div className="app-download-meta">
            <h3>Download Vindhy Physio 📱</h3>
            <span className="app-download-badge">Vindhy Physio • Official App</span>
          </div>
        </div>

        <ul className="app-download-benefits">
          <li>✓ Instant 1-Tap access to Patient &amp; Doctor Portals + PDF Receipts</li>
          <li>✓ Automatic app update alerts &amp; fast cloud clinic sync</li>
        </ul>

        {isIOS ? (
          <div className="ios-install-steps">
            <strong>📲 How to Install Vindhy Physio on iPhone:</strong>
            <ol>
              <li>Tap <strong>Share</strong> <span className="ios-icon">⎋</span> in Safari</li>
              <li>Tap <strong>Add to Home Screen</strong> <span className="ios-icon">⊞</span></li>
              <li>Tap <strong>Add</strong> ("Vindhy Physio") at top right</li>
            </ol>
            <div className="download-modal-actions" style={{ marginTop: "12px" }}>
              <button className="primary-btn download-btn" onClick={handleIOSGotIt} style={{ width: "100%", justifyContent: "center" }}>
                Got It & Continue
              </button>
            </div>
          </div>
        ) : (
          <div className="android-install-flow">
            <div className="download-modal-actions" style={{ marginBottom: "10px" }}>
              <button className="primary-btn download-btn" onClick={handleDownload} style={{ width: "100%", justifyContent: "center" }}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" style={{ marginRight: "6px" }}>
                  <path d="M17.523 15.3414c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.551 0 .9993.4482.9993.9993.0001.5511-.4482.9997-.9993.9997m-11.046 0c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.5511 0 .9993.4482.9993.9993 0 .5511-.4482.9997-.9993.9997m11.4045-6.02l1.9973-3.4592a.416.416 0 00-.1521-.5676.416.416 0 00-.5676.1521l-2.0223 3.503C15.5902 8.4114 13.8533 8.081 12 8.081s-3.5902.3304-5.1367.8687L4.841 5.4467a.4161.4161 0 00-.5677-.1521.4157.4157 0 00-.1521.5676l1.9973 3.4592C2.6889 11.1867.3432 14.6589 0 18.761h24c-.3432-4.1021-2.6889-7.5743-6.1185-9.4396" />
                </svg>
                Install Vindhy Physio App Now
              </button>
            </div>
            <div style={{ fontSize: "11.5px", color: "#64748b", background: "var(--panel, #f1f5f9)", padding: "8px 10px", border: "1px solid var(--line, #e2e8f0)", borderRadius: "8px", textAlign: "left", lineHeight: "1.35" }}>
              <strong>💡 Quick Android Tip:</strong> If install prompt doesn't open automatically, tap Chrome menu <strong>(⋮ top right)</strong> and select <strong>"Install Vindhy Physio"</strong> or <strong>"Add to Home screen"</strong>.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}



function WhatsAppFloating() {
  return (
    <div className="floating-contact-dock" aria-label="Quick Contact Buttons">
      <a
        href={`tel:${phonePrimary}`}
        className="fcd-btn fcd-call"
        aria-label="Call Dr. Satyam Vishwakarma"
        title="Direct Call: +91 9793093316"
      >
        <CallIcon />
      </a>
      <a
        href={`https://api.whatsapp.com/send?phone=91${phoneWhatsApp}&text=${encodeURIComponent("Hello Dr. Satyam Vishwakarma, I would like to book a physiotherapy consultation.")}`}
        target="_blank"
        rel="noreferrer"
        className="fcd-btn fcd-wa"
        aria-label="Chat on WhatsApp with Dr. Satyam Vishwakarma"
        title="WhatsApp: +91 9793093316"
      >
        <WhatsAppIcon />
      </a>
    </div>
  );
}

function AutoEnquiryModal({ isOpen, onClose }) {
  const [form, setForm] = useState({
    name: "",
    phone: "",
    painArea: "Spine & Back Pain (Sciatica / Slip Disc)",
    appointmentDate: new Date().toISOString().split("T")[0],
    concern: ""
  });
  const [status, setStatus] = useState("idle"); // idle, loading, success, error, invalid

  useEffect(() => {
    if (isOpen) {
      document.body.classList.add("modal-open");
      document.documentElement.classList.add("modal-open");
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    } else {
      document.body.classList.remove("modal-open");
      document.documentElement.classList.remove("modal-open");
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    }
    return () => {
      document.body.classList.remove("modal-open");
      document.documentElement.classList.remove("modal-open");
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const update = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanPhone = form.phone.replace(/\D/g, "");
    if (!form.name.trim() || !/^[6-9]\d{9}$/.test(cleanPhone)) {
      setStatus("invalid");
      return;
    }
    setStatus("loading");
    try {
      await api.createEnquiry({
        name: form.name.trim(),
        age: "",
        phone: cleanPhone,
        painArea: form.painArea,
        appointmentDate: form.appointmentDate || new Date().toISOString().split("T")[0],
        concern: form.concern.trim() || "Website Consultation Booking Form",
        duration: "Direct Online Booking"
      });
      setStatus("success");
      try {
        sessionStorage.setItem("vindhy_auto_enquiry_dismissed", "true");
      } catch (e) { }
    } catch (err) {
      console.error(err);
      setStatus("error");
    }
  };

  return (
    <div className="auto-enquiry-overlay" onClick={onClose}>
      <div className="auto-enquiry-card" onClick={(e) => e.stopPropagation()}>
        <button
          className="auto-enquiry-close-btn"
          onClick={onClose}
          title="Close and cancel"
          aria-label="Close consultation popup"
        >
          ✕
        </button>

        <div className="auto-enquiry-badge">
          <span>🩺 Consultation Booking</span>
        </div>

        <h3 className="auto-enquiry-title">Book Your Physiotherapy Consultation</h3>
        <p className="auto-enquiry-desc">
          Fill your details below. Dr. Satyam Vishwakarma &amp; clinic reception will confirm your slot.
        </p>

        {status === "success" ? (
          <div className="auto-enquiry-status success" style={{ textAlign: "center", padding: "16px 12px" }}>
            <div style={{ fontSize: "28px", marginBottom: "6px" }}>🎉</div>
            <div style={{ fontWeight: "800", fontSize: "16px", color: "#10b981", marginBottom: "4px" }}>
              Consultation Request Received!
            </div>
            <p style={{ margin: "0 0 14px 0", fontSize: "12.5px", color: "var(--text-secondary)", lineHeight: "1.4" }}>
              Dr. Satyam Vishwakarma and clinic reception will contact you at <strong>+91 {form.phone}</strong> shortly.
            </p>
            <a
              href={`https://api.whatsapp.com/send?phone=91${phoneWhatsApp}&text=${encodeURIComponent(`Hello Dr. Satyam Vishwakarma, I booked a consultation on your website:\n\n👤 Name: ${form.name}\n📞 Phone: +91 ${form.phone}\n🩺 Problem: ${form.painArea}\n📅 Preferred Date: ${form.appointmentDate}`)}`}
              target="_blank"
              rel="noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                background: "#25D366",
                color: "#ffffff",
                padding: "10px 16px",
                borderRadius: "8px",
                fontSize: "13px",
                fontWeight: "700",
                textDecoration: "none",
                width: "100%",
                boxSizing: "border-box"
              }}
            >
              <WhatsAppIcon /> Open WhatsApp Confirmation ➔
            </a>
            <button
              type="button"
              onClick={onClose}
              style={{
                marginTop: "12px",
                background: "none",
                border: "none",
                color: "var(--muted)",
                fontSize: "12px",
                cursor: "pointer",
                textDecoration: "underline"
              }}
            >
              Close &amp; Explore Website
            </button>
          </div>
        ) : (
          <form className="auto-enquiry-form" onSubmit={handleSubmit}>
            <label className="auto-enquiry-field">
              Patient Full Name *
              <input
                type="text"
                name="name"
                required
                value={form.name}
                onChange={update}
                placeholder="e.g. Rahul Sharma"
                autoComplete="name"
              />
            </label>

            <label className="auto-enquiry-field">
              Mobile Number *
              <div className="auto-enquiry-phone-row">
                <span>+91</span>
                <input
                  type="tel"
                  name="phone"
                  required
                  maxLength="10"
                  inputMode="numeric"
                  value={form.phone}
                  onChange={update}
                  placeholder="9876543210"
                  autoComplete="tel"
                />
              </div>
            </label>

            <label className="auto-enquiry-field">
              Pain Area / Clinical Problem *
              <select name="painArea" value={form.painArea} onChange={update}>
                <option value="Spine & Back Pain (Sciatica / Slip Disc)">Lower Back Pain / Sciatica / Slip Disc</option>
                <option value="Cervical & Neck Spondylosis">Neck &amp; Cervical Pain / Spondylosis</option>
                <option value="Knee Pain & Arthritis / ACL">Knee Pain &amp; Arthritis / ACL Rehab</option>
                <option value="Cupping Therapy / Hijama">Cupping Therapy / Hijama Pain Relief</option>
                <option value="Frozen Shoulder & Shoulder Pain">Frozen Shoulder &amp; Rotator Cuff</option>
                <option value="Sports Injury Recovery">Sports Injury &amp; Ligament Recovery</option>
                <option value="Paralysis & Neuro Rehabilitation">Paralysis &amp; Neuro Recovery</option>
                <option value="Post-Surgical Rehabilitation">Post-Surgical Knee / Spine Rehab</option>
                <option value="Other Clinical Condition">Other Pain / Clinical Consultation</option>
              </select>
            </label>

            <label className="auto-enquiry-field">
              Preferred Date of Visit *
              <input
                type="date"
                name="appointmentDate"
                required
                value={form.appointmentDate}
                min={new Date().toISOString().split("T")[0]}
                onChange={update}
              />
            </label>

            <button
              type="submit"
              className="auto-enquiry-submit-btn"
              disabled={status === "loading"}
            >
              {status === "loading" ? "Submitting..." : "Confirm Free Consultation ➔"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function getReviewPrefillNameFromUrl() {
  if (typeof window === "undefined") return "";
  try {
    const searchParams = new URLSearchParams(window.location.search || "");
    const hashStr = String(window.location.hash || "");
    const hashQueryIdx = hashStr.indexOf("?");
    const hashParams = hashQueryIdx >= 0 ? new URLSearchParams(hashStr.slice(hashQueryIdx + 1)) : null;
    const raw =
      searchParams.get("pt") ||
      searchParams.get("patient") ||
      searchParams.get("name") ||
      (hashParams && (hashParams.get("pt") || hashParams.get("patient") || hashParams.get("name"))) ||
      "";
    return String(raw || "").trim().slice(0, 60);
  } catch (e) {
    return "";
  }
}

function isReviewDeepLinkUrl() {
  if (typeof window === "undefined") return false;
  const h = String(window.location.hash || "").toLowerCase();
  const s = String(window.location.search || "").toLowerCase();
  return (
    h.startsWith("#reviews") ||
    h.startsWith("#review") ||
    h.startsWith("#feedback") ||
    s.includes("review=1")
  );
}

function App() {
  const [showDoctorPortal, setShowDoctorPortal] = useState(() => {
    if (typeof window === "undefined") return false;
    if (isReviewDeepLinkUrl()) return false;
    const hash = window.location.hash;
    const path = window.location.pathname;
    const saved = localStorage.getItem("active_portal");
    if (hash === "#doctor" || path.startsWith("/doctor")) return true;
    if (hash === "#patient" || path.startsWith("/patient")) return false;
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    if (isStandalone && saved !== "patient" && saved !== "closed" && isDoctorSessionValid()) {
      return true;
    }
    return saved === "doctor";
  });
  const [showPatientPortal, setShowPatientPortal] = useState(() => {
    if (typeof window === "undefined") return false;
    if (isReviewDeepLinkUrl()) return false;
    const hash = window.location.hash;
    const path = window.location.pathname;
    const saved = localStorage.getItem("active_portal");
    if (hash === "#doctor" || path.startsWith("/doctor")) return false;
    if (hash === "#patient" || path.startsWith("/patient")) return true;
    if (saved === "doctor" || saved === "closed") return false;
    return saved === "patient";
  });
  const [showExercisePortal, setShowExercisePortal] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.location.hash === "#exercises";
  });
  const [showAutoEnquiry, setShowAutoEnquiry] = useState(false);
  const [isReviewOnlyMode, setIsReviewOnlyMode] = useState(() => isReviewDeepLinkUrl());

  const exitReviewOnlyMode = () => {
    setIsReviewOnlyMode(false);
    try {
      const url = new URL(window.location.href);
      url.hash = "";
      url.searchParams.delete("review");
      url.searchParams.delete("pt");
      window.history.replaceState(null, "", url.pathname + url.search);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) { }
  };

  // Direct #reviews / #reviews?pt=... deep link handler: keeps #reviews in its own place and scrolls directly there
  useEffect(() => {
    const focusReviewSectionIfLinked = () => {
      const matched = isReviewDeepLinkUrl();
      setIsReviewOnlyMode(matched);
      if (!matched) return;
      setShowDoctorPortal(false);
      setShowPatientPortal(false);
      setShowExercisePortal(false);
      setShowAutoEnquiry(false);
      setShowDownloadModal(false);
      const scrollToReviews = () => {
        const el = document.getElementById("reviews");
        if (el) {
          el.scrollIntoView({ behavior: "instant", block: "start" });
          window.dispatchEvent(new Event("scroll"));
        }
      };
      setTimeout(scrollToReviews, 50);
      setTimeout(scrollToReviews, 220);
      setTimeout(scrollToReviews, 480);
    };
    focusReviewSectionIfLinked();
    window.addEventListener("hashchange", focusReviewSectionIfLinked);
    return () => window.removeEventListener("hashchange", focusReviewSectionIfLinked);
  }, []);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [isAppInstalled, setIsAppInstalled] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true ||
      localStorage.getItem("vindhy_app_installed") === "true"
    );
  });
  const [isMobileDevice, setIsMobileDevice] = useState(() => {
    if (typeof window === "undefined") return false;
    return /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) || window.innerWidth <= 768;
  });

  const themeProps = useTheme();

  const scrollWebsiteToTopNow = () => {
    try {
      document.body.classList.remove("portal-active", "modal-open");
      document.documentElement.classList.remove("modal-open");
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      });
      setTimeout(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }, 45);
    } catch (_) {}
  };

  const openDoctorPortal = () => {
    try {
      localStorage.setItem("active_portal", "doctor");
      window.location.hash = "doctor";
    } catch (e) { }
    setShowDoctorPortal(true);
    setShowPatientPortal(false);
    setShowExercisePortal(false);
  };

  const closeDoctorPortal = () => {
    try {
      localStorage.setItem("active_portal", "closed");
      if (window.location.hash === "#doctor") {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    } catch (e) { }
    setShowDoctorPortal(false);
    scrollWebsiteToTopNow();
  };

  const openPatientPortal = () => {
    try {
      localStorage.setItem("active_portal", "patient");
      window.location.hash = "patient";
    } catch (e) { }
    setShowPatientPortal(true);
    setShowDoctorPortal(false);
    setShowExercisePortal(false);
  };

  const closePatientPortal = () => {
    try {
      localStorage.setItem("active_portal", "closed");
      if (window.location.hash === "#patient") {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    } catch (e) { }
    setShowPatientPortal(false);
    scrollWebsiteToTopNow();
  };

  const openExercisePortal = () => {
    try {
      window.location.hash = "exercises";
    } catch (e) { }
    setShowExercisePortal(true);
    setShowDoctorPortal(false);
    setShowPatientPortal(false);
  };

  const closeExercisePortal = () => {
    try {
      if (window.location.hash === "#exercises") {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    } catch (e) { }
    setShowExercisePortal(false);
    scrollWebsiteToTopNow();
  };

  // Anti-Inspect & Client Security Protections
  useEffect(() => {
    const handleContextMenu = (e) => {
      e.preventDefault();
      return false;
    };

    const handleKeyDown = (e) => {
      // F12
      if (e.key === 'F12' || e.keyCode === 123) {
        e.preventDefault();
        return false;
      }
      // Ctrl+Shift+I / Cmd+Option+I (Inspect DevTools)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'I' || e.key === 'i' || e.keyCode === 73)) {
        e.preventDefault();
        return false;
      }
      // Ctrl+Shift+J / Cmd+Option+J (Console)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'J' || e.key === 'j' || e.keyCode === 74)) {
        e.preventDefault();
        return false;
      }
      // Ctrl+Shift+C / Cmd+Option+C (Inspect Element)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'C' || e.key === 'c' || e.keyCode === 67)) {
        e.preventDefault();
        return false;
      }
      // Ctrl+U / Cmd+Option+U (View Page Source)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'U' || e.key === 'u' || e.keyCode === 85)) {
        e.preventDefault();
        return false;
      }
      // Ctrl+S / Cmd+S (Save Page)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'S' || e.key === 's' || e.keyCode === 83) && !e.shiftKey) {
        e.preventDefault();
        return false;
      }
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      window.deferredPWAInstallPrompt = e;
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    const handleAppInstalled = () => {
      setIsAppInstalled(true);
      localStorage.setItem('vindhy_app_installed', 'true');
      setShowDownloadModal(false);
    };
    window.addEventListener('appinstalled', handleAppInstalled);

    const handleResize = () => {
      setIsMobileDevice(/android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) || window.innerWidth <= 768);
    };
    window.addEventListener('resize', handleResize);

    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    const dismissed = sessionStorage.getItem('vindhy_download_prompt_dismissed');

    const isPortalActive =
      window.location.hash === "#doctor" ||
      window.location.hash === "#patient" ||
      window.location.pathname.startsWith("/doctor") ||
      window.location.pathname.startsWith("/patient") ||
      showDoctorPortal ||
      showPatientPortal;

    // App download modal removed per request (only quick scroll consultation popup remains active)

    const checkHash = () => {
      const hash = window.location.hash;
      const path = window.location.pathname;
      if (hash === "#doctor" || path.startsWith("/doctor")) {
        try { localStorage.setItem("active_portal", "doctor"); } catch (e) { }
        setShowDoctorPortal(true);
        setShowPatientPortal(false);
        setShowExercisePortal(false);
        setShowDownloadModal(false);
      } else if (hash === "#patient" || path.startsWith("/patient")) {
        try { localStorage.setItem("active_portal", "patient"); } catch (e) { }
        setShowPatientPortal(true);
        setShowDoctorPortal(false);
        setShowExercisePortal(false);
        setShowDownloadModal(false);
      } else if (hash === "#exercises") {
        setShowExercisePortal(true);
        setShowDoctorPortal(false);
        setShowPatientPortal(false);
        setShowDownloadModal(false);
      } else if ((showDoctorPortal || showPatientPortal || showExercisePortal) && (!hash || hash === "#home")) {
        try { localStorage.setItem("active_portal", "closed"); } catch (e) { }
        setShowDoctorPortal(false);
        setShowPatientPortal(false);
        setShowExercisePortal(false);
        scrollWebsiteToTopNow();
      }
    };
    checkHash();
    window.addEventListener("hashchange", checkHash);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("hashchange", checkHash);
    };
  }, [isMobileDevice, isAppInstalled, showDoctorPortal, showPatientPortal, showExercisePortal]);

  // Mandatory 1-Time "Download Vindhy Physio App" Pop-up after visitor scrolls 1-2 times (stays quiet once closed)
  useEffect(() => {
    const isStandalone = typeof window !== "undefined" && (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true ||
      localStorage.getItem("vindhy_app_installed") === "true"
    );
    if (isStandalone || isAppInstalled) return;
    if (showDoctorPortal || showPatientPortal || showExercisePortal || isReviewDeepLinkUrl()) return;

    const alreadyDismissed =
      sessionStorage.getItem("vindhy_download_prompt_dismissed") === "true" ||
      localStorage.getItem("vindhy_download_prompt_dismissed") === "true";
    if (alreadyDismissed) return;

    let scrollCount = 0;
    let lastScrollY = window.scrollY || 0;
    let triggered = false;

    const handleScrollPrompt = () => {
      if (triggered || isReviewDeepLinkUrl()) return;
      const curY = window.scrollY || 0;
      if (curY > lastScrollY + 25) {
        scrollCount += 1;
        lastScrollY = curY;
      }
      if ((scrollCount >= 2 && curY > 140) || curY > 260) {
        triggered = true;
        setShowDownloadModal(true);
        window.removeEventListener("scroll", handleScrollPrompt);
      }
    };

    window.addEventListener("scroll", handleScrollPrompt, { passive: true });
    return () => window.removeEventListener("scroll", handleScrollPrompt);
  }, [isAppInstalled, showDoctorPortal, showPatientPortal, showExercisePortal]);

  const handleCloseAutoEnquiry = () => {
    try {
      sessionStorage.setItem("vindhy_auto_enquiry_dismissed", "true");
    } catch (e) { }
    setShowAutoEnquiry(false);
  };

  const handleDismissDownload = () => {
    try {
      sessionStorage.setItem("vindhy_download_prompt_dismissed", "true");
      localStorage.setItem("vindhy_download_prompt_dismissed", "true");
    } catch (e) { }
    setShowDownloadModal(false);
  };

  const isTabletOrPhone = typeof window !== "undefined" && (
    /android|iphone|ipad|ipod|mobile|tablet/i.test(navigator.userAgent) ||
    window.innerWidth <= 1024
  );
  const canShowDownloadBtn = isTabletOrPhone && !isAppInstalled && !showDoctorPortal && !showPatientPortal && !showExercisePortal;

  // Dismiss splash immediately at 0ms when React paints so opening app feels instant
  useEffect(() => {
    const splashEl = document.getElementById("vindhy-boot-splash");
    if (splashEl) {
      splashEl.style.opacity = "0";
      splashEl.style.pointerEvents = "none";
      if (splashEl.parentNode) splashEl.parentNode.removeChild(splashEl);
    }
    try {
      const metaColor = document.querySelector('meta[name="theme-color"]');
      if (metaColor) {
        const isDarkResolved = document.documentElement.getAttribute("data-theme") === "dark";
        metaColor.setAttribute("content", isDarkResolved ? "#0F1E3A" : "#1E3A5F");
      }
    } catch (_) { }
  }, []);

  useEffect(() => {
    const isPortalActive = showDoctorPortal || showPatientPortal || showExercisePortal;
    if (isPortalActive) {
      document.body.classList.add("portal-active");
      document.documentElement.classList.add("modal-open");
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    } else {
      document.body.classList.remove("portal-active");
      document.documentElement.classList.remove("modal-open");
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    }
    return () => {
      document.body.classList.remove("portal-active");
      document.documentElement.classList.remove("modal-open");
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, [showDoctorPortal, showPatientPortal, showExercisePortal]);

  // Smooth Bi-Directional Scroll-Reveal Observer: replays cleanly every time you scroll up or down without edge flicker
  useEffect(() => {
    if (showDoctorPortal || showPatientPortal || showExercisePortal || typeof window === "undefined") return;
    const els = Array.from(document.querySelectorAll(".scroll-reveal-el"));
    if (!els.length) return;

    const syncRevealInViewport = () => {
      const vh = window.innerHeight || 800;
      els.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < vh * 0.94 && r.bottom > 16) {
          el.classList.add("is-inview");
        } else if (r.bottom <= -12 || r.top >= vh + 12) {
          // Off-screen above or below -> reset so scrolling back up/down replays smoothly every time
          el.classList.remove("is-inview");
        }
      });
    };

    syncRevealInViewport();

    let obs;
    if (typeof IntersectionObserver !== "undefined") {
      obs = new IntersectionObserver(
        (entries) => {
          const vh = window.innerHeight || 800;
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-inview");
            } else {
              const r = entry.boundingClientRect;
              if (r.bottom <= -8 || r.top >= vh + 8) {
                entry.target.classList.remove("is-inview");
              }
            }
          });
        },
        { threshold: [0, 0.06], rootMargin: "0px 0px -12px 0px" }
      );
      els.forEach((el) => obs.observe(el));
    }

    let rafId = 0;
    const onScrollOrResize = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncRevealInViewport();
      });
    };

    document.addEventListener("scroll", onScrollOrResize, { capture: true, passive: true });
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });
    return () => {
      if (obs) obs.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener("scroll", onScrollOrResize, { capture: true });
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [showDoctorPortal, showPatientPortal, showExercisePortal, isReviewOnlyMode]);

  return (
    <div className={`app-root ${themeProps.resolvedTheme}`}>
      <AppUpdateNotifier />
      <Header
        onOpenDoctorPortal={openDoctorPortal}
        onOpenPatientPortal={openPatientPortal}
        onOpenExercisePortal={openExercisePortal}
        onOpenDownloadApp={() => setShowDownloadModal(true)}
        themeProps={themeProps}
      />
      <main>
        <Hero />
        <CareProcess />
        <Treatments />
        <BodyMap />
        <ClinicBookingSection />
        <Testimonials isReviewOnlyMode={isReviewOnlyMode} onExitReviewOnly={exitReviewOnlyMode} />
        <DoctorVisitingCard />
      </main>
      <Footer
        onOpenDoctorPortal={openDoctorPortal}
        onOpenPatientPortal={openPatientPortal}
        isDark={themeProps.isDark}
      />

      <WhatsAppFloating />

      <AutoEnquiryModal
        isOpen={showAutoEnquiry && !showDoctorPortal && !showPatientPortal && !showExercisePortal}
        onClose={handleCloseAutoEnquiry}
      />

      <AppDownloadModal
        isOpen={showDownloadModal && !showDoctorPortal && !showPatientPortal && !showExercisePortal}
        onClose={handleDismissDownload}
        deferredPrompt={deferredPrompt}
        onInstalled={() => {
          setIsAppInstalled(true);
          setShowDownloadModal(false);
        }}
      />

      {/* Dedicated Exercise Library Portal */}
      {showExercisePortal && (
        <ErrorBoundary fallbackMessage="Exercise Library Portal is ready. Tap to reload.">
          <ExercisePortal onClose={closeExercisePortal} />
        </ErrorBoundary>
      )}

      {/* Doctor Portal Modal / View */}
      {showDoctorPortal && (
        <ErrorBoundary fallbackMessage="Doctor Portal session is ready. Tap to reload.">
          <DoctorPortal
            onClose={closeDoctorPortal}
            themeProps={themeProps}
          />
        </ErrorBoundary>
      )}

      {/* Patient Recovery Portal Modal / View */}
      {showPatientPortal && (
        <ErrorBoundary fallbackMessage="Patient Health Portal session is ready. Tap to enter.">
          <PatientPortal
            onClose={closePatientPortal}
            themeProps={themeProps}
          />
        </ErrorBoundary>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
