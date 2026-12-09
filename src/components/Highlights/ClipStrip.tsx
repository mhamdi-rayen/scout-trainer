import React, { useState } from "react";
import { AlertTriangle, Play, Square, X } from "lucide-react";
import { HighlightClip, clipRange } from "../../types/highlights";

interface ClipStripProps {
  clips: HighlightClip[];
  selectedId: string | null;
  reelPlaying: boolean;
  isMissing: (clip: HighlightClip) => boolean;
  onSelect: (id: string) => void;
  onMove: (from: number, to: number) => void;
  onRemove: (id: string) => void;
  onPlayReel: () => void;
  onStopReel: () => void;
}

export const formatDuration = (seconds: number) => {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

const ClipStrip: React.FC<ClipStripProps> = ({
  clips,
  selectedId,
  reelPlaying,
  isMissing,
  onSelect,
  onMove,
  onRemove,
  onPlayReel,
  onStopReel,
}) => {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const total = clips.reduce((sum, c) => {
    const r = clipRange(c);
    return sum + (r.end - r.start);
  }, 0);

  const onKeyDown = (e: React.KeyboardEvent, index: number, clip: HighlightClip) => {
    if (e.ctrlKey && e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      onMove(index, index - 1);
    } else if (e.ctrlKey && e.key === "ArrowRight" && index < clips.length - 1) {
      e.preventDefault();
      onMove(index, index + 1);
    } else if (e.key === "Delete") {
      e.preventDefault();
      onRemove(clip.id);
    }
  };

  return (
    <div className="border-t border-zinc-700 bg-zinc-900 px-4 py-3">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Reel <span className="normal-case font-normal text-zinc-500">· drag to reorder</span>
        </h2>
        <div className="flex items-center gap-3">
          <span className="text-xs text-zinc-400">
            {clips.length} {clips.length === 1 ? "clip" : "clips"} · {formatDuration(total)}
          </span>
          {reelPlaying ? (
            <button
              onClick={onStopReel}
              className="flex items-center gap-1 px-2 py-1 text-xs rounded bg-zinc-700 hover:bg-zinc-600 text-white"
            >
              <Square size={12} /> Stop
            </button>
          ) : (
            <button
              onClick={onPlayReel}
              disabled={clips.length === 0}
              className="flex items-center gap-1 px-2 py-1 text-xs rounded bg-zinc-700 hover:bg-zinc-600 disabled:opacity-40 text-white"
            >
              <Play size={12} /> Play reel
            </button>
          )}
        </div>
      </div>

      {clips.length === 0 ? (
        <div className="h-[68px] flex items-center justify-center rounded border border-dashed border-zinc-700 text-sm text-zinc-500">
          Your reel is empty. Add rallies from the library.
        </div>
      ) : (
        <ol className="flex gap-2 overflow-x-auto pb-1" aria-label="Reel clips">
          {clips.map((clip, index) => {
            const range = clipRange(clip);
            const selected = clip.id === selectedId;
            const missing = isMissing(clip);
            return (
              <li
                key={clip.id}
                draggable
                tabIndex={0}
                aria-current={selected}
                title="Ctrl+Left / Ctrl+Right to move, Delete to remove"
                onClick={() => onSelect(clip.id)}
                onKeyDown={(e) => onKeyDown(e, index, clip)}
                onDragStart={(e) => {
                  setDragIndex(index);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropIndex(index);
                }}
                onDragLeave={() => setDropIndex((i) => (i === index ? null : i))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIndex !== null && dragIndex !== index) onMove(dragIndex, index);
                  setDragIndex(null);
                  setDropIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDropIndex(null);
                }}
                className={`group relative shrink-0 w-44 h-[68px] p-2 rounded border cursor-pointer select-none transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  selected ? "bg-blue-900/40 border-blue-500" : "bg-zinc-800 border-zinc-700 hover:border-zinc-500"
                } ${dropIndex === index && dragIndex !== index ? "ring-2 ring-blue-400" : ""} ${
                  dragIndex === index ? "opacity-50" : ""
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs">
                  <span
                    className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center font-semibold text-white ${
                      clip.point === "left" ? "bg-blue-600" : "bg-red-600"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="truncate font-medium text-zinc-200">{clip.gameName}</span>
                  {missing && <AlertTriangle size={12} className="shrink-0 text-amber-400" aria-label="Video missing" />}
                </div>
                <code className="block mt-1 text-xs font-mono text-green-400 truncate">{clip.code || "—"}</code>
                <div className="text-[11px] text-zinc-500">
                  #{clip.rallyNumber} · {formatDuration(range.end - range.start)}
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(clip.id);
                  }}
                  aria-label={`Remove clip ${index + 1}`}
                  className="absolute top-1 right-1 p-0.5 rounded text-zinc-400 hover:text-white hover:bg-zinc-700 opacity-0 group-hover:opacity-100 focus:opacity-100"
                >
                  <X size={12} />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
};

export default ClipStrip;
