// =============================================================================
// External Database Disabled — App Uses Google Sheets 100% Real-Time Database
// + One-Way Daily 11:40 PM IST Google Drive Backup (Safety Snapshot Only)
// =============================================================================

export const DEFAULT_SUPABASE_URL = "";

export function getSupabaseConfig() {
  return { url: "", anonKey: "", isConfigured: false };
}

export function setSupabaseConfig() {
  return { url: "", anonKey: "", isConfigured: false };
}

export function getSupabaseClient() {
  return null;
}

export function isSupabaseConnected() {
  return false;
}

export function getSupabaseSchemaSql() {
  return "";
}

export async function testSupabaseConnection() {
  return { ok: false, message: "External database disabled — using Google Sheets only." };
}

export async function supabaseGetPatients() { return []; }
export async function supabaseUpsertPatient() { return null; }
export async function supabaseDeletePatient() { return true; }
export async function supabaseGetVisits() { return []; }
export async function supabaseUpsertVisit() { return null; }
export async function supabaseDeleteVisit() { return true; }
export async function supabaseGetEnquiries() { return []; }
export async function supabaseUpsertEnquiry() { return null; }
export async function supabaseDeleteEnquiry() { return true; }
export async function supabasePushAllData() { return { ok: false, patientsCount: 0, visitsCount: 0, enquiriesCount: 0 }; }
export async function supabasePullAllData() { return { patients: [], visits: [], enquiries: [] }; }
export async function supabaseGetSetting() { return null; }
export async function supabaseSetSetting() { return false; }
