import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { CheckCircle2, FolderOpen, Play, X } from "lucide-react";
import { ExportQuality, HighlightClip, OUTPUT_SIZES, clipRange } from "../../types/highlights";
import { overlayPngBytes } from "../../utils/overlay";
import { useDraggable } from "../../hooks/useDraggable";

interface ExportDialogProps {
  isOpen: boolean;
  projectName: string;
  projectId: string;
  quality: ExportQuality;
  clips: HighlightClip[];
  videoFor: (clip: HighlightClip) => { path: string; offset: number } | undefined;
  onQualityChange: (quality: ExportQuality) => void;
  onExported: (path: string) => void;
  onClose: () => void;
}

interface Progress {
  clip: number;
  total: number;
  percent: number;
}

type Status = "idle" | "exporting" | "done" | "cancelled";

const safeFileName = (name: string) => name.replace(/[<>:"/\\|?*]+/g, "").trim() || "Highlights";

const ExportDialog: React.FC<ExportDialogProps> = ({
  isOpen,
  projectName,
  projectId,
  quality,
  clips,
  videoFor,
  onQualityChange,
  onExported,
  onClose,
}) => {
  const [burnOverlay, setBurnOverlay] = useState(true);
  const [status, setStatus] = useState<Status>("idle");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState("");
  const [ffmpegReady, setFfmpegReady] = useState(true);
  const savedPathRef = useRef("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const drag = useDraggable(dialogRef, "viewport", isOpen);

  useEffect(() => {
    if (!isOpen) return;
    setStatus("idle");
    setProgress(null);
    setError("");
    invoke<boolean>("is_ffmpeg_available").then(setFfmpegReady).catch(() => setFfmpegReady(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const exporting = status === "exporting";

  // Every export gets its own folder (reel name, time, id) holding one video, so nothing is ever overwritten.
  const newExportPath = () => {
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
    const name = safeFileName(projectName);
    return invoke<string>("prepare_export_path", { folder: `${name}_${stamp}_${projectId.slice(0, 8)}`, file: `${name}.mp4` });
  };

  const startExport = async () => {
    setError("");
    let unlisten: (() => void) | undefined;
    try {
      const target = await newExportPath();
      setStatus("exporting");
      setProgress({ clip: 0, total: clips.length, percent: 0 });
      unlisten = await listen<Progress>("highlights-export-progress", (e) => setProgress(e.payload));
      const { width, height } = OUTPUT_SIZES[quality];
      const requestClips = [];
      for (const clip of clips) {
        const { start, end } = clipRange(clip);
        requestClips.push({
          videoPath: videoFor(clip)?.path ?? "",
          start: Math.max(0, start - (videoFor(clip)?.offset ?? 0)),
          end: Math.max(0, end - (videoFor(clip)?.offset ?? 0)),
          overlayPng: burnOverlay ? await overlayPngBytes(clip, width, height) : null,
        });
      }
      const saved = await invoke<string>("export_highlights", {
        request: { outputPath: target, width, height, clips: requestClips },
      });
      savedPathRef.current = saved;
      onExported(saved);
      setStatus("done");
    } catch (err) {
      const message = String(err);
      if (message.includes("cancelled")) {
        setStatus("cancelled");
      } else {
        setStatus("idle");
        setError(message);
      }
    } finally {
      unlisten?.();
    }
  };

  const cancelExport = () => invoke("cancel_highlights_export").catch(console.error);

  const percent = Math.floor(progress?.percent ?? 0);
  const stageLabel =
    progress && progress.percent >= 99.9
      ? "Finishing..."
      : progress && progress.clip >= progress.total && progress.total > 0
        ? "Joining clips..."
        : `Clip ${Math.max(1, progress?.clip ?? 1)} of ${clips.length}`;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div
        ref={dialogRef}
        onKeyDown={(event) => event.stopPropagation()}
        style={drag.style}
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        className="draggable-dialog w-[480px]"
      >
        <div className="dialog-drag-header flex justify-between items-center mb-4" {...drag.pointerHandlers}
          data-dragging={drag.dragging} tabIndex={0} onKeyDown={drag.onKeyDown}
          title="Drag to move; focus the header and use arrow keys to move 10px, Shift + arrows for 1px">
          <h2 id="export-title" className="text-xl font-bold text-white">
            Export highlights
          </h2>
          <button
            onClick={onClose}
            disabled={exporting}
            aria-label="Close"
            className="command-button command-icon-button"
          >
            <X size={20} />
          </button>
        </div>

        {!ffmpegReady && (
          <div className="dialog-alert mb-4 text-sm">
            FFmpeg was not found next to Scout Trainer, so videos cannot be exported. Download Scout Trainer again
            to restore it.
          </div>
        )}
        {error && (
          <div role="alert" className="dialog-alert mb-4 text-sm break-words">
            {error}
          </div>
        )}

        {status === "done" ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 text-sm text-zinc-200">
              <CheckCircle2 className="text-green-400 shrink-0" />
              <div>
                <p className="font-semibold text-white">Your highlights are ready</p>
                <p className="text-xs text-zinc-400 break-all mt-1">{savedPathRef.current}</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => invoke("show_in_folder", { path: savedPathRef.current }).catch((e) => setError(String(e)))}
                className="command-button flex-1 flex items-center justify-center gap-2"
              >
                <FolderOpen size={16} /> Show in folder
              </button>
              <button
                onClick={() => invoke("open_file", { path: savedPathRef.current }).catch((e) => setError(String(e)))}
                autoFocus
                className="command-button command-primary flex-1 flex items-center justify-center gap-2 font-medium"
              >
                <Play size={16} /> Open video
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="command-muted">
              The video is saved in its own folder inside Documents\ScoutTrainer\exports (reel name, date and time, id), so earlier exports are never replaced.
            </p>

            <fieldset disabled={exporting}>
              <legend className="text-sm font-medium text-zinc-300 mb-1">Quality</legend>
              <div className="flex gap-4">
                {(Object.keys(OUTPUT_SIZES) as ExportQuality[]).map((q) => (
                  <label key={q} className="flex items-center gap-2 text-sm text-zinc-200">
                    <input
                      type="radio"
                      name="quality"
                      checked={quality === q}
                      onChange={() => onQualityChange(q)}
                      className="accent-blue-500"
                    />
                    {q}
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="flex items-center gap-2 text-sm text-zinc-200">
              <input
                type="checkbox"
                checked={burnOverlay}
                disabled={exporting}
                onChange={(e) => setBurnOverlay(e.target.checked)}
                className="accent-blue-500"
              />
              Show the code overlay in the video
            </label>

            {(exporting || status === "cancelled") && (
              <div>
                <div className="flex justify-between text-xs text-zinc-300 mb-1">
                  <span>{status === "cancelled" ? "Export cancelled" : stageLabel}</span>
                  {exporting && <span>{percent}%</span>}
                </div>
                <div
                  className="w-full h-2 bg-zinc-700 rounded overflow-hidden"
                  role="progressbar"
                  aria-label="Export progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                >
                  <div className="h-full bg-blue-500 transition-[width] duration-200" style={{ width: `${percent}%` }} />
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              {exporting ? (
                <button
                  onClick={cancelExport}
                  className="command-button flex-1"
                >
                  Cancel export
                </button>
              ) : (
                <button
                  onClick={onClose}
                  className="command-button flex-1"
                >
                  Close
                </button>
              )}
              <button
                onClick={startExport}
                disabled={exporting || !ffmpegReady || clips.length === 0}
                className="command-button command-primary flex-1 font-medium"
              >
                {exporting ? "Exporting..." : "Export"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ExportDialog;
