import React, { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { HighlightProject } from "../../types/highlights";

interface ProjectsDialogProps {
  isOpen: boolean;
  projects: HighlightProject[];
  currentId: string | null;
  onOpen: (project: HighlightProject) => void;
  onNew: () => void;
  onDelete: (project: HighlightProject) => void;
  onClose: () => void;
}

const ProjectsDialog: React.FC<ProjectsDialogProps> = ({
  isOpen,
  projects,
  currentId,
  onOpen,
  onNew,
  onDelete,
  onClose,
}) => {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="projects-title"
        className="bg-zinc-800 rounded-lg shadow-xl w-[480px] max-h-[600px] p-6 border border-zinc-700 flex flex-col"
      >
        <div className="flex justify-between items-center mb-4">
          <h2 id="projects-title" className="text-xl font-bold text-white">
            Highlight reels
          </h2>
          <button onClick={onClose} aria-label="Close" className="text-zinc-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        <button
          onClick={onNew}
          className="mb-3 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded transition-colors"
        >
          <Plus size={16} /> New reel
        </button>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-2">
          {projects.length === 0 ? (
            <p className="text-center text-sm text-zinc-400 py-6">No saved reels yet</p>
          ) : (
            projects.map((p) => (
              <div
                key={p.id}
                className={`flex items-center gap-2 p-3 rounded border ${
                  p.id === currentId ? "bg-blue-900/30 border-blue-600" : "bg-zinc-700 border-zinc-600"
                }`}
              >
                <button onClick={() => onOpen(p)} className="flex-1 min-w-0 text-left">
                  <div className="font-semibold text-white truncate">{p.name}</div>
                  <div className="text-xs text-zinc-400">
                    {p.clips.length} {p.clips.length === 1 ? "clip" : "clips"} ·{" "}
                    {new Date(p.updatedAt).toLocaleString()}
                  </div>
                </button>
                {confirmId === p.id ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => {
                        onDelete(p);
                        setConfirmId(null);
                      }}
                      className="px-2 py-1 text-xs rounded bg-red-600 hover:bg-red-700 text-white"
                    >
                      Delete
                    </button>
                    <button
                      onClick={() => setConfirmId(null)}
                      className="px-2 py-1 text-xs rounded bg-zinc-600 hover:bg-zinc-500 text-white"
                    >
                      Keep
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmId(p.id)}
                    aria-label={`Delete ${p.name}`}
                    title="Delete reel (the videos are not touched)"
                    className="shrink-0 p-1.5 rounded text-zinc-400 hover:text-red-300 hover:bg-zinc-600"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default ProjectsDialog;
