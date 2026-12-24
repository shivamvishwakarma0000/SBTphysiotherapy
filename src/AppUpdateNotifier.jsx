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
    const ts = Date.now();
    try {
      sessionStorage.removeItem("app_update_dismissed_session");
    } catch (e) {}

    // Pre-warm fresh index.html & hashed JS/CSS assets while the current UI stays visible (eliminates 2-5s blank flash)
    const prewarmTask = (async () => {
      try {
        if ("serviceWorker" in navigator) {
          const registrations = await navigator.serviceWorker.getRegistrations();
          for (const reg of registrations) {
            if (reg.waiting) {
              reg.waiting.postMessage({ type: "SKIP_WAITING" });
            }
            reg.update().catch(() => {});
          }
        }

        const htmlRes = await fetch(`/index.html?_v=${ts}`, { cache: "no-store" }).catch(() => null);
        if (htmlRes && htmlRes.ok) {
          const htmlText = await htmlRes.clone().text();
          const assetMatches = [...htmlText.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/gi)].map((m) => m[1]);
          const uniqueAssets = [...new Set(assetMatches)].slice(0, 8);
          await Promise.allSettled(
            uniqueAssets.map((assetUrl) => fetch(assetUrl, { cache: "force-cache" }).catch(() => null))
          );

          if ("caches" in window) {
            const keys = await caches.keys();
            const targetCache = keys.find((k) => k.startsWith("vindhy-physio-")) || "vindhy-physio-v12";
            const cache = await caches.open(targetCache);
            await cache.put("/index.html", htmlRes).catch(() => {});
            await Promise.allSettled(
              keys.filter((k) => k !== targetCache).map((k) => caches.delete(k))
            );
          }
        }
      } catch (e) {
        console.warn("Fast update prewarm notice:", e);
      }
    })();

    // Bound prewarm to at most 1100ms so slow networks never stall
    await Promise.race([
      prewarmTask,
      new Promise((resolve) => setTimeout(resolve, 1100))
    ]);

    try {
      const url = new URL(window.location.href);
      url.searchParams.set("_v", String(ts));
      window.location.replace(url.toString());
    } catch (e) {
      window.location.reload();
    }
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
        top: "calc(12px + env(safe-area-inset-top, 0px))",
        left: "50%",
        transform: "translateX(-50%)",
        width: "calc(100% - 24px)",
        maxWidth: "460px",
        zIndex: 99999999,
        background: "linear-gradient(150deg, #0D1F3C 0%, #173460 100%)",
        color: "#FFFFFF",
        borderRadius: "20px",
        border: "1.5px solid rgba(147, 197, 253, 0.45)",
        boxShadow: "0 18px 42px rgba(7, 16, 36, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.08) inset",
        padding: "14px 16px",
        boxSizing: "border-box",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif",
        animation: "slideDownFade 0.32s cubic-bezier(0.16, 1, 0.3, 1)"
      }}
    >
      <style>{`
        @keyframes vindhyCircleSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
        {/* Clinic Favicon Logo */}
        <img
          src="/icon-192.png?v=8"
          alt="Vindhy Physio Logo"
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "12px",
            objectFit: "cover",
            border: "1.5px solid rgba(147, 197, 253, 0.6)",
            boxShadow: "0 6px 14px rgba(0, 0, 0, 0.3)",
            flexShrink: 0,
            background: "#1E3A5F"
          }}
        />

        {/* Info + Actions */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "4px" }}>
            <strong style={{ fontSize: "14.5px", color: "#FFFFFF", fontWeight: "800", letterSpacing: "-0.1px" }}>
              App Update Ready
            </strong>
            <span
              style={{
                background: "rgba(16, 185, 129, 0.2)",
                border: "1px solid rgba(52, 211, 153, 0.55)",
                color: "#6EE7B7",
                fontSize: "10px",
                fontWeight: "800",
                padding: "2px 8px",
                borderRadius: "999px",
                textTransform: "uppercase",
                letterSpacing: "0.6px",
                flexShrink: 0
              }}
            >
              New Version
            </span>
          </div>
          <p style={{ margin: "0 0 12px 0", fontSize: "12.5px", color: "#CBD5E1", lineHeight: 1.42 }}>
            Latest improvements &amp; performance upgrades are ready to install.
          </p>

          {/* Professional Update & Later Buttons */}
          <div style={{ display: "flex", gap: "9px", alignItems: "center" }}>
            <button
              type="button"
              onClick={handleUpdateNow}
              disabled={isUpdating}
              style={{
                flex: 1,
                minHeight: "40px",
                background: isUpdating
                  ? "linear-gradient(135deg, #047857 0%, #059669 100%)"
                  : "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                color: "#FFFFFF",
                border: "1px solid rgba(167, 243, 208, 0.45)",
                borderRadius: "11px",
                fontSize: "13px",
                fontWeight: "800",
                cursor: isUpdating ? "wait" : "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                boxShadow: "0 6px 16px rgba(5, 150, 105, 0.35)",
                padding: "7px 14px",
                letterSpacing: "0.1px",
                transition: "transform 160ms ease, filter 160ms ease"
              }}
            >
              <span
                style={{
                  width: "22px",
                  height: "22px",
                  borderRadius: "50%",
                  background: "rgba(255, 255, 255, 0.2)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  animation: isUpdating ? "vindhyCircleSpin 0.85s linear infinite" : "none"
                }}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                  <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                  <path d="M16 16h5v5" />
                </svg>
              </span>
              <span>{isUpdating ? "Updating App..." : "Update Now"}</span>
            </button>

            <button
              type="button"
              onClick={handleLater}
              disabled={isUpdating}
              style={{
                minHeight: "40px",
                background: "rgba(255, 255, 255, 0.08)",
                color: "#E2E8F0",
                border: "1px solid rgba(203, 213, 225, 0.26)",
                borderRadius: "11px",
                fontSize: "12.5px",
                fontWeight: "700",
                cursor: "pointer",
                padding: "7px 14px",
                flexShrink: 0,
                transition: "background 150ms ease"
              }}
              title="Postpone update for this session"
            >
              Later
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
