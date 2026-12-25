import React, { useEffect, useState, useRef } from "react";

// Injected at build time by Vite from vite.config.js
// If running in unbuilt dev mode, fallback to current time
const CLIENT_BUILD_TIME = typeof __APP_BUILD_TIME__ !== "undefined" ? Number(__APP_BUILD_TIME__) : 0;
const CLIENT_BUILD_ID = typeof __APP_BUILD_ID__ !== "undefined" ? String(__APP_BUILD_ID__) : "";

export function isRunningInInstalledApp() {
  if (typeof window === "undefined") return false;
  try {
    return Boolean(
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: window-controls-overlay)").matches ||
      window.matchMedia("(display-mode: minimal-ui)").matches ||
      window.navigator.standalone === true ||
      (typeof document !== "undefined" && String(document.referrer || "").startsWith("android-app://"))
    );
  } catch {
    return false;
  }
}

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
  const lastSeenBuildIdRef = useRef(CLIENT_BUILD_ID);

  // Single Source of Truth for updates: live /version.json
  // Runs ONLY inside the installed/downloaded standalone app (website browser tabs already load live).
  const checkForVersionUpdate = async (forceResetDismiss = false) => {
    if (!isRunningInInstalledApp()) {
      setUpdateAvailable(false);
      return false;
    }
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
        // Trigger update ONLY if server build is strictly newer/different than running client build
        if (isNewerTime || isDifferentBuildId) {
          if (
            remoteBuildTime > lastSeenBuildRef.current ||
            (remoteBuildId && remoteBuildId !== lastSeenBuildIdRef.current) ||
            forceResetDismiss
          ) {
            lastSeenBuildRef.current = Math.max(lastSeenBuildRef.current, remoteBuildTime);
            if (remoteBuildId) lastSeenBuildIdRef.current = remoteBuildId;
            setDismissed(false);
            try { sessionStorage.removeItem("app_update_dismissed_session"); } catch (e) { }
          }
          setUpdateAvailable(true);
          return true;
        } else {
          // Running build is already on the exact latest deploy -> ensure no duplicate update banner shows
          setUpdateAvailable(false);
          return false;
        }
      }
    } catch (e) {
      // Offline or network error; silent fail
    }
    return false;
  };

  useEffect(() => {
    // Strip temporary cache-buster params after an update reload
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("_v") || url.searchParams.has("_sw_ready")) {
        url.searchParams.delete("_v");
        url.searchParams.delete("_sw_ready");
        window.history.replaceState({}, document.title, url.toString());
      }
    } catch (e) { }

    // 1. Initial version check (only runs when opened inside the downloaded/installed app)
    if (isRunningInInstalledApp()) {
      checkForVersionUpdate(false);
    }

    // 2. Periodic poll every 25 seconds for background GitHub/Netlify deploy detection (installed app only)
    const interval = setInterval(() => {
      if (isRunningInInstalledApp()) checkForVersionUpdate(false);
    }, 25000);

    // 3. Check when user returns to tab / brings PWA from background
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        checkForVersionUpdate(false);
        if (swRegistrationRef.current) {
          swRegistrationRef.current.update().catch(() => { });
        }
      }
    };

    const handleFocus = () => {
      checkForVersionUpdate(false);
      if (swRegistrationRef.current) {
        swRegistrationRef.current.update().catch(() => { });
      }
    };

    const handleManualUpdateCheck = () => {
      checkForVersionUpdate(true);
      if (swRegistrationRef.current) {
        swRegistrationRef.current.update().catch(() => { });
      }
    };

    window.addEventListener("focus", handleFocus);
    window.addEventListener("online", handleFocus);
    window.addEventListener("check-app-update", handleManualUpdateCheck);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // 4. Service Worker lifecycle detection — ALWAYS verify against live version.json so SW changes never cause phantom double-updates
    const onSwControllerChange = () => {
      checkForVersionUpdate(false);
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return;
        swRegistrationRef.current = reg;

        if (reg.waiting) {
          checkForVersionUpdate(false);
        }

        reg.addEventListener("updatefound", () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              checkForVersionUpdate(false);
            }
          });
        });

        reg.update().catch(() => { });
      }).catch(() => { });

      navigator.serviceWorker.addEventListener("controllerchange", onSwControllerChange);
    }

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("online", handleFocus);
      window.removeEventListener("check-app-update", handleManualUpdateCheck);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("controllerchange", onSwControllerChange);
      }
    };
  }, []);

  const handleUpdateNow = async () => {
    setIsUpdating(true);
    const ts = Date.now();
    let prewarmedReady = false;
    try {
      sessionStorage.removeItem("app_update_dismissed_session");
    } catch (e) { }

    // Direct 1-step jump to the SINGLE latest deploy:
    // Fetch live index.html + its hashed /assets/* directly into SW cache & HTTP cache while UI stays visible, then swap immediately.
    const prewarmTask = (async () => {
      try {
        // Trigger latest sw.js check & waiting activation without stalling reload
        fetch(`/sw.js?t=${ts}`, { cache: "no-store" }).catch(() => { });
        if ("serviceWorker" in navigator) {
          navigator.serviceWorker.getRegistrations().then((registrations) => {
            registrations.forEach((reg) => {
              if (reg.waiting) {
                reg.waiting.postMessage({ type: "SKIP_WAITING" });
              }
              reg.update().catch(() => { });
            });
          }).catch(() => { });
        }

        const htmlRes = await fetch(`/index.html?t=${ts}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache, no-store", Pragma: "no-cache" }
        }).catch(() => null);

        if (htmlRes && htmlRes.ok) {
          const htmlText = await htmlRes.clone().text();
          const assetMatches = [...htmlText.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/gi)].map((m) => m[1]);
          const uniqueAssets = [...new Set(assetMatches)].slice(0, 12);

          const fetchedAssets = await Promise.all(
            uniqueAssets.map(async (assetUrl) => {
              try {
                const res = await fetch(assetUrl, { cache: "force-cache" });
                return res && res.ok ? { assetUrl, res } : null;
              } catch {
                return null;
              }
            })
          );

          if ("caches" in window) {
            const existingKeys = await caches.keys();
            const activeKeys = [...new Set(["vindhy-physio-v15", ...existingKeys.filter((k) => k.startsWith("vindhy-physio-"))])];
            await Promise.allSettled(
              activeKeys.map(async (cacheKey) => {
                const cache = await caches.open(cacheKey);
                await cache.put("/index.html", htmlRes.clone()).catch(() => { });
                await cache.put("/", htmlRes.clone()).catch(() => { });
                await Promise.allSettled(
                  fetchedAssets
                    .filter(Boolean)
                    .map(({ assetUrl, res }) => cache.put(assetUrl, res.clone()).catch(() => { }))
                );
              })
            );
            // Delete legacy outdated caches while keeping v14 warm
            await Promise.allSettled(
              existingKeys
                .filter((k) => k.startsWith("vindhy-physio-") && k !== "vindhy-physio-v15")
                .map((k) => caches.delete(k))
            );
          }

          prewarmedReady = true;
        }
      } catch (e) {
        console.warn("Fast single-jump update prewarm notice:", e);
      }
    })();

    // Bound prewarm to at most 1100ms so slow networks never stall
    await Promise.race([
      prewarmTask,
      new Promise((resolve) => setTimeout(resolve, 1100))
    ]);

    try {
      const url = new URL(window.location.href);
      if (prewarmedReady) {
        url.searchParams.set("_sw_ready", String(ts));
        url.searchParams.delete("_v");
      } else {
        url.searchParams.set("_v", String(ts));
      }
      window.location.replace(url.toString());
    } catch (e) {
      window.location.reload();
    }
  };

  const handleLater = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem("app_update_dismissed_session", "true");
    } catch (e) { }
  };

  if (!isRunningInInstalledApp() || !updateAvailable || dismissed) {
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
