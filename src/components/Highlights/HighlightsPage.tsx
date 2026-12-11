import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Clapperboard, Film, Plus, Trash2 } from "lucide-react";
import { HighlightProject } from "../../types/highlights";
import { useManagementStore } from "../../stores/managementStore";
import { useNewShortcut } from "../../hooks/useNewShortcut";
import { useViewStore } from "../../stores/viewStore";
import Modal from "../Modal/Modal";
import HighlightsStudio from "./HighlightsStudio";
import LastExportPopover from "./LastExportPopover";
import "../GameLibrary/GameLibrary.css";
import "./HighlightsPage.css";

const dateFormat = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" });

export default function HighlightsPage() {
  const { seasons, currentSeasonId, loaded } = useManagementStore();
  const currentSeason = seasons.find((season) => season.id === currentSeasonId);
  const [projects, setProjects] = useState<HighlightProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<HighlightProject | null>(null);
  const [deleting, setDeleting] = useState<HighlightProject | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!loaded) return;
    setLoading(true);
    try {
      const list = await invoke<HighlightProject[]>("list_highlight_projects");
      // Reels created before seasons existed join the current season once.
      const unassigned = currentSeasonId ? list.filter((project) => !project.seasonId) : [];
      for (const project of unassigned) {
        project.seasonId = currentSeasonId!;
        await invoke("save_highlight_project", { project });
      }
      setProjects(list);
    } catch (failure) {
      setError(String(failure));
    } finally {
      setLoading(false);
    }
  }, [loaded, currentSeasonId]);

  useEffect(() => { if (!editing) void refresh(); }, [editing, refresh]);
  // Switching season leaves a reel of another season; the studio saves it as it closes.
  useEffect(() => { setEditing((open) => open && open.seasonId !== currentSeasonId ? null : open); }, [currentSeasonId]);
  const highlightsReset = useViewStore((state) => state.highlightsReset);
  useEffect(() => { setEditing(null); }, [highlightsReset]);

  const create = () => {
    if (!currentSeason || editing) return;
    const now = Date.now();
    setEditing({ id: crypto.randomUUID(), name: "New highlights", createdAt: now, updatedAt: now, quality: "1080p", clips: [], seasonId: currentSeason.id });
  };
  useNewShortcut(create);

  if (editing) return <main id="main-content" className="flex-1 flex flex-col min-h-0">
    <HighlightsStudio key={editing.id} initialProject={editing} onBack={() => setEditing(null)} />
  </main>;

  const visible = projects.filter((project) => project.seasonId === currentSeasonId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await invoke("delete_highlight_project", { id: deleting.id });
      setProjects((list) => list.filter((project) => project.id !== deleting.id));
      setDeleting(null);
    } catch (failure) {
      setError(String(failure));
    } finally {
      setBusy(false);
    }
  };

  return <main id="main-content" className="library-page">
    <header className="library-page-heading">
      <div><h1>Highlight reels</h1>
              <p className="library-description"><em>"Great moments are born from great opportunities."</em> — Herb Brooks</p></div>
      <button className="library-button library-primary" onClick={create} disabled={!currentSeason}><Plus size={16} />New highlight</button>
    </header>
    {error && <p role="alert" className="library-error">{error}</p>}
    {!currentSeason ? <div className="library-empty"><Clapperboard size={28} /><h2>No current season</h2><p>Set a current season in Management &gt; Seasons to create reels.</p></div> :
      loading ? <p role="status" className="library-empty">Loading reels...</p> :
      visible.length === 0 ? <div className="library-empty"><Clapperboard size={28} /><h2>No highlights yet</h2><p>Create a reel from the rallies of your games.</p></div> :
      <ul className="highlight-cards">{visible.map((project) => {
        const games = new Set(project.clips.map((clip) => clip.gameName)).size;
        return <li key={project.id} className="highlight-card">
          <button className="highlight-card-open" onClick={() => setEditing(project)} aria-label={`Open ${project.name}`}>
            <span className="highlight-card-thumb" aria-hidden="true"><Film size={28} /></span>
            <span className="highlight-card-name">{project.name}</span>
            <span className="highlight-card-meta">{project.clips.length} {project.clips.length === 1 ? "clip" : "clips"} · {games} {games === 1 ? "game" : "games"}</span>
            <span className="highlight-card-meta">Edited {dateFormat.format(new Date(project.updatedAt))}</span>
          </button>
          {project.lastExport && <LastExportPopover lastExport={project.lastExport} />}
          <button className="delete-icon-button highlight-card-delete" aria-label={`Delete ${project.name}`} title={`Delete ${project.name}`}
            onClick={() => { setError(""); setDeleting(project); }}><Trash2 size={16} aria-hidden="true" /></button>
        </li>;
      })}</ul>}
    {deleting && <Modal title="Delete reel?" busy={busy} onClose={() => setDeleting(null)}>
      <div className="command-dialog-body"><p>Delete "{deleting.name}"? The game videos are not touched.</p></div>
      <footer className="command-dialog-footer">
        <button autoFocus className="command-button" disabled={busy} onClick={() => setDeleting(null)}>Cancel</button>
        <button className="command-button library-danger" disabled={busy} onClick={() => void remove()}>{busy ? "Deleting..." : "Delete"}</button>
      </footer>
    </Modal>}
  </main>;
}
