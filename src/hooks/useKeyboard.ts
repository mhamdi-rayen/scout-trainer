import { useEffect } from "react";
import { useSettingsStore } from "../stores/settingsStore";
import { KeyboardMapping } from "../types/keyboard";
import { isEventTyping } from "../utils/lineup";
import { useViewStore } from "../stores/viewStore";

export const useKeyboard = (onMappingTriggered: (mapping: KeyboardMapping) => void) => {
  const keyboardConfig = useSettingsStore((state) => state.keyboardConfig);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (useViewStore.getState().view !== "scouting" || event.defaultPrevented || document.querySelector("dialog[open]")) return;
      const target = event.target as HTMLElement;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const inOtherField =
        (target.tagName === "INPUT" &&
          target.getAttribute("type") !== "range" &&
          !target.hasAttribute("data-scouting-input")) ||
        target.tagName === "TEXTAREA" || target.tagName === "SELECT";
      if (inOtherField) return;

      const key = event.key.toLowerCase();

      // Check for special keys first (Left PT, Right PT)
      if (key === keyboardConfig.leftPTKey?.toLowerCase()) {
        event.preventDefault();
        onMappingTriggered({ source: key, action: "left_pt" });
        return;
      }

      if (key === keyboardConfig.rightPTKey?.toLowerCase()) {
        event.preventDefault();
        onMappingTriggered({ source: key, action: "right_pt" });
        return;
      }

      // Check regular mappings (not while typing a lineup, serve or sub code)
      if (target instanceof HTMLInputElement && isEventTyping(target.value)) return;
      const mapping = keyboardConfig.mappings.find(
        (m) => m.source.toLowerCase() === key
      );

      if (mapping) {
        // Stop the original character from also being typed into the input
        event.preventDefault();
        onMappingTriggered(mapping);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [keyboardConfig, onMappingTriggered]);
};
