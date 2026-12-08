import { useEffect } from "react";
import { useSettingsStore } from "../stores/settingsStore";
import { KeyboardMapping } from "../types/keyboard";

export const useKeyboard = (onMappingTriggered: (mapping: KeyboardMapping) => void) => {
  const keyboardConfig = useSettingsStore((state) => state.keyboardConfig);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const inOtherField =
        (target.tagName === "INPUT" &&
          target.getAttribute("type") !== "range" &&
          !target.hasAttribute("data-scouting-input")) ||
        target.tagName === "TEXTAREA";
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

      // Check regular mappings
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
