"use client";

import { useSyncExternalStore } from "react";

const THEME_EVENT = "earnings-theme";

function subscribe(onStoreChange: () => void) {
  window.addEventListener(THEME_EVENT, onStoreChange);
  return () => window.removeEventListener(THEME_EVENT, onStoreChange);
}

function snapshot() {
  return document.documentElement.classList.contains("light-mode");
}

export function ThemeToggle() {
  const light = useSyncExternalStore(subscribe, snapshot, () => false);

  function toggle() {
    const next = !document.documentElement.classList.contains("light-mode");
    document.documentElement.classList.toggle("light-mode", next);
    document.documentElement.style.colorScheme = next ? "light" : "dark";
    localStorage.setItem("theme", next ? "light" : "dark");
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={light}
      suppressHydrationWarning
      aria-label={light ? "Switch to dark mode" : "Switch to light mode"}
      className="rounded-full border border-border bg-raised px-3 py-1 text-sm hover:border-accent"
    >
      {light ? "Dark" : "Light"}
    </button>
  );
}
