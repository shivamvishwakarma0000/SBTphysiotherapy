import React, { useEffect, useState, useRef } from "react";

// Injected at build time by Vite from vite.config.js
// If running in unbuilt dev mode, fallback to current time
const CLIENT_BUILD_TIME = typeof __APP_BUILD_TIME__ !== "undefined" ? Number(__APP_BUILD_TIME__) : 0;
const CLIENT_BUILD_ID = typeof __APP_BUILD_ID__ !== "undefined" ? String(__APP_BUILD_ID__) : "";

export default function AppUpdateNotifier() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem("app_update_dismissed_session") === "true";
    } catch (e) {
      return false;
    }
  });

  const swRegistrationRef = useRef(null);

  const lastSeenBuildRef = useRef(CLIENT_BUILD_TIME);

  // Check for updates via /version.json
  const checkForVersionUpdate = async (forceResetDismiss = false) => {
    try {
      const basePath = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL) || "/";
      const versionUrl = `${basePath.endsWith("/") ? basePath : `${basePath}/`}version.json?t=${Date.now()}`;
      const res = await fetch(versionUrl, {
        cache: "no-store",
        headers: { "Cache-Control": "no-cache, no-store", Pragma: "no-cache" }
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data && (data.buildTime || data.buildId)) {
        const remoteBuildTime = Number(data.buildTime || 0);
        const remoteBuildId = data.buildId ? String(data.buildId) : "";
        const isNewerTime = CLIENT_BUILD_TIME > 0 && remoteBuildTime > CLIENT_BUILD_TIME;
        const isDifferentBuildId = Boolean(CLIENT_BUILD_ID && remoteBuildId && remoteBuildId !== CLIENT_BUILD_ID);
        // Trigger update if buildTime is newer OR unique buildId changed across commits
        if (isNewerTime || isDifferentBuildId) {
          if (remoteBuildTime > lastSeenBuildRef.current || isDifferentBuildId || forceResetDismiss) {
            lastSeenBuildRef.current = Math.max(lastSeenBuildRef.current, remoteBuildTime);
            setDismissed(false);
            try { sessionStorage.removeItem("app_update_dismissed_session"); } catch (e) {}
          }
          setUpdateAvailable(true);
          return true;
        }
      }
    } catch (e) {
      // Offline or network error; silent fail
    }
    return false;
  };

  useEffect(() => {
    // Strip temporary cache-buster query param after an update reload
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("_v")) {
        url.searchParams.delete("_v");
        window.history.replaceState({}, document.title, url.toString());
      }
    } catch (e) {}

    // 1. Initial version check
    checkForVersionUpdate(false);

    // 2. Periodic poll every 30 seconds for background GitHub/Netlify deploy detection
    const interval = setInterval(() => checkForVersionUpdate(false), 30000);

    // 3. Check when user returns to tab / brings PWA from background
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        checkForVersionUpdate(false);
        if (swRegistrationRef.current) {
          swRegistrationRef.current.update().catch(() => {});
        }
      }
    };

    const handleFocus = () => {
      checkForVersionUpdate(false);
      if (swRegistrationRef.current) {
        swRegistrationRef.current.update().catch(() => {});
      }
    };

    const handleManualUpdateCheck = () => {
      checkForVersionUpdate(true);
      if (swRegistrationRef.current) {
        swRegistrationRef.current.update().catch(() => {});
      }
    };

    window.addEventListener("focus", handleFocus);
    window.addEventListener("online", handleFocus);
    window.addEventListener("check-app-update", handleManualUpdateCheck);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // 4. Service Worker lifecycle detection
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return;
        swRegistrationRef.current = reg;

        // Check if there's already a worker waiting to activate
        if (reg.waiting) {
          setUpdateAvailable(true);
        }

        // Listen for new worker installing
        reg.addEventListener("updatefound", () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              setUpdateAvailable(true);
            }
          });
        });

        // Trigger SW update check
        reg.update().catch(() => {});
      }).catch(() => {});

      // If controller changes, another tab might have triggered skipWaiting
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        setUpdateAvailable(true);
      });
    }

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("online", handleFocus);
      window.removeEventListener("check-app-update", handleManualUpdateCheck);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const handleUpdateNow = async () => {
    setIsUpdating(true);
    try {
      // 1. Tell all waiting service workers to skip waiting and activate
      if ("serviceWorker" in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const reg of registrations) {
          if (reg.waiting) {
            reg.waiting.postMessage({ type: "SKIP_WAITING" });
          }
          await reg.update().catch(() => {});
        }
      }

      // 2. Purge caches to pull fresh JS/CSS/assets
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }

      // 3. Clear session dismiss flag
      try {
        sessionStorage.removeItem("app_update_dismissed_session");
      } catch (e) {}
    } catch (e) {
      console.warn("Update cache clear notice:", e);
    }

    // 4. Immediate fresh cache-busting reload preserving current view/hash
    setTimeout(() => {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("_v", String(Date.now()));
        window.location.replace(url.toString());
      } catch (e) {
        window.location.reload();
      }
    }, 250);
  };

  const handleLater = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem("app_update_dismissed_session", "true");
    } catch (e) {}
  };

  if (!updateAvailable || dismissed) {
    return null;
  }

  return (
    <aside
      className="app-update-top-banner"
      aria-live="polite"
      role="region"
      aria-label="App update available"
      style={{
        position: "fixed",
        top: "calc(10px + env(safe-area-inset-top, 0px))",
        left: "50%",
        transform: "translateX(-50%)",
        width: "calc(100% - 24px)",
        maxWidth: "480px",
        zIndex: 99999999,
        background: "linear-gradient(135deg, #091e3a 0%, #0d2e59 100%)",
        color: "#ffffff",
        borderRadius: "14px",
        border: "1.5px solid #38bdf8",
        boxShadow: "0 10px 30px rgba(0, 0, 0, 0.45), 0 0 16px rgba(56, 189, 248, 0.35)",
        padding: "12px 14px",
        boxSizing: "border-box",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        animation: "slideDownFade 0.3s cubic-bezier(0.16, 1, 0.3, 1)"
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
        {/* Pulsing Flash Icon */}
        <div
          style={{
            width: "36px",
            height: "36px",
            borderRadius: "10px",
            background: "rgba(56, 189, 248, 0.15)",
            border: "1.5px solid #38bdf8",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "18px",
            flexShrink: 0
          }}
        >
          ⚡
        </div>

        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginBottom: "2px" }}>
            <strong style={{ fontSize: "14px", color: "#ffffff", fontWeight: "800", letterSpacing: "0.2px" }}>
              Vindhy Physio Update Available!
            </strong>
            <span
              style={{
                background: "#10b981",
                color: "#ffffff",
                fontSize: "10px",
                fontWeight: "800",
                padding: "1px 6px",
                borderRadius: "10px",
                textTransform: "uppercase",
                letterSpacing: "0.5px"
              }}
            >
              New
            </span>
          </div>
          <p style={{ margin: "0 0 10px 0", fontSize: "12px", color: "#cbd5e1", lineHeight: 1.4 }}>
            Latest update &amp; fixes from GitHub are ready. Tap below to update immediately.
          </p>

          {/* Buttons */}
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <button
              type="button"
              onClick={handleUpdateNow}
              disabled={isUpdating}
              style={{
                flex: 1,
                minHeight: "36px",
                background: "linear-gradient(135deg, #10b981, #059669)",
                color: "#ffffff",
                border: "none",
                borderRadius: "8px",
                fontSize: "12.5px",
                fontWeight: "800",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                boxShadow: "0 2px 8px rgba(16, 185, 129, 0.35)",
                padding: "6px 12px"
              }}
            >
              {isUpdating ? "🔄 Updating..." : "🔄 Update Now"}
            </button>

            <button
              type="button"
              onClick={handleLater}
              style={{
                minHeight: "36px",
                background: "rgba(255, 255, 255, 0.12)",
                color: "#e2e8f0",
                border: "1px solid rgba(255, 255, 255, 0.25)",
                borderRadius: "8px",
                fontSize: "12px",
                fontWeight: "700",
                cursor: "pointer",
                padding: "6px 12px"
              }}
              title="Postpone update for this session"
            >
              Later ✕
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
