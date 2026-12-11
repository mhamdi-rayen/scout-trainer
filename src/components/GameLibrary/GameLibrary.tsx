import { useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Film, Plus, Radio, Search } from "lucide-react";
import { useGameStore } from "../../stores/gameStore";
import { useCommandDraftStore } from "../../stores/commandDraftStore";
import { useScoutingStore } from "../../stores/scoutingStore";
import { useManagementStore } from "../../stores/managementStore";
import { useNewShortcut } from "../../hooks/useNewShortcut";
import { Game } from "../../types/game";
import { restoreGame } from "../../utils/openGame";
import { pickVideoFile } from "../../utils/videoDialog";
import { describeFormat } from "../../types/gameFormat";
import { Field } from "../FormFields/FormFields";
import GameActionsMenu from "./GameActionsMenu";

const TypeIcon = ({ type }: { type?: string }) => {
  const Icon = type === "Live Scout" || type === "Manual Scout" ? Radio : Film;
  return <Icon size={16} aria-hidden="true" />;
};
import NewGameDialog from "../NewGameDialog/NewGameDialog";
import Modal from "../Modal/Modal";
import logo from "../../assets/logo.png";
import "./GameLibrary.css";

const dateFormat = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" });
const monthFormat = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "long" });
const formatDate = (date: Date) => Number.isFinite(date.getTime()) ? dateFormat.format(date) : "Invalid date";

function Branding({ version, compact = false }: { version: string; compact?: boolean }) {
  return <div className={`library-brand${compact ? " library-brand-compact" : ""}`}>
    <img src={logo} alt="" draggable={false} />
    <div><h1>Scout Trainer{version && <span>v{version}</span>}</h1><p>Created with <span className="text-red-500">♥</span> by Rayen Mhamdi</p></div>
  </div>;
}

export default function GameLibrary({ version }: { version: string }) {
  const { games, loading, loaded, error: loadError, loadGames } = useGameStore();
  const { currentSeasonId, loaded: seasonsLoaded, loading: seasonsLoading, error: seasonError, load: loadSeasons } = useManagementStore();
  const seasonGames = useMemo(() => seasonsLoaded && currentSeasonId
    ? games.filter((game) => game.season_id === currentSeasonId) : [], [games, seasonsLoaded, currentSeasonId]);
  const drafts = useCommandDraftStore((state) => state.games);
  const [query, setQuery] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [opening, setOpening] = useState(false);
  const [missingVideo, setMissingVideo] = useState<Game | null>(null);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<Game | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [infoGame, setInfoGame] = useState<Game | null>(null);
  const [renaming, setRenaming] = useState<Game | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameBusy, setRenameBusy] = useState(false);
  const [renameError, setRenameError] = useState("");
  useNewShortcut(() => { if (loaded && !loading && seasonsLoaded) setShowNew(true); });
  const groups = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    const rows = seasonGames.map((game) => {
      const date = drafts[game.id] ? drafts[game.id].details.dateTime : game.game_date;
      return { game, date: date ? new Date(date) : new Date(game.created_at * 1000) };
    }).filter(({ game }) => !search || game.name.toLocaleLowerCase().includes(search))
      .sort((a, b) => (b.date.getTime() || 0) - (a.date.getTime() || 0) || b.game.created_at - a.game.created_at);
    const result = new Map<string, { label: string; rows: typeof rows }>();
    for (const row of rows) {
      const valid = Number.isFinite(row.date.getTime());
      const key = valid ? `${row.date.getFullYear()}-${row.date.getMonth()}` : "invalid";
      const group = result.get(key) ?? { label: valid ? monthFormat.format(row.date) : "Invalid game date", rows: [] };
      group.rows.push(row);
      result.set(key, group);
    }
    return [...result.entries()];
  }, [seasonGames, drafts, query]);

  const open = async (game: Game) => {
    if (opening) return;
    setOpening(true);
    setError("");
    try {
      const info = await invoke<Game>("open_game", { gamePath: game.path });
      if (!info.video_found) setMissingVideo(info);
      else await restoreGame(info);
    } catch (failure) { setError(`Failed to open game: ${String(failure)}`); }
    finally { setOpening(false); }
  };
  const locateVideo = async () => {
    if (!missingVideo || opening) return;
    setOpening(true);
    setError("");
    try {
      const path = await pickVideoFile(`Locate the video for ${missingVideo.name}`);
      if (!path) return;
      const game = await invoke<Game>("set_game_video", { gamePath: missingVideo.path, videoPath: path });
      await restoreGame(game);
      setMissingVideo(null);
    } catch (failure) { setError(`Failed to open game: ${String(failure)}`); }
    finally { setOpening(false); }
  };
  const populated = seasonGames.length > 0;
  const renameGame = async () => {
    if (!renaming || renameBusy || !renameValue.trim()) return;
    setRenameBusy(true);
    setRenameError("");
    try {
      const updated = await invoke<Game>("rename_game", { gamePath: renaming.path, newName: renameValue.trim() });
      const store = useGameStore.getState();
      store.setGames(store.games.map((item) => item.id === updated.id ? { ...item, name: updated.name } : item));
      if (store.currentGame?.id === updated.id) store.setCurrentGame({ ...store.currentGame, name: updated.name });
      setRenaming(null);
    } catch (failure) {
      setRenameError(`Failed to rename game: ${String(failure)}`);
    } finally {
      setRenameBusy(false);
    }
  };
  const deleteGame = async () => {
    if (!deleting || deletingBusy) return;
    setDeletingBusy(true);
    setDeleteError("");
    try {
      await invoke("delete_game", { gamePath: deleting.path });
      const store = useGameStore.getState();
      const wasCurrentGame = store.currentGame?.id === deleting.id;
      store.removeGame(deleting.id);
      useCommandDraftStore.getState().removeDraft(deleting.id);
      if (wasCurrentGame) useScoutingStore.getState().reset();
      setDeleting(null);
    } catch (failure) {
      setDeleteError(`Failed to delete game: ${String(failure)}`);
    } finally {
      setDeletingBusy(false);
    }
  };
  return <main id="main-content" className={`library-page library-home${populated ? "" : " library-home-empty"}`}>
    <header className="library-home-header">
      {populated && <Branding version={version} compact />}
      <div className="library-toolbar">
        {populated && <label className="library-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search games</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search games..." /></label>}
        <button className="library-button library-primary" onClick={() => setShowNew(true)} disabled={!loaded || loading || !seasonsLoaded}><Plus size={16} />New game</button>
      </div>
    </header>
    {loadError && <div role="alert" className="library-error">{loadError}<button className="library-button" onClick={() => void loadGames()}>Retry</button></div>}
    {seasonError && <div role="alert" className="library-error">{seasonError}<button className="library-button" onClick={() => void loadSeasons()}>Retry seasons</button></div>}
    {seasonsLoading && <p role="status" className="library-description">Loading seasons...</p>}
    {seasonsLoaded && !currentSeasonId && <p role="status" className="library-description">Select a current season in Management &gt; Seasons to view its games.</p>}
    {seasonsLoaded && currentSeasonId && loaded && !loading && !populated && <p role="status" className="library-description">No games in the current season yet. Create a new game to get started.</p>}
    {error && !missingVideo && <p role="alert" className="library-error">{error}</p>}
    {loading && <p role="status" className="library-description">Loading games...</p>}
    {opening && <p role="status" className="library-description">Opening game...</p>}
    {!populated ? loaded && !loading && <div className="library-welcome"><Branding version={version} /></div> :
      <div className="library-table-scroll"><table className="library-table library-games-table">
        <caption className="sr-only">Games grouped by game month, or creation month when no game date is set</caption>
        <thead><tr><th scope="col">Game name</th><th scope="col">Game date</th><th scope="col">Type</th><th scope="col">Created at</th><th scope="col" className="library-actions">Actions</th></tr></thead>
        {groups.map(([key, group]) => <tbody key={key}>
          <tr className="library-month"><th colSpan={5} scope="rowgroup">{group.label}</th></tr>
          {group.rows.map(({ game, date }) => <tr key={game.id} className="library-game-row">
            <th scope="row"><button className="library-open" disabled={opening} onClick={() => void open(game)}><TypeIcon type={game.scout_type} /><span>{game.name}</span></button></th>
            <td><time dateTime={Number.isFinite(date.getTime()) ? date.toISOString() : undefined}>{formatDate(date)}</time></td>
            <td><span className="library-type">{game.scout_type ?? "Video Scout"}</span></td>
            <td><time dateTime={new Date(game.created_at * 1000).toISOString()}>{formatDate(new Date(game.created_at * 1000))}</time></td>
            <td className="library-game-actions"><GameActionsMenu gameName={game.name} disabled={opening || deletingBusy}
              onInfo={() => setInfoGame(game)} onRename={() => { setRenameError(""); setRenameValue(game.name); setRenaming(game); }}
              onDelete={() => { setDeleteError(""); setDeleting(game); }} /></td>
          </tr>)}
        </tbody>)}
      </table>
      {groups.length === 0 && <p role="status" className="library-empty">No games match "{query}".</p>}</div>}
    <NewGameDialog isOpen={showNew} onClose={() => setShowNew(false)} />
    {infoGame && <Modal title="Game infos" onClose={() => setInfoGame(null)}>
      <div className="command-dialog-body">
        <dl className="game-info-list">
          <dt>Name</dt><dd>{infoGame.name}</dd>
          <dt>Type</dt><dd>{infoGame.scout_type ?? "Video Scout"}</dd>
          <dt>Coding type</dt><dd>{infoGame.coding_type ?? "Basic"}</dd>
          <dt>Game date</dt><dd>{infoGame.game_date ? formatDate(new Date(infoGame.game_date)) : "Not set"}</dd>
          <dt>Created</dt><dd>{formatDate(new Date(infoGame.created_at * 1000))}</dd>
          <dt>Season</dt><dd>{infoGame.season_name ?? "None"}</dd>
          <dt>Format</dt><dd>{infoGame.format ? `${infoGame.format.name} (${describeFormat(infoGame.format)})` : "Not set"}</dd>
          {(infoGame.scout_type ?? "Video Scout") === "Video Scout" || infoGame.videos?.length ? <><dt>Videos</dt><dd>{(infoGame.videos?.length ? infoGame.videos : infoGame.video_path ? [infoGame.video_path] : []).map((path) => <div key={path}>{path}</div>)}</dd></> : null}
          <dt>Folder</dt><dd>{infoGame.path}</dd>
        </dl>
      </div>
      <footer className="command-dialog-footer"><button type="button" autoFocus className="command-button" onClick={() => setInfoGame(null)}>Close</button></footer>
    </Modal>}
    {renaming && <Modal title="Rename game" busy={renameBusy} onClose={() => setRenaming(null)}>
      <form onSubmit={(event) => { event.preventDefault(); void renameGame(); }}>
        <div className="command-dialog-body">
          <Field label="Game name"><input autoFocus required value={renameValue} disabled={renameBusy} onChange={(e) => setRenameValue(e.target.value)} /></Field>
          {renameError && <p role="alert" className="text-red-300">{renameError}</p>}
        </div>
        <footer className="command-dialog-footer">
          <button type="button" className="command-button" disabled={renameBusy} onClick={() => setRenaming(null)}>Cancel</button>
          <button type="submit" className="command-button command-accent" disabled={renameBusy || !renameValue.trim()}>{renameBusy ? "Saving..." : "Rename"}</button>
        </footer>
      </form>
    </Modal>}
    {deleting && <Modal title="Delete game?" busy={deletingBusy} onClose={() => setDeleting(null)}>
      <div className="command-dialog-body">
        <p>Delete "{deleting.name}"?</p>
        <p>This permanently deletes the game folder, including its scouting data and metadata. This cannot be undone. Source videos outside the game folder are kept.</p>
        {deleteError && <p role="alert" className="text-red-300">{deleteError}</p>}
      </div>
      <footer className="command-dialog-footer">
        <button type="button" autoFocus className="command-button" disabled={deletingBusy} onClick={() => setDeleting(null)}>Cancel</button>
        <button type="button" className="command-button library-danger" disabled={deletingBusy} onClick={() => void deleteGame()}>{deletingBusy ? "Deleting..." : "Delete game"}</button>
      </footer>
    </Modal>}
    {missingVideo && <Modal title="Video not found" busy={opening} onClose={() => { setMissingVideo(null); setError(""); }}>
      <div className="command-dialog-body">
        <p>The video for "{missingVideo.name}" was moved, renamed or deleted. Locate it to open the game.</p>
        {missingVideo.video_path && <p className="command-muted break-all">Last known location: {missingVideo.video_path}</p>}
        {error && <p role="alert" className="text-red-300">{error}</p>}
      </div>
      <footer className="command-dialog-footer"><button className="command-button" disabled={opening} onClick={() => { setMissingVideo(null); setError(""); }}>Cancel</button><button autoFocus className="command-button command-primary" disabled={opening} onClick={() => void locateVideo()}>{opening ? "Opening..." : "Locate video..."}</button></footer>
    </Modal>}
  </main>;
}
