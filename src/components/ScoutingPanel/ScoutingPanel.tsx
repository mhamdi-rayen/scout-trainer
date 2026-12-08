import React, { useState } from "react";
import { useScouting } from "../../hooks/useScouting";
import { useKeyboard } from "../../hooks/useKeyboard";
import { KeyboardMapping } from "../../types/keyboard";

interface ScoutingPanelProps {
  currentVideoTime: number;
  onCodeSaved?: () => void;
}

const ScoutingPanel: React.FC<ScoutingPanelProps> = ({ currentVideoTime, onCodeSaved }) => {
  const { currentCode, setCurrentCode, rallyStartTimestamp, onFirstCharacter, saveRally } = useScouting();
  const [inputError, setInputError] = useState("");

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInputError("");

    // If first character is being typed
    if (currentCode === "" && newValue.length > 0) {
      onFirstCharacter(currentVideoTime);
    }

    // If all characters are deleted
    if (newValue.length === 0 && currentCode.length > 0) {
      // Reset timestamp when completely cleared
      setCurrentCode("");
      return;
    }

    setCurrentCode(newValue);
  };

  const handleMappingTriggered = async (mapping: KeyboardMapping) => {
    if (mapping.action === "insert" && mapping.value) {
      const newCode = currentCode + mapping.value;
      
      if (currentCode === "") {
        onFirstCharacter(currentVideoTime);
      }

      setCurrentCode(newCode);
    } else if (mapping.action === "left_pt") {
      await handlePointAssignment("left");
    } else if (mapping.action === "right_pt") {
      await handlePointAssignment("right");
    }
  };

  useKeyboard(handleMappingTriggered);

  // Typing anywhere (outside other fields/dialogs) goes straight to the code input
  const inputRef = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === " ") return;
      const target = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) && target.getAttribute("type") !== "range") return;
      if (target.isContentEditable || document.querySelector(".fixed.inset-0")) return;
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handlePointAssignment = async (team: "left" | "right") => {
    setInputError("");

    if (!currentCode || rallyStartTimestamp === null) {
      setInputError("Cannot record rally: missing code or start timestamp");
      return;
    }

    const result = await saveRally(currentVideoTime, team);
    if (result.success) {
      onCodeSaved?.();
    } else {
      setInputError(result.error || "Failed to save rally");
    }
  };

  return (
    <>
      <div className="h-[60px] shrink-0 bg-zinc-900 border-t border-zinc-700 px-4 flex items-center gap-4">
        <button
          onClick={() => handlePointAssignment("left")}
          className="px-4 py-2 shrink-0 whitespace-nowrap bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded transition-colors"
          title="Left team scores (or press configured key)"
        >
          Left PT
        </button>

        <input
          type="text"
          value={currentCode}
          onChange={handleInputChange}
          placeholder="Type scouting code..."
          className="flex-1 px-3 py-2 bg-zinc-700 border border-zinc-600 rounded text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-green-500 font-mono"
          autoFocus
          data-scouting-input
          ref={inputRef}
        />

        <button
          onClick={() => handlePointAssignment("right")}
          className="px-4 py-2 shrink-0 whitespace-nowrap bg-red-600 hover:bg-red-700 text-white font-semibold rounded transition-colors"
          title="Right team scores (or press configured key)"
        >
          Right PT
        </button>
      </div>

      {inputError && (
        <div className="bg-red-900/50 border-b border-red-700 px-4 py-2 text-red-200 text-sm">
          ⚠ {inputError}
        </div>
      )}
    </>
  );
};

export default ScoutingPanel;
