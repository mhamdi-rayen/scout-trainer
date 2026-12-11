import { useEffect, useRef } from "react";

/** Runs `onNew` on Ctrl + "+" (also Ctrl + "=" and numpad plus) unless a dialog is open. */
export function useNewShortcut(onNew: () => void) {
  const latest = useRef(onNew);
  latest.current = onNew;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key !== "+" && event.key !== "=" && event.code !== "NumpadAdd") return;
      event.preventDefault();
      if (document.querySelector("dialog[open], [role='dialog']")) return;
      latest.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
