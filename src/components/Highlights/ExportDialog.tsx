import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { save } from "@tauri-apps/plugin-dialog";
import { CheckCircle2, FolderOpen, Play, X } from "lucide-react";
import { ExportQuality, HighlightClip, OUTPUT_SIZES, clipRange } from "../../types/highlights";
import { overlayPngBytes } from "../../utils/overlay";

interface ExportDialogProps {
  isOpen: boolean;
  projectName: string;
  quality: ExportQuality;
  clips: HighlightClip[];
  videoPathFor: (clip: HighlightClip) => string | undefined;
  onQualityChange: (quality: ExportQuality) => void;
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
  quality,
  clips,
  videoPathFor,
  onQualityChange,
  onClose,
}) => {
  const [outputPath, setOutputPath] = useState("");
  const [burnOverlay, setBurnOverlay] = useState(true);
  const [status, setStatus] = useState<Status>("idle");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState("");
  const [ffmpegReady, setFfmpegReady] = useState(true);
  const savedPathRef = useRef("");

  useEffect(() => {
    if (!isOpen) return;
    setStatus("idle");
    setProgress(null);
    setError("");
    invoke<boolean>("is_ffmpeg_available").then(setFfmpegReady).catch(() => setFfmpegReady(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const exporting = status === "exporting";

  const chooseFile = async () => {
    const path = await save({
      title: "Export highlights",
      defaultPath: outputPath || `${safeFileName(projectName)}.mp4`,
      filters: [{ name: "MP4 video", extensions: ["mp4"] }],
    });
    if (path) {
      setOutputPath(/\.mp4$/i.test(path) ? path : `${path}.mp4`);
      return path;
    }
    return null;
  };

  const startExport = async () => {
    setError("");
    let target = outputPath;
    if (!target) {
      const chosen = await chooseFile();
      if (!chosen) return;
      target = /\.mp4$/i.test(chosen) ? chosen : `${chosen}.mp4`;
    }

    setStatus("exporting");
    setProgress({ clip: 0, total: clips.length, percent: 0 });
    const unlisten = await listen<Progress>("highlights-export-progress", (e) => setProgress(e.payload));
    try {
      const { width, height } = OUTPUT_SIZES[quality];
      const requestClips = [];
      for (const clip of clips) {
        const { start, end } = clipRange(clip);
        requestClips.push({
          videoPath: videoPathFor(clip) ?? "",
          start,
          end,
          overlayPng: burnOverlay ? await overlayPngBytes(clip, width, height) : null,
        });
      }
      const saved = await invoke<string>("export_highlights", {
        request: { outputPath: target, width, height, clips: requestClips },
      });
      savedPathRef.current = saved;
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
      unlisten();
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
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        className="bg-zinc-800 rounded-lg shadow-xl w-[480px] p-6 border border-zinc-700"
      >
        <div className="flex justify-between items-center mb-4">
          <h2 id="export-title" className="text-xl font-bold text-white">
            Export highlights
          </h2>
          <button
            onClick={onClose}
            disabled={exporting}
            aria-label="Close"
            className="text-zinc-400 hover:text-white disabled:opacity-40 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {!ffmpegReady && (
          <div className="mb-4 p-3 bg-red-900/50 border border-red-700 rounded text-red-200 text-sm">
            FFmpeg was not found next to Scout Trainer, so videos cannot be exported. Download Scout Trainer again
            to restore it.
          </div>
        )}
        {error && (
          <div role="alert" className="mb-4 p-3 bg-red-900/50 border border-red-700 rounded text-red-200 text-sm break-words">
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
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-white rounded transition-colors"
              >
                <FolderOpen size={16} /> Show in folder
              </button>
              <button
                onClick={() => invoke("open_file", { path: savedPathRef.current }).catch((e) => setError(String(e)))}
                autoFocus
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors font-medium"
              >
                <Play size={16} /> Open video
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <span className="block text-sm font-medium text-zinc-300 mb-1">File</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={outputPath}
                  placeholder="Choose where to save the video"
                  aria-label="Output file"
                  className="flex-1 min-w-0 px-3 py-2 bg-zinc-900 border border-zinc-600 rounded text-sm text-white placeholder-zinc-500"
                />
                <button
                  onClick={chooseFile}
                  disabled={exporting}
                  className="px-3 py-2 bg-zinc-700 hover:bg-zinc-600 disabled:opacity-40 text-white text-sm rounded transition-colors"
                >
                  Browse...
                </button>
              </div>
            </div>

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
                  className="flex-1 px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-white rounded transition-colors"
                >
                  Cancel export
                </button>
              ) : (
                <button
                  onClick={onClose}
                  className="flex-1 px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-white rounded transition-colors"
                >
                  Close
                </button>
              )}
              <button
                onClick={startExport}
                disabled={exporting || !ffmpegReady || clips.length === 0}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded transition-colors font-medium"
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
