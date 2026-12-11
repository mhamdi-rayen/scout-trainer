import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { AlertTriangle, ArrowLeft, Film, X } from "lucide-react";
import { Game, locateVideo as locateFile } from "../../types/game";
import {
  DEFAULT_OVERLAY,
  DEFAULT_PAD_AFTER,
  DEFAULT_PAD_BEFORE,
  HighlightClip,
  HighlightProject,
  LibraryGame,
  clipKey,
  clipRange,
} from "../../types/highlights";
import { parseCodesLines } from "../../utils/rallies";
import { pickVideoFile } from "../../utils/videoDialog";
import RallyLibrary, { LibrarySelection } from "./RallyLibrary";
import ClipPreview from "./ClipPreview";
import ClipSettings from "./ClipSettings";
import ClipStrip from "./ClipStrip";
import ExportDialog from "./ExportDialog";

interface HighlightsStudioProps {
  initialProject: HighlightProject;
  onBack: () => void;
}

const HighlightsStudio: React.FC<HighlightsStudioProps> = ({ initialProject, onBack }) => {
  const [library, setLibrary] = useState<LibraryGame[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(true);
  const [project, setProject] = useState<HighlightProject>(initialProject);
  const [selectedId, setSelectedId] = useState<string | null>(initialProject.clips[0]?.id ?? null);
  const [reelPlaying, setReelPlaying] = useState(false);
  const [playToken, setPlayToken] = useState(0);
  const [showExport, setShowExport] = useState(false);
  const [error, setError] = useState("");

  // Changes are saved automatically; dirtyRef avoids saving reels the user never touched
  const dirtyRef = useRef(false);
  const projectRef = useRef(project);
  projectRef.current = project;

  const update = (fn: (p: HighlightProject) => HighlightProject) => {
    dirtyRef.current = true;
    setProject(fn);
  };

  const saveProject = useCallback(async (p: HighlightProject) => {
    const saved = { ...p, updatedAt: Date.now() };
    dirtyRef.current = false;
    await invoke("save_highlight_project", { project: saved });
  }, []);

  const flush = useCallback(async () => {
    if (dirtyRef.current) await saveProject(projectRef.current);
  }, [saveProject]);

  useEffect(() => {
    if (!dirtyRef.current) return;
    const timer = setTimeout(() => saveProject(project).catch((e) => setError(String(e))), 600);
    return () => clearTimeout(timer);
  }, [project, saveProject]);

  useEffect(() => () => void flush().catch(console.error), [flush]);

  const loadLibrary = useCallback(async () => {
    setLibraryLoading(true);
    try {
      const gamesDir = await invoke<string>("get_games_dir");
      const games = await invoke<Game[]>("list_games", { gamesDir });
      const entries = await Promise.all(
        games.filter((game) => game.scout_type !== "Manual Scout" && game.scout_type !== "Live Scout").map(async (game): Promise<LibraryGame> => {
          try {
            const lines = await invoke<string[]>("read_codes_file", { gamePath: game.path });
            return { game, rallies: parseCodesLines(lines).rallies };
          } catch (e) {
            return { game, rallies: [], error: `Could not read the codes: ${e}` };
          }
        })
      );
      setLibrary(entries);
    } catch (e) {
      setError(String(e));
    } finally {
      setLibraryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const gamesByPath = useMemo(() => new Map(library.map((l) => [l.game.path, l.game])), [library]);
  const clips = project.clips;
  const selectedClip = clips.find((c) => c.id === selectedId) ?? null;
  const fileFor = useCallback((clip: HighlightClip | null | undefined) => {
    const game = clip && gamesByPath.get(clip.gamePath);
    if (!clip || !game) return undefined;
    const start = clipRange(clip).start;
    const spot = locateFile(game, start);
    return spot && { path: spot.path, offset: start - spot.time };
  }, [gamesByPath]);
  const selectedFile = fileFor(selectedClip);
  const selectedGame = selectedClip ? gamesByPath.get(selectedClip.gamePath) : undefined;
  const inReel = useMemo(() => new Set(clips.map((c) => clipKey(c.gamePath, c.rallyId))), [clips]);

  const isMissing = useCallback(
    (clip: HighlightClip) => !libraryLoading && !gamesByPath.get(clip.gamePath)?.video_found,
    [gamesByPath, libraryLoading]
  );
  const missingClips = clips.filter(isMissing);
  const deletedGames = !libraryLoading && clips.some((c) => !gamesByPath.has(c.gamePath));

  const addClips = (items: LibrarySelection[]) => {
    const added: HighlightClip[] = items
      .filter(({ entry, rally }) => !inReel.has(clipKey(entry.game.path, rally.id)))
      .map(({ entry, rally, rallyNumber }) => ({
        id: crypto.randomUUID(),
        gamePath: entry.game.path,
        gameName: entry.game.name,
        rallyId: rally.id,
        rallyNumber,
        code: rally.code,
        set: rally.set,
        leftScore: rally.left_score,
        rightScore: rally.right_score,
        point: rally.point,
        start: rally.start_sec,
        end: Math.max(rally.end_sec, rally.start_sec),
        padBefore: DEFAULT_PAD_BEFORE,
        padAfter: DEFAULT_PAD_AFTER,
        overlay: { ...DEFAULT_OVERLAY },
      }));
    if (added.length === 0) return;
    update((p) => ({ ...p, clips: [...p.clips, ...added] }));
    setSelectedId(added[0].id);
    setReelPlaying(false);
  };

  const changeClip = (changes: Partial<HighlightClip>) => {
    if (!selectedClip) return;
    update((p) => ({ ...p, clips: p.clips.map((c) => (c.id === selectedClip.id ? { ...c, ...changes } : c)) }));
  };

  const removeClip = (id: string) => {
    const index = clips.findIndex((c) => c.id === id);
    const remaining = clips.filter((c) => c.id !== id);
    update((p) => ({ ...p, clips: p.clips.filter((c) => c.id !== id) }));
    if (selectedId === id) setSelectedId(remaining[Math.min(index, remaining.length - 1)]?.id ?? null);
    setReelPlaying(false);
  };

  const moveClip = (from: number, to: number) =>
    update((p) => {
      const next = [...p.clips];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return { ...p, clips: next };
    });

  const applyToAll = (changes: (source: HighlightClip) => Partial<HighlightClip>) => {
    if (!selectedClip) return;
    const values = changes(selectedClip);
    update((p) => ({ ...p, clips: p.clips.map((c) => ({ ...c, ...values })) }));
  };

  const locateVideo = async (gamePath: string) => {
    const game = gamesByPath.get(gamePath);
    if (!game) return;
    try {
      const path = await pickVideoFile(`Locate the video for ${game.name}`);
      if (!path) return;
      const updated = await invoke<Game>("set_game_video", { gamePath, videoPath: path });
      setLibrary((prev) => prev.map((l) => (l.game.path === gamePath ? { ...l, game: updated } : l)));
    } catch (e) {
      setError(String(e));
    }
  };

  const playReel = () => {
    const first = clips.find((c) => !isMissing(c));
    if (!first) return;
    setSelectedId(first.id);
    setReelPlaying(true);
    setPlayToken((t) => t + 1);
  };

  const handleClipEnd = useCallback(() => {
    if (!reelPlaying) return;
    const index = clips.findIndex((c) => c.id === selectedId);
    const next = clips.slice(index + 1).find((c) => !isMissing(c));
    if (next) {
      setSelectedId(next.id);
      setPlayToken((t) => t + 1);
    } else {
      setReelPlaying(false);
    }
  }, [reelPlaying, clips, selectedId, isMissing]);

  const exportBlocked = clips.length === 0 || missingClips.length > 0;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="h-12 shrink-0 border-b border-zinc-700 bg-zinc-900 px-4 flex items-center gap-3">
        <button
          onClick={() => void flush().catch((e) => setError(String(e))).then(() => !dirtyRef.current && onBack())}
          className="flex items-center gap-1 text-sm text-zinc-300 hover:text-white px-2 py-1 rounded hover:bg-zinc-800"
        >
          <ArrowLeft size={16} /> Back
        </button>
        <Film size={18} className="text-blue-400 shrink-0" />
        <input
          type="text"
          value={project.name}
          onChange={(e) => update((p) => ({ ...p, name: e.target.value }))}
          onBlur={() => !project.name.trim() && update((p) => ({ ...p, name: "New highlights" }))}
          aria-label="Reel name"
          maxLength={80}
          className="min-w-0 w-72 px-2 py-1 bg-transparent border border-transparent hover:border-zinc-600 focus:border-transparent focus:bg-[#3d4a5c] rounded text-white font-semibold focus:outline-none"
        />
        <div className="flex-1" />
        <button
          onClick={() => setShowExport(true)}
          disabled={exportBlocked}
          title={
            clips.length === 0
              ? "Add rallies to the reel first"
              : missingClips.length > 0
                ? "Some videos are missing"
                : undefined
          }
          className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 disabled:text-zinc-400 text-white text-sm font-medium rounded transition-colors"
        >
          Export video
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 bg-red-900/50 border-b border-red-700 px-4 py-2 text-red-200 text-sm">
          <span className="flex-1 break-words">{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss" className="text-red-200 hover:text-white">
            <X size={16} />
          </button>
        </div>
      )}
      {missingClips.length > 0 && (
        <div className="flex items-center gap-2 bg-amber-900/30 border-b border-amber-700 px-4 py-2 text-amber-200 text-sm">
          <AlertTriangle size={16} className="shrink-0" />
          {deletedGames
            ? "Some clips come from games that were deleted. Remove them to export."
            : `The video is missing for ${missingClips.length} ${missingClips.length === 1 ? "clip" : "clips"}. Use "Locate video" in the library to export.`}
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        <aside className="w-[320px] shrink-0 border-r border-zinc-700 bg-zinc-900/60 p-3 flex flex-col min-h-0">
          <RallyLibrary
            library={library}
            loading={libraryLoading}
            inReel={inReel}
            onAdd={addClips}
            onLocate={locateVideo}
          />
        </aside>
        <main className="flex-1 min-w-0 p-4 flex flex-col min-h-0">
          <ClipPreview
            clip={selectedClip}
            videoPath={selectedFile?.path}
            timeOffset={selectedFile?.offset}
            videoFound={!!selectedGame?.video_found}
            playToken={playToken}
            onClipEnd={handleClipEnd}
            onLocate={() => selectedClip && locateVideo(selectedClip.gamePath)}
            onUserPause={() => setReelPlaying(false)}
          />
        </main>
        <aside className="w-[280px] shrink-0 border-l border-zinc-700 bg-zinc-900/60 p-3 flex flex-col min-h-0">
          <ClipSettings
            clip={selectedClip}
            onChange={changeClip}
            onApplyOverlayToAll={() => applyToAll((c) => ({ overlay: { ...c.overlay } }))}
            onApplyPaddingToAll={() => applyToAll((c) => ({ padBefore: c.padBefore, padAfter: c.padAfter }))}
            onRemove={() => selectedClip && removeClip(selectedClip.id)}
          />
        </aside>
      </div>

      <ClipStrip
        clips={clips}
        selectedId={selectedId}
        reelPlaying={reelPlaying}
        isMissing={isMissing}
        onSelect={(id) => {
          setSelectedId(id);
          setReelPlaying(false);
        }}
        onMove={moveClip}
        onRemove={removeClip}
        onPlayReel={playReel}
        onStopReel={() => setReelPlaying(false)}
      />

      <ExportDialog
        isOpen={showExport}
        projectName={project.name}
        projectId={project.id}
        quality={project.quality}
        clips={clips}
        videoFor={fileFor}
        onQualityChange={(quality) => update((p) => ({ ...p, quality }))}
        onExported={(path) => update((p) => ({
          ...p,
          lastExport: { path, exportedAt: Date.now(), quality: p.quality, clipCount: p.clips.length },
        }))}
        onClose={() => setShowExport(false)}
      />
    </div>
  );
};

export default HighlightsStudio;
