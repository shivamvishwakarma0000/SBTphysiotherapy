import { jsPDF } from "jspdf";
import { CLINIC_LOGO_B64, DOCTOR_SIGNATURE_B64 } from "./pdfAssets.js";

export const getTodayISTDateObj = () => {
  const now = new Date();
  const istOffset = 5.5 * 60 * 60 * 1000;
  return new Date(now.getTime() + (now.getTimezoneOffset() * 60000) + istOffset);
};

export const getTodayISTString = () => {
  const istDate = getTodayISTDateObj();
  const y = istDate.getFullYear();
  const m = String(istDate.getMonth() + 1).padStart(2, '0');
  const d = String(istDate.getDate()).padStart(2, '0');
  return `${d}/${m}/${y}`;
};

export const getTodayISTIso = () => {
  const istDate = getTodayISTDateObj();
  const y = istDate.getFullYear();
  const m = String(istDate.getMonth() + 1).padStart(2, '0');
  const d = String(istDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getNowISTTimeStr = () => {
  try {
    return new Date()
      .toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      })
      .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
  } catch {
    const istDate = getTodayISTDateObj();
    let h = istDate.getHours();
    const min = String(istDate.getMinutes()).padStart(2, "0");
    const period = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${String(h).padStart(2, "0")}:${min} ${period}`;
  }
};

export const parseDateToTimestampIST = (d) => {
  if (!d) return 0;
  const cleaned = cleanDateOnly(d);
  const m = cleaned.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) {
    return Date.UTC(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10));
  }
  const parsed = Date.parse(String(d));
  return isNaN(parsed) ? 0 : parsed;
};

export const isSameDayIST = (dateVal, targetDate = null) => {
  if (!dateVal) return false;
  const raw = String(dateVal).trim();
  if (!raw || raw.includes("1899") || raw.includes("0000")) return false;
  const left = cleanDateOnly(raw);
  const right = targetDate ? cleanDateOnly(targetDate) : getTodayISTString();
  return Boolean(left && right && left === right);
};

export const cleanDateOnly = (d) => {
  if (!d) return getTodayISTString();
  let s = String(d).trim();

  // If string contains 1899 (Google Sheets time-only epoch artifact) or 0000, return today's clean date
  if (s.includes("1899") || s.includes("0000") || s === "0") {
    return getTodayISTString();
  }

  // If string contains year 2000 artifact (e.g. 26/11/2000 or 2000-11-26), correct to current year 2026
  if (s.includes("2000")) {
    s = s.replace(/2000/g, "2026");
  }

  // Already clean DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const day = String(dmyMatch[1]).padStart(2, '0');
    const month = String(dmyMatch[2]).padStart(2, '0');
    let year = dmyMatch[3];
    if (year === "2000" || parseInt(year, 10) < 2024) year = "2026";
    return `${day}/${month}/${year}`;
  }

  // YYYY-MM-DD or YYYY/MM/DD
  const ymdMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymdMatch) {
    let year = ymdMatch[1];
    if (year === "2000" || parseInt(year, 10) < 2024) year = "2026";
    const month = String(ymdMatch[2]).padStart(2, '0');
    const day = String(ymdMatch[3]).padStart(2, '0');
    return `${day}/${month}/${year}`;
  }

  if (s.includes("GMT") || s.includes("T") || s.length > 10) {
    const parsed = new Date(s);
    if (!isNaN(parsed.getTime()) && parsed.getFullYear() > 1900) {
      let year = parsed.getFullYear();
      if (year === 2000 || year < 2024) year = 2026;
      const month = String(parsed.getMonth() + 1).padStart(2, '0');
      const day = String(parsed.getDate()).padStart(2, '0');
      return `${day}/${month}/${year}`;
    }
  }

  if (s.match(/[-/]00$/)) {
    s = s.replace(/[-/]00$/, "/2026");
  }

  return s.length > 10 ? s.slice(0, 10) : s;
};

export const cleanTimeOnly = (t) => {
  if (!t) return "";
  const s = String(t).trim();
  if (!s) return "";

  // Handle Google Sheets 1899 Date serial artifact (ISO GMT string like 1899-12-30T13:18:50.000Z)
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      try {
        // Use LMT correction if year <= 1900 (Google Sheets stores 1899-12-30 at LMT +05:21:10 instead of IST +05:30)
        const baseMs = d.getFullYear() <= 1900 ? d.getTime() + ((5 * 60 + 21) * 60000) : d.getTime() + ((5 * 60 + 30) * 60000);
        const shifted = new Date(baseMs);
        let h = shifted.getUTCHours();
        const m = String(shifted.getUTCMinutes()).padStart(2, "0");
        const period = h >= 12 ? "PM" : "AM";
        h = h % 12 || 12;
        return `${String(h).padStart(2, "0")}:${m} ${period}`;
      } catch (_) {}
    }
  }

  // 1. Check if already clean 12-hr with AM/PM like "08:58 PM" or "8:58 pm"
  const ampmMatch = s.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)/i);
  if (ampmMatch) {
    let hr = parseInt(ampmMatch[1], 10);
    hr = hr % 12 || 12;
    return `${String(hr).padStart(2, "0")}:${ampmMatch[2]} ${ampmMatch[3].toUpperCase()}`;
  }

  // 2. Check 24-hr time like "20:58:00" or within Date string (e.g. Sat Dec 30 1899 19:33:00 GMT+0521)
  const time24Match = s.match(/(\d{1,2}):(\d{2})(?::\d{2})?/);
  if (time24Match) {
    let hours = parseInt(time24Match[1], 10);
    const mins = time24Match[2];
    const period = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    return `${String(hours).padStart(2, "0")}:${mins} ${period}`;
  }
  return s.length > 20 ? "" : s;
};

export const formatVisitDateTimeDisplay = (dateStr, timeStr) => {
  const d = cleanDateOnly(dateStr);
  const t = cleanTimeOnly(timeStr || dateStr);
  if (d && t) return `${d} (${t})`;
  if (d) return `${d}`;
  if (t) return `${t}`;
  return new Date().toISOString().slice(0, 10);
};

export const cleanFeeAmount = (val, defaultVal = "200") => {
  if (val === undefined || val === null || val === "") return defaultVal;
  const s = String(val).trim();
  if (s === "0" || s.toLowerCase().includes("pkg") || s.toLowerCase().includes("package") || s.toLowerCase().includes("free")) {
    return "0";
  }
  const num = s.replace(/[^0-9]/g, "");
  return num || defaultVal;
};

export const buildReceiptPDF = (receipt) => {
  const { patient, visit } = receipt;
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  // Dark Header Banner
  doc.setFillColor(7, 25, 39);
  doc.rect(0, 0, 210, 44, "F");

  // Clinic Official Receipt Logo
  try {
    if (CLINIC_LOGO_B64) {
      doc.addImage(CLINIC_LOGO_B64, "PNG", 14, 5.5, 58, 20.0);
    }
  } catch (err) {
    console.log("Could not render logo in PDF:", err);
  }

  // Emerald & Gold Accent Lines
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 44, 105, 2.5, "F");
  doc.setFillColor(234, 179, 8);
  doc.rect(105, 44, 105, 2.5, "F");

  // Address & Phone below logo on left
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(200, 220, 230);
  doc.text("Vindhy Physiotherapy & Rehab Center, Atal Chauraha (Amravati), Vindhyachal, Mirzapur (U.P.) 231001", 14, 32);
  doc.text("Phone: +91 9793093316  |  WhatsApp: +91 9793093316", 14, 38);

  // Doctor Details on Top Right
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text("DR. SATYAM VISHWAKARMA", 196, 16, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(180, 210, 220);
  doc.text("Consultant Physiotherapist", 196, 22, { align: "right" });
  doc.text("Reg. No: PHY/11123", 196, 28, { align: "right" });
  doc.text("Regd. Clinical Practitioner", 196, 34, { align: "right" });

  // Document Title
  const isPackage = String(visit.reason || "").toLowerCase().includes("package") || String(visit.treatmentNotes || "").toLowerCase().includes("package");
  const isPerDay = (visit.visitNumber || 1) > 1;
  const receiptDocTitle = isPackage
    ? "OFFICIAL CLINICAL REHABILITATION PACKAGE RECEIPT"
    : (isPerDay ? `OFFICIAL CLINICAL SESSION RECEIPT (VISIT #${visit.visitNumber || 1})` : "OFFICIAL PATIENT REGISTRATION & CONSULTATION RECEIPT");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12.5);
  doc.setTextColor(7, 25, 39);
  doc.text(receiptDocTitle, 105, 56, { align: "center" });

  // Summary Box
  const receiptNo = visit.receiptNumber || `VPR-REC-${patient.patientId || "PT"}-V${visit.visitNumber || 1}-${cleanDateOnly(visit.date).replace(/[^0-9]/g, "")}`;
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(15, 61, 180, 19, 2, 2, "FD");

  doc.setFontSize(9);
  doc.setTextColor(7, 25, 39);
  doc.setFont("helvetica", "bold");
  doc.text(`Receipt No: ${receiptNo}`, 20, 68);
  doc.setFont("helvetica", "normal");
  doc.text(`Patient ID: ${patient.patientId}`, 130, 68);
  doc.text(`Visit No: #${visit.visitNumber || 1} (Day ${visit.visitNumber || 1})`, 20, 75);
  const displayReceiptDate = cleanDateOnly(visit.date);
  const displayReceiptTime = cleanTimeOnly(visit.time) || getNowISTTimeStr();
  doc.text(`Date & Time: ${displayReceiptDate} (${displayReceiptTime})`, 125, 75);

  // Demographics Section Box
  doc.roundedRect(15, 84, 180, 132, 2, 2, "D");

  // Subsection 1: Patient Information
  doc.setFillColor(220, 240, 235);
  doc.rect(15, 86, 180, 7.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(10, 80, 60);
  doc.text("1. PATIENT DEMOGRAPHICS", 20, 91.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);

  doc.text("Full Name:", 20, 101);
  doc.setFont("helvetica", "bold");
  doc.text(patient.name, 60, 101);
  doc.setFont("helvetica", "normal");

  doc.text("Age / Gender:", 120, 101);
  doc.text(`${patient.age} Yrs / ${patient.gender}`, 155, 101);

  doc.text("Contact Phone:", 20, 109);
  doc.text(`+91 ${patient.phone}`, 60, 109);

  doc.text("Alternate Phone:", 120, 109);
  doc.text(patient.altPhone ? `+91 ${patient.altPhone}` : "N/A", 155, 109);

  doc.text("Address:", 20, 117);
  doc.text(patient.address || "Vindhyachal, Mirzapur", 60, 117);

  doc.text("Total Visits to Date:", 120, 117);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(16, 185, 129);
  doc.text(`${patient.totalVisits || 1} Completed Visit(s)`, 155, 117);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(30, 41, 59);

  // Subsection 2: Clinical Assessment & Prescription
  doc.setFillColor(220, 240, 235);
  doc.rect(15, 126, 180, 7.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(10, 80, 60);
  doc.text("2. CLINICAL ASSESSMENT & REHABILITATION RECORD", 20, 131.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);

  doc.text("Session Reason:", 20, 141);
  doc.setFont("helvetica", "bold");
  doc.text(visit.reason || "Physiotherapy Rehabilitation", 60, 141);
  doc.setFont("helvetica", "normal");

  doc.text("Reported Complaint:", 20, 149);
  doc.text(visit.complaint || "Pain / Mobility limitation", 60, 149);

  doc.text("Clinical Diagnosis:", 20, 157);
  doc.setFont("helvetica", "bold");
  doc.text(visit.diagnosis || "Under Active Physiotherapy Management", 60, 157);
  doc.setFont("helvetica", "normal");

  doc.text("Therapy Administered:", 20, 165);
  const splitNotes = doc.splitTextToSize(visit.treatmentNotes || "Mobilization, targeted stretches, strengthening exercises, and home care protocol.", 125);
  doc.text(splitNotes, 60, 165);

  const feeY = 165 + (splitNotes.length * 5.2);

  // Fee Box inside Section 2
  const rawFee = String(visit.fee || (patient && patient.lastFee) || "200").trim();
  const cleanFeeNum = cleanFeeAmount(rawFee);
  const isPrepaid = cleanFeeNum === "0" || rawFee.toLowerCase().includes("pkg") || rawFee.toLowerCase().includes("package");
  const feeDisplayStr = isPrepaid ? "Rs. 0 (Prepaid in Package)" : `Rs. ${cleanFeeNum}`;
  const feeStatusStr = isPrepaid ? "Status: Covered under Active Package Plan" : "Status: Paid & Settled (Cash / UPI)";

  doc.setFillColor(240, 249, 255);
  doc.roundedRect(20, feeY, 170, 14, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(3, 105, 161);
  doc.text("Session Fee / Settlement:", 25, feeY + 9);
  doc.setFontSize(10.5);
  doc.setTextColor(5, 150, 105);
  doc.text(feeDisplayStr, 78, feeY + 9);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(feeStatusStr, 126, feeY + 9);

  const nextY = feeY + 20;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text("Next Follow-up:", 20, nextY);
  doc.setFont("helvetica", "bold");
  if (visit.followUpDate) {
    doc.setTextColor(16, 185, 129);
    doc.text(`${cleanDateOnly(visit.followUpDate)} ${visit.followUpTime ? `(${cleanTimeOnly(visit.followUpTime)})` : "(Regular Session)"}`, 60, nextY);
  } else {
    doc.setTextColor(100, 116, 139);
    doc.text("None Required / SOS (Session Completed)", 60, nextY);
  }

  // Doctor Official Signature & Sign-off Box
  try {
    if (DOCTOR_SIGNATURE_B64) {
      doc.addImage(DOCTOR_SIGNATURE_B64, "PNG", 138.5, 221.5, 38, 13);
    }
  } catch (err) {
    console.log("Could not render signature in PDF:", err);
  }

  doc.line(130, 236, 185, 236);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(7, 25, 39);
  doc.text("Dr. Satyam Vishwakarma", 157.5, 241, { align: "center" });
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text("Consultant Physiotherapist", 157.5, 245, { align: "center" });
  doc.text("Reg. No: PHY/11123", 157.5, 249, { align: "center" });
  doc.text("Vindhy Physiotherapy & Rehab Center", 157.5, 253, { align: "center" });

  // Footer
  doc.setFillColor(7, 25, 39);
  doc.rect(0, 276, 210, 21, "F");
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text("Thank you for choosing Vindhy Physiotherapy & Rehab Center", 105, 283, { align: "center" });
  doc.setFontSize(7);
  doc.setTextColor(180, 200, 210);
  doc.text("For appointments & medical inquiries: Call 9793093316 | WhatsApp: 9793093316 | Atal Chauraha (Amravati), Vindhyachal, Mirzapur", 105, 289, { align: "center" });

  return doc;
};

export const downloadReceiptPDF = (receipt) => {
  if (!receipt || !receipt.patient || !receipt.visit) return false;
  const doc = buildReceiptPDF(receipt);
  const patientNameClean = (receipt.patient.name || "Patient").replace(/\s+/g, "_");
  const visitNum = receipt.visit.visitNumber || 1;
  const visitDateClean = cleanDateOnly(receipt.visit.date).replace(/\//g, "-");
  const fileName = `Vindhy_Receipt_${patientNameClean}_Visit${visitNum}_${visitDateClean}.pdf`;
  doc.save(fileName);
  return fileName;
};
