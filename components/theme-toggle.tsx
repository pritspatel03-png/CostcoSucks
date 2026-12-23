"use client";
import { MoonIcon, SunIcon } from "./icons";

export function ThemeToggle() {
  function flip() {
    const white = document.documentElement.dataset.theme !== "white";
    const theme = white ? "white" : "midnight";
    document.documentElement.dataset.theme = theme;
    document.cookie = `theme=${theme};path=/;max-age=31536000;samesite=lax`;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", white ? "#ffffff" : "#07112b");
  }
  // CSS picks the icon from the theme, so the server and browser never disagree.
  return (
    <button type="button" onClick={flip} className="btn btn-line btn-sm theme-btn !w-11 !px-0" aria-label="Switch light or dark mode" title="Switch light or dark mode">
      <span className="to-white"><SunIcon /></span>
      <span className="to-dark"><MoonIcon /></span>
    </button>
  );
}
