import React from "react";

/**
 * Shared animated Refresh glyph across Website, Doctor Portal & Patient Portal.
 * Spins the circular arrows smoothly while syncing and shows a crisp check icon in green on done.
 */
export default function RefreshCircleIcon({ syncing = false, done = false, size = 15 }) {
  if (done) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="vindhy-refresh-icon is-done"
        aria-hidden="true"
      >
        <polyline points="20 6 9 17 4 12" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={syncing ? "2.6" : "2.3"}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`vindhy-refresh-icon ${syncing ? "is-spinning" : ""}`}
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  );
}
