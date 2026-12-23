"use client";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [white, setWhite] = useState(false);
  useEffect(() => setWhite(document.documentElement.dataset.theme === "white"), []);
  function flip() {
    const theme = white ? "midnight" : "white";
    document.documentElement.dataset.theme = theme;
    document.cookie = `theme=${theme};path=/;max-age=31536000;samesite=lax`;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", white ? "#07112b" : "#ffffff");
    setWhite(!white);
  }
  return (
    <button type="button" onClick={flip} className="btn btn-line btn-sm">
      {white ? "Midnight Blue" : "Clean White"}
    </button>
  );
}
