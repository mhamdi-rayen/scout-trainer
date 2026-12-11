import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { FolderOpen, Play } from "lucide-react";
import { LastExport } from "../../types/highlights";

const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function LastExportPopover({ lastExport }: { lastExport: LastExport }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  const run = (command: "open_file" | "show_in_folder") =>
    invoke(command, { path: lastExport.path }).then(() => setError(""))
      .catch(() => setError("The exported file was moved or deleted. Export the reel again."));

  return <div ref={root} className="highlight-export">
    <button ref={trigger} className="highlight-export-trigger" aria-haspopup="dialog" aria-expanded={open}
      aria-label="Last export" title="Last export" onClick={() => { setError(""); setOpen(!open); }}><Play size={20} aria-hidden="true" /></button>
    {open && <div role="dialog" aria-label="Last export" className="highlight-export-popover">
      <p className="highlight-export-name" title={lastExport.path}>{lastExport.path.split(/[\\/]/).pop()}</p>
      <p className="highlight-card-meta">{dateTimeFormat.format(new Date(lastExport.exportedAt))} · {lastExport.quality} · {lastExport.clipCount} {lastExport.clipCount === 1 ? "clip" : "clips"}</p>
      {error && <p role="alert" className="highlight-export-error">{error}</p>}
      <div className="highlight-export-actions">
        <button autoFocus className="library-button library-primary" onClick={() => void run("open_file")}><Play size={14} />Open video</button>
        <button className="library-button" onClick={() => void run("show_in_folder")}><FolderOpen size={14} />Show in folder</button>
      </div>
    </div>}
  </div>;
}
