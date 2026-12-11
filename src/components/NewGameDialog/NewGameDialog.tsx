import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useGameStore } from "../../stores/gameStore";
import { useScoutingStore } from "../../stores/scoutingStore";
import { useManagementStore } from "../../stores/managementStore";
import { useViewStore } from "../../stores/viewStore";
import { Game, ScoutType, CodingType } from "../../types/game";
import { describeFormat, OFFICIAL_FORMAT, OFFICIAL_FORMAT_ID } from "../../types/gameFormat";
import { useSettingsStore } from "../../stores/settingsStore";
import { pickVideoFiles, probeVideoDuration } from "../../utils/videoDialog";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Field } from "../FormFields/FormFields";
import Modal from "../Modal/Modal";

interface NewGameDialogProps { isOpen: boolean; onClose: () => void }

function localNow() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

const GAME_TYPES: { id: ScoutType; label: string; description: string; disabled?: boolean }[] = [
  { id: "Video Scout", label: "Video Scout", description: "Scout with the help of one or more videos." },
  { id: "Live Scout", label: "Live Scout", description: "Scout in real time, with or without a camera feed or stream." },
];

const CODING_TYPES: { id: CodingType; label: string; description: string }[] = [
  { id: "Basic", label: "Basic", description: "Minimal actions, with human readable codes." },
  { id: "Professional", label: "Professional", description: "Follows the volleyball coding standards." },
];

function NewGameForm({ onClose }: { onClose: () => void }) {
  const [gameName, setGameName] = useState("");
  const [gameDate, setGameDate] = useState(localNow);
  const customFormats = useSettingsStore((state) => state.keyboardConfig.gameFormats);
  const allFormats = [OFFICIAL_FORMAT, ...(customFormats ?? [])];
  const [formatId, setFormatId] = useState(OFFICIAL_FORMAT_ID);
  const [codingType, setCodingType] = useState<CodingType>("Basic");
  const [scoutType, setScoutType] = useState<ScoutType>("Video Scout");
  const [videos, setVideos] = useState<string[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { seasons, currentSeasonId, loaded, error: managementError, load } = useManagementStore();
  const season = seasons.find((item) => item.id === currentSeasonId);

  const addVideos = async () => {
    setError("");
    try {
      const paths = await pickVideoFiles();
      setVideos((current) => [...current, ...paths.filter((path) => !current.includes(path))]);
    } catch (failure) { setError(`Failed to select videos: ${String(failure)}`); }
  };
  const move = (from: number, to: number) => setVideos((current) => {
    if (to < 0 || to >= current.length) return current;
    const next = [...current];
    next.splice(to, 0, next.splice(from, 1)[0]);
    return next;
  });
  const createGame = async () => {
    setError("");
    if (!season) { setError("Set a current season in Management > Seasons first."); return; }
    if (!gameDate) { setError("Set the game date."); return; }
    if (scoutType === "Video Scout" && videos.length === 0) { setError("Select at least one video file."); return; }
    setLoading(true);
    const format = allFormats.find((item) => item.id === formatId) ?? OFFICIAL_FORMAT;
    try {
      const videoDurations = scoutType === "Video Scout" ? await Promise.all(videos.map(probeVideoDuration)) : [];
      const gamesDir = await invoke<string>("ensure_games_dir");
      const game = await invoke<Game>("create_game", {
        gamesDir, gameName: gameName.trim(), scoutType,
        videoSources: scoutType === "Video Scout" ? videos : [], videoDurations, gameDate, format, codingType,
      });
      useScoutingStore.getState().reset();
      useGameStore.getState().setCurrentGame({ ...game, videoPath: game.video_path ?? undefined });
      useGameStore.getState().addGame(game);
      useViewStore.getState().setView("scouting");
      onClose();
    } catch (failure) { setError(`Failed to create game: ${failure instanceof Error ? failure.message : String(failure)}`); }
    finally { setLoading(false); }
  };
  return <Modal title="New game" onClose={onClose} busy={loading} className="command-dialog-new-game">
    <form className="command-dialog-form" onSubmit={(event) => { event.preventDefault(); void createGame(); }}>
      <fieldset className="command-dialog-body" disabled={loading}>
        {error && <p role="alert" className="text-red-300">{error}</p>}
        {managementError && <p role="alert" className="text-red-300">{managementError} <button type="button" className="command-button" onClick={() => void load()}>Retry</button></p>}
        {!loaded ? <p role="status">Loading management data...</p> : season ?
          <p className="command-notice">Season: {season.name} (current)</p> :
          <div className="command-stack"><p className="text-amber-200">Set a current season before creating a game.</p><button type="button" className="command-button" onClick={() => { onClose(); useViewStore.getState().setView("seasons"); }}>Manage seasons</button></div>}
        <div role="radiogroup" aria-label="Game type" className="command-type-grid command-type-grid-2">
          {GAME_TYPES.map((type) => <button key={type.id} type="button" role="radio" aria-checked={scoutType === type.id}
            disabled={type.disabled} className="command-type-button" onClick={() => setScoutType(type.id)}>
            <strong>{type.label}</strong><span>{type.description}</span>
          </button>)}
        </div>
        <div className="command-grid command-grid-name-date">
          <Field label="Game name (required)"><input autoFocus required value={gameName} onChange={(e) => setGameName(e.target.value)}           placeholder="e.g., COKvsESK" /></Field>
          <Field label="Game date (required)"><input type="datetime-local" required value={gameDate} onChange={(e) => setGameDate(e.target.value)} /></Field>
        </div>
        <div className="command-stack">
          <span id="coding-type-label" className="command-muted">Coding type (how actions are written as codes)</span>
          <div role="radiogroup" aria-labelledby="coding-type-label" aria-describedby="coding-type-hint" className="command-segmented">
            {CODING_TYPES.map((type) => <button key={type.id} type="button" role="radio" aria-checked={codingType === type.id}
              onClick={() => setCodingType(type.id)}>{type.label}</button>)}
          </div>
          <p id="coding-type-hint" className="command-muted">{CODING_TYPES.find((type) => type.id === codingType)?.description}</p>
        </div>
        <Field label="Game format"><select value={formatId} onChange={(e) => setFormatId(e.target.value)}>
          {allFormats.map((item) => <option key={item.id} value={item.id}>{item.name} - {describeFormat(item)}</option>)}
        </select></Field>
        {scoutType === "Video Scout" && <section className="command-section" aria-labelledby="new-game-videos">
          <h3 id="new-game-videos">Videos (required)</h3>
          {videos.length > 1 && <p className="command-muted">They play as one video, in this order. Drag or use the arrows.</p>}
          {videos.length > 0 && <ol className="command-video-list">
            {videos.map((path, index) => <li key={path} draggable
              onDragStart={() => setDragIndex(index)} onDragOver={(event) => event.preventDefault()}
              onDrop={() => { if (dragIndex !== null) move(dragIndex, index); setDragIndex(null); }}>
              <span className="command-video-index">{index + 1}</span>
              <span className="command-video-name" title={path}>{path.split(/[/\\]/).pop()}</span>
              <button type="button" className="command-icon-button" aria-label={`Move ${path.split(/[/\\]/).pop()} up`} disabled={index === 0} onClick={() => move(index, index - 1)}><ArrowUp size={14} aria-hidden="true" /></button>
              <button type="button" className="command-icon-button" aria-label={`Move ${path.split(/[/\\]/).pop()} down`} disabled={index === videos.length - 1} onClick={() => move(index, index + 1)}><ArrowDown size={14} aria-hidden="true" /></button>
              <button type="button" className="command-icon-button" aria-label={`Remove ${path.split(/[/\\]/).pop()}`} onClick={() => setVideos((current) => current.filter((item) => item !== path))}><X size={14} aria-hidden="true" /></button>
            </li>)}
          </ol>}
          <button type="button" className="command-button flex items-center gap-2" onClick={() => void addVideos()}><Plus size={14} aria-hidden="true" />{videos.length ? "Add more videos..." : "Select video files..."}</button>
        </section>}
      </fieldset>
      <footer className="command-dialog-footer"><button type="button" className="command-button" onClick={onClose} disabled={loading}>Cancel</button><button type="submit" className="command-button command-primary" disabled={loading || !loaded || !season}>{loading ? "Creating..." : "Start Scouting"}</button></footer>
    </form>
  </Modal>;
}

export default function NewGameDialog({ isOpen, onClose }: NewGameDialogProps) {
  return isOpen ? <NewGameForm onClose={onClose} /> : null;
}
