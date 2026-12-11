import React, { useState } from "react";
import { useScouting } from "../../hooks/useScouting";
import { useKeyboard } from "../../hooks/useKeyboard";
import { KeyboardMapping } from "../../types/keyboard";
import { isEventCode } from "../../utils/lineup";
import { CommandDefinition, CommandSuggestion, findCommand, getCommandSuggestions } from "../../utils/commandCatalog";
import { useScoutingStore } from "../../stores/scoutingStore";
import { useGameStore } from "../../stores/gameStore";
import { useViewStore } from "../../stores/viewStore";
import CommandDialog from "../CommandDialog/CommandDialog";
import { CornerDownLeft } from "lucide-react";

interface ScoutingPanelProps {
  currentVideoTime: number;
  onCodeSaved?: () => void;
}

const ScoutingPanel: React.FC<ScoutingPanelProps> = ({ currentVideoTime, onCodeSaved }) => {
  const { currentCode, setCurrentCode, rallyStartTimestamp, onFirstCharacter, saveRally, saveEvent } = useScouting();
  const [inputError, setInputError] = useState("");
  const [activeCommand, setActiveCommand] = useState<CommandDefinition | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [selectedSuggestion, setSelectedSuggestion] = useState(-1);
  const currentGame = useGameStore((state) => state.currentGame);
  const requestedCommand = useViewStore((state) => state.requestedCommand);
  const [initialSet, setInitialSet] = useState<number | undefined>();

  React.useEffect(() => {
    if (!requestedCommand) return;
    useViewStore.getState().clearRequestedCommand();
    const command = findCommand(`/${requestedCommand.id}`);
    if (!command) return;
    setInitialSet(requestedCommand.set);
    setInputError("");
    setShowSuggestions(false);
    setActiveCommand(command);
  }, [requestedCommand]);
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInputError("");
    setShowSuggestions(true);
    setSelectedSuggestion(-1);

    // If first character is being typed
    if (currentCode === "" && newValue.length > 0) {
      onFirstCharacter(currentVideoTime);
    }

    // If all characters are deleted
    if (newValue.length === 0 && currentCode.length > 0) {
      // Reset timestamp when completely cleared
      setCurrentCode("");
      useScoutingStore.getState().setEditingEventId(null);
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

  const suggestions = React.useMemo(() => getCommandSuggestions(currentCode), [currentCode]);
  const commandMode = currentCode.trimStart().startsWith("/");
  const suggestionsVisible = showSuggestions && !activeCommand && suggestions.length > 0;

  // Typing anywhere (outside other fields/dialogs) goes straight to the code input
  const inputRef = React.useRef<HTMLInputElement>(null);
  const suggestionListRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!activeCommand) inputRef.current?.focus();
  }, [activeCommand]);
  React.useEffect(() => {
    suggestionListRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [selectedSuggestion]);

  const executeCommand = (selected?: CommandSuggestion) => {
    const word = currentCode.trim();
    const suggestion = selected ?? (suggestionsVisible && !word.includes(":")
      ? suggestions[selectedSuggestion >= 0 ? selectedSuggestion : suggestions.length === 1 ? 0 : -1]
      : undefined);
    const command = findCommand(suggestion?.insertText ?? word);
    if (!command) {
      setInputError(word.includes(":")
        ? "Typed arguments are not executed with Enter in this GUI preview. Use the command without ':' to open its dialog. Existing lineup/sub/serve PT execution is still available."
        : "Unknown or incomplete command. Choose a command name from autocomplete.");
      return;
    }
    setInputError("");
    setShowSuggestions(false);
    setActiveCommand(command);
  };

  const selectSuggestion = (suggestion: CommandSuggestion) => {
    if (!currentCode.includes(":")) {
      executeCommand(suggestion);
      return;
    }
    // Argument rows are help, not a way to overwrite arguments already typed.
    setSelectedSuggestion(-1);
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!commandMode || event.nativeEvent.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      executeCommand();
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && suggestions.length > 0) {
      event.preventDefault();
      event.stopPropagation();
      setShowSuggestions(true);
      setSelectedSuggestion((index) => event.key === "ArrowDown"
        ? (index + 1) % suggestions.length
        : (index <= 0 ? suggestions.length : index) - 1);
    } else if (event.key === "Tab" && !event.shiftKey && suggestionsVisible) {
      event.preventDefault();
      event.stopPropagation();
      selectSuggestion(suggestions[selectedSuggestion >= 0 ? selectedSuggestion : 0]);
    } else if (event.key === "Escape") {
      event.stopPropagation();
      setShowSuggestions(false);
      setSelectedSuggestion(-1);
    }
  };
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (useViewStore.getState().view !== "scouting" || document.querySelector("dialog[open]")) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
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

    if (isEventCode(currentCode)) {
      const result = await saveEvent(currentVideoTime, team);
      if (result.success) {
        onCodeSaved?.();
      } else {
        setInputError(result.error || "Failed to save code");
      }
      return;
    }

    if (commandMode) {
      setInputError("Use Enter to open a command dialog. Only existing lineup/sub/serve arguments support PT execution.");
      return;
    }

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
      <div className="relative h-[60px] shrink-0 bg-zinc-900 border-t border-zinc-700 px-4 flex items-center gap-4">
        {suggestionsVisible && (
          <div
            ref={suggestionListRef}
            id="command-suggestions"
            className="absolute bottom-full left-4 right-4 mb-1 max-h-64 overflow-y-auto bg-zinc-800 border border-zinc-600 rounded shadow-lg z-30 divide-y divide-zinc-700"
            role="listbox"
            aria-label={currentCode.includes(":") ? "Command argument help" : "Commands"}
          >
            {suggestions.map((s, index) => (
              <button
                type="button"
                tabIndex={-1}
                id={`command-suggestion-${index}`}
                key={s.usage}
                role="option"
                aria-selected={index === selectedSuggestion}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectSuggestion(s)}
                className={`w-full min-h-11 px-3 py-2 flex flex-wrap items-baseline gap-x-4 text-left cursor-pointer hover:bg-zinc-700 ${index === selectedSuggestion ? "bg-zinc-700" : ""}`}
              >
                <code className="font-mono text-sm text-green-400 break-words">{s.usage}</code>
                {currentCode.includes(":") && <span className="text-xs text-zinc-300">{s.description}</span>}
              </button>
            ))}
          </div>
        )}

        <button
          onClick={() => handlePointAssignment("left")}
          className="px-4 py-2 shrink-0 whitespace-nowrap bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded transition-colors"
          title="Left team scores (or press configured key)"
        >
          Left PT
        </button>

        <div className="relative flex-1 min-w-0">
        <label className="sr-only" htmlFor="scouting-code">Scouting code or command</label>
        <input
          id="scouting-code"
          type="text"
          value={currentCode}
          onChange={handleInputChange}
          onKeyDown={handleInputKeyDown}
          placeholder="Type scouting code or /command..."
          className="w-full pl-3 pr-12 py-2 bg-zinc-700 border border-zinc-500 rounded text-white placeholder-zinc-400 focus:outline-none focus:ring-0 focus:border-zinc-500 focus:bg-[#3d4a5c] font-mono"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={suggestionsVisible}
          aria-controls={suggestionsVisible ? "command-suggestions" : undefined}
          aria-activedescendant={suggestionsVisible && selectedSuggestion >= 0 ? `command-suggestion-${selectedSuggestion}` : undefined}
          aria-describedby={commandMode ? "command-input-help" : undefined}
          autoFocus
          data-scouting-input
          ref={inputRef}
        />
        {commandMode && <>
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-green-400 pointer-events-none" title="Press Enter to open a command dialog"><CornerDownLeft size={20} aria-hidden="true" /></span>
          <span id="command-input-help" className="sr-only">Up and Down browse suggestions; Enter or Tab opens the selected command. You can also click a command. Type a colon for argument help.</span>
        </>}
        </div>

        <button
          onClick={() => handlePointAssignment("right")}
          className="px-4 py-2 shrink-0 whitespace-nowrap bg-red-600 hover:bg-red-700 text-white font-semibold rounded transition-colors"
          title="Right team scores (or press configured key)"
        >
          Right PT
        </button>
      </div>

      {inputError && (
        <div role="alert" className="bg-red-900/50 border-b border-red-700 px-4 py-2 text-red-200 text-sm">
          ⚠ {inputError}
        </div>
      )}
      {activeCommand && currentGame && <CommandDialog key={`${currentGame.id}:${activeCommand.id}`}
        command={activeCommand} game={currentGame} currentVideoTime={currentVideoTime} initialSet={initialSet}
        onClose={() => {
          setActiveCommand(null);
          setInitialSet(undefined);
          setSelectedSuggestion(-1);
          setShowSuggestions(false);
          setInputError("");
          useScoutingStore.getState().resetForNewRally();
        }} />}
    </>
  );
};

export default ScoutingPanel;
