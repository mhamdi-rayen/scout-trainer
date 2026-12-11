import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Plus, Trash2 } from "lucide-react";
import { useSettingsStore } from "../../stores/settingsStore";
import { KeyboardMapping } from "../../types/keyboard";
import { comboFromEvent, comboLabel } from "../../utils/shortcut";
import { Field } from "../FormFields/FormFields";
import Modal from "../Modal/Modal";
import GameFormatsSection from "./GameFormatsSection";

interface KeyboardMappingDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

const TABS = [
  { id: "general", label: "General" },
  { id: "keyboard", label: "Keyboard mapping" },
  { id: "shortcuts", label: "Shortcuts" },
] as const;

const KeyboardMappingDialog: React.FC<KeyboardMappingDialogProps> = ({ isOpen, onClose }) => {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("general");
  const { keyboardConfig, addMapping, removeMapping, setLeftPTKey, setRightPTKey, setJumpSeconds, setLineupToggleKey } =
    useSettingsStore();
  const [newMappingSource, setNewMappingSource] = useState("");
  const [newMappingValue, setNewMappingValue] = useState("");
  const [listeningFor, setListeningFor] = useState<"left_pt" | "right_pt" | "lineup_toggle" | null>(null);
  const [storagePath, setStoragePath] = useState("");
  const [storageError, setStorageError] = useState("");
  const [storageAttempt, setStorageAttempt] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setStoragePath("");
    setStorageError("");
    invoke<string>("ensure_scout_trainer_dir")
      .then((path) => { if (active) setStoragePath(path); })
      .catch((error: unknown) => { if (active) setStorageError(`Failed to locate data storage: ${String(error)}`); });
    return () => { active = false; };
  }, [isOpen, storageAttempt]);

  const handleKeyPress = (event: React.KeyboardEvent) => {
    if (listeningFor === "lineup_toggle") {
      event.preventDefault();
      const combo = comboFromEvent(event);
      if (!combo || !(event.ctrlKey || event.altKey)) return;
      setLineupToggleKey(combo);
      setListeningFor(null);
    } else if (listeningFor === "left_pt") {
      event.preventDefault();
      setLeftPTKey(event.key.toLowerCase());
      setListeningFor(null);
    } else if (listeningFor === "right_pt") {
      event.preventDefault();
      setRightPTKey(event.key.toLowerCase());
      setListeningFor(null);
    }
  };

  const handleAddMapping = () => {
    if (!newMappingSource.trim() || !newMappingValue.trim()) return;
    const mapping: KeyboardMapping = {
      source: newMappingSource.toLowerCase(), action: "insert", value: newMappingValue.toUpperCase(),
    };
    addMapping(mapping);
    setNewMappingSource("");
    setNewMappingValue("");
  };

  const close = () => {
    setListeningFor(null);
    onClose();
  };

  if (!isOpen) return null;

  const moveTab = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const index = TABS.findIndex((item) => item.id === tab);
    let next: number;
    switch (event.key) {
      case "ArrowRight": next = (index + 1) % TABS.length; break;
      case "ArrowLeft": next = (index + TABS.length - 1) % TABS.length; break;
      case "Home": next = 0; break;
      case "End": next = TABS.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setTab(TABS[next].id);
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  return <Modal title="Settings" onClose={close} wide>
    <div className="command-dialog-body">
      <div className="command-tabs" role="tablist" aria-label="Settings categories" onKeyDown={moveTab}>
        {TABS.map((item) => <button key={item.id} type="button" role="tab" id={`settings-tab-${item.id}`}
          aria-controls={`settings-panel-${item.id}`} aria-selected={tab === item.id} tabIndex={tab === item.id ? 0 : -1}
          className="command-tab" onClick={() => { setListeningFor(null); setTab(item.id); }}>{item.label}</button>)}
      </div>
      <div role="tabpanel" id={`settings-panel-${tab}`} aria-labelledby={`settings-tab-${tab}`} className="command-stack" style={{ minHeight: 340 }}>
      {tab === "general" && <>
      <section className="command-section" aria-labelledby="settings-storage">
        <h3 id="settings-storage">Data storage</h3>
        {storageError ? <div className="command-stack">
          <p role="alert">{storageError}</p>
          <button type="button" className="command-button" onClick={() => setStorageAttempt((attempt) => attempt + 1)}>Retry</button>
        </div> : <p className="break-all" role="status">{storagePath || "Loading data folder..."}</p>}
        <p className="command-muted">Teams, seasons, games, settings, highlights and exports are stored here. Browser cache and temporary files use Windows application cache. Source videos stay in their original locations.</p>
      </section>
      <section className="command-section" aria-labelledby="settings-video-jump">
        <h3 id="settings-video-jump">Video jump</h3>
        <div className="command-grid">
          <Field label="Small jump (seconds)"><input type="number" min={1} value={keyboardConfig.jumpSmallSeconds ?? 5}
            onChange={(event) => setJumpSeconds(Math.max(1, Number(event.target.value) || 1), keyboardConfig.jumpLargeSeconds ?? 30)} /></Field>
          <Field label="Large jump (seconds)"><input type="number" min={1} value={keyboardConfig.jumpLargeSeconds ?? 30}
            onChange={(event) => setJumpSeconds(keyboardConfig.jumpSmallSeconds ?? 5, Math.max(1, Number(event.target.value) || 1))} /></Field>
        </div>
      </section>
      <GameFormatsSection />
      </>}
      {tab === "keyboard" && <>
      <p className="command-notice">Scouting controls. Changes are saved automatically.</p>
      <section className="command-section" aria-labelledby="settings-mappings">
        <h3 id="settings-mappings">Code character mappings</h3>
        {keyboardConfig.mappings.map((mapping) => <div key={mapping.source} className="command-row">
          <div className="flex items-center gap-3"><kbd className="dialog-key">{mapping.source}</kbd><span aria-hidden="true">to</span><code className="dialog-mapping-value">{mapping.value}</code></div>
          <button type="button" className="delete-icon-button" aria-label={`Delete mapping ${mapping.source}`}
            title={`Delete mapping ${mapping.source}`} onClick={() => removeMapping(mapping.source)}><Trash2 size={16} aria-hidden="true" /></button>
        </div>)}
        <div className="command-grid">
          <Field label="Key"><input value={newMappingSource} maxLength={1} placeholder="e.g., a"
            onChange={(event) => setNewMappingSource(event.target.value.substring(0, 1))} /></Field>
          <Field label="Character"><input value={newMappingValue} maxLength={1} placeholder="e.g., K"
            onChange={(event) => setNewMappingValue(event.target.value.substring(0, 1).toUpperCase())} /></Field>
        </div>
        <button type="button" className="command-button command-accent flex items-center gap-2" onClick={handleAddMapping}
          disabled={!newMappingSource.trim() || !newMappingValue.trim()}><Plus size={14} />Add mapping</button>
      </section>
      <section className="command-section" aria-labelledby="settings-point-keys">
        <h3 id="settings-point-keys">Point assignment keys</h3>
        <div className="command-row">
          <span>Left PT key</span><code>{keyboardConfig.leftPTKey?.toUpperCase() || "Not assigned"}</code>
          <button type="button" className="command-button" aria-label="Assign left PT key"
            aria-pressed={listeningFor === "left_pt"} onKeyDown={handleKeyPress}
            onClick={() => setListeningFor(listeningFor === "left_pt" ? null : "left_pt")}>
            {listeningFor === "left_pt" ? "Press a key..." : "Assign"}</button>
        </div>
        <div className="command-row">
          <span>Right PT key</span><code>{keyboardConfig.rightPTKey?.toUpperCase() || "Not assigned"}</code>
          <button type="button" className="command-button" aria-label="Assign right PT key"
            aria-pressed={listeningFor === "right_pt"} onKeyDown={handleKeyPress}
            onClick={() => setListeningFor(listeningFor === "right_pt" ? null : "right_pt")}>
            {listeningFor === "right_pt" ? "Press a key..." : "Assign"}</button>
        </div>
      </section>
      </>}
      {tab === "shortcuts" && <>
      <section className="command-section" aria-labelledby="settings-lineup">
        <h3 id="settings-lineup">Lineup overlay</h3>
        <p className="command-muted">Show / hide shortcut requires Ctrl or Alt.</p>
        <div className="command-row">
          <code>{keyboardConfig.lineupToggleKey ? comboLabel(keyboardConfig.lineupToggleKey) : "Not assigned"}</code>
          <button type="button" className="command-button" aria-label="Assign lineup shortcut"
            aria-pressed={listeningFor === "lineup_toggle"} onKeyDown={handleKeyPress}
            onClick={() => setListeningFor(listeningFor === "lineup_toggle" ? null : "lineup_toggle")}>
            {listeningFor === "lineup_toggle" ? "Press a shortcut..." : "Assign"}</button>
        </div>
      </section>
      <section className="command-section" aria-labelledby="settings-fixed">
        <h3 id="settings-fixed">Fixed shortcuts</h3>
        <div className="command-row"><span>New item (season, team, game, reel)</span><kbd className="dialog-key">Ctrl</kbd><kbd className="dialog-key">+</kbd></div>
        <div className="command-row"><span>Run a command</span><code>/</code></div>
      </section>
      </>}
      </div>
    </div>
  </Modal>;
};

export default KeyboardMappingDialog;
