import React from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { HighlightClip, OverlaySettings } from "../../types/highlights";

interface ClipSettingsProps {
  clip: HighlightClip | null;
  onChange: (changes: Partial<HighlightClip>) => void;
  onApplyOverlayToAll: () => void;
  onApplyPaddingToAll: () => void;
  onRemove: () => void;
}

const PAD_STEP = 0.5;
const PAD_MAX = 15;

const Stepper: React.FC<{ label: string; value: number; onChange: (v: number) => void }> = ({
  label,
  value,
  onChange,
}) => {
  const set = (v: number) => onChange(Math.min(PAD_MAX, Math.max(0, Math.round(v * 10) / 10)));
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-zinc-300">{label}</span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => set(value - PAD_STEP)}
          aria-label={`Decrease ${label.toLowerCase()}`}
          className="p-1 rounded bg-zinc-700 hover:bg-zinc-600 text-white"
        >
          <Minus size={12} />
        </button>
        <span className="w-12 text-center text-sm tabular-nums text-white">{value.toFixed(1)} s</span>
        <button
          onClick={() => set(value + PAD_STEP)}
          aria-label={`Increase ${label.toLowerCase()}`}
          className="p-1 rounded bg-zinc-700 hover:bg-zinc-600 text-white"
        >
          <Plus size={12} />
        </button>
      </div>
    </div>
  );
};

const ClipSettings: React.FC<ClipSettingsProps> = ({
  clip,
  onChange,
  onApplyOverlayToAll,
  onApplyPaddingToAll,
  onRemove,
}) => {
  if (!clip) {
    return (
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">Clip settings</h2>
        <p className="text-sm text-zinc-500">Select a clip in the reel to edit it.</p>
      </div>
    );
  }

  const overlay = clip.overlay;
  const setOverlay = (changes: Partial<OverlaySettings>) => onChange({ overlay: { ...overlay, ...changes } });
  const toggles: { key: "showCode" | "showScore" | "showGame"; label: string }[] = [
    { key: "showCode", label: "Code" },
    { key: "showScore", label: "Set and score" },
    { key: "showGame", label: "Game name" },
  ];

  return (
    <div className="flex flex-col gap-4 overflow-y-auto min-h-0">
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1">Clip settings</h2>
        <p className="text-sm font-semibold text-white truncate">
          {clip.gameName} · Rally #{clip.rallyNumber}
        </p>
        <code className="block text-xs font-mono text-green-400 truncate" title={clip.code}>
          {clip.code || "—"}
        </code>
      </div>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-zinc-400">Extra time around the rally</h3>
        <Stepper label="Before" value={clip.padBefore} onChange={(v) => onChange({ padBefore: v })} />
        <Stepper label="After" value={clip.padAfter} onChange={(v) => onChange({ padAfter: v })} />
        <button onClick={onApplyPaddingToAll} className="text-xs text-blue-300 hover:text-blue-200">
          Use this timing for all clips
        </button>
      </section>

      <section className="space-y-2">
        <label className="flex items-center justify-between text-sm text-zinc-300">
          <span className="text-xs font-semibold text-zinc-400">Code overlay</span>
          <input
            type="checkbox"
            checked={overlay.enabled}
            onChange={(e) => setOverlay({ enabled: e.target.checked })}
            className="accent-blue-500"
          />
        </label>
        <fieldset disabled={!overlay.enabled} className="space-y-2 disabled:opacity-40">
          {toggles.map(({ key, label }) => (
            <label key={key} className="flex items-center gap-2 text-sm text-zinc-300">
              <input
                type="checkbox"
                checked={overlay[key]}
                onChange={(e) => setOverlay({ [key]: e.target.checked })}
                className="accent-blue-500"
              />
              {label}
            </label>
          ))}
          <label className="block">
            <span className="text-sm text-zinc-300">Custom text</span>
            <input
              type="text"
              value={overlay.customText}
              onChange={(e) => setOverlay({ customText: e.target.value })}
              placeholder="e.g. Great block!"
              maxLength={60}
              className="mt-1 w-full px-2 py-1 bg-zinc-900 border border-zinc-600 rounded text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#3d4a5c] focus:bg-[#3d4a5c]"
            />
          </label>
        </fieldset>
        <button onClick={onApplyOverlayToAll} className="text-xs text-blue-300 hover:text-blue-200">
          Use this overlay for all clips
        </button>
      </section>

      <button
        onClick={onRemove}
        className="mt-auto flex items-center justify-center gap-2 px-3 py-2 text-sm text-red-300 bg-red-900/30 hover:bg-red-900/50 border border-red-800 rounded transition-colors"
      >
        <Trash2 size={14} /> Remove clip
      </button>
    </div>
  );
};

export default ClipSettings;
