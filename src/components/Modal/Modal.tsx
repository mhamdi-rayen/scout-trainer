import { ReactNode, useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { useDraggable } from "../../hooks/useDraggable";
import "../CommandDialog/CommandDialog.css";

export default function Modal({ title, children, onClose, busy = false, wide = false, className = "" }: {
  title: string; children: ReactNode; onClose: () => void; busy?: boolean; wide?: boolean; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDraggable(ref, "viewport");
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog ref={ref} style={drag.style} className={`command-dialog library-modal${wide ? " command-dialog-stats" : ""}${className ? ` ${className}` : ""}`}
    aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
    onKeyDown={(event) => event.stopPropagation()}>
    <div className="command-dialog-form">
      <header className="command-dialog-header" {...drag.pointerHandlers} data-dragging={drag.dragging}
        tabIndex={0} onKeyDown={drag.onKeyDown}
        title="Drag to move; focus the header and use arrow keys to move 10px, Shift + arrows for 1px">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="command-button command-icon-button" aria-label="Close dialog" disabled={busy} onClick={onClose}><X size={16} /></button>
      </header>
      {children}
    </div>
  </dialog>;
}
