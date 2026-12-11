import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Game } from "../../types/game";
import { X } from "lucide-react";
import { restoreGame } from "../../utils/openGame";
import { pickVideoFile } from "../../utils/videoDialog";
import { useDraggable } from "../../hooks/useDraggable";

interface OpenGameDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

const OpenGameDialog: React.FC<OpenGameDialogProps> = ({ isOpen, onClose }) => {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [missingVideoGame, setMissingVideoGame] = useState<Game | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const drag = useDraggable(dialogRef, "viewport", isOpen);
  const missingVideoRef = useRef<HTMLDivElement>(null);
  const missingVideoDrag = useDraggable(missingVideoRef, "viewport", isOpen && Boolean(missingVideoGame));
  
  useEffect(() => {
    if (isOpen) {
      setSearch("");
      setMissingVideoGame(null);
      loadGames();
    }
  }, [isOpen]);

  const loadGames = async () => {
    setLoading(true);
    setError("");

    try {
      const gamesDir = await invoke<string>("get_games_dir");
      const gamesList = await invoke<Game[]>("list_games", { gamesDir });
      setGames(gamesList);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleOpenGame = async (game: Game) => {
    setError("");
    try {
      // Re-read the game so a video moved since the list was loaded is detected
      const info = await invoke<Game>("open_game", { gamePath: game.path });
      if (!info.video_found) {
        setMissingVideoGame(info);
        return;
      }
      await loadGame(info);
    } catch (err) {
      setError(`Failed to open game: ${err}`);
    }
  };

  const handleLocateVideo = async () => {
    if (!missingVideoGame) return;
    try {
      const path = await pickVideoFile(`Locate the video for ${missingVideoGame.name}`);
      if (!path) return;
      const info = await invoke<Game>("set_game_video", {
        gamePath: missingVideoGame.path,
        videoPath: path,
      });
      setMissingVideoGame(null);
      await loadGame(info);
    } catch (err) {
      setMissingVideoGame(null);
      setError(`Failed to open game: ${err}`);
    }
  };

  const handleCancelLocate = () => {
    if (!missingVideoGame) return;
    setError(`"${missingVideoGame.name}" was not opened because its video could not be found.`);
    setMissingVideoGame(null);
  };

  const loadGame = async (game: Game) => {
    try {
      await restoreGame(game);
      onClose();
    } catch (err) {
      setError(`Failed to open game: ${err}`);
    }
  };

  const formatDate = (timestamp: string): string => {
    const year = timestamp.substring(0, 4);
    const month = timestamp.substring(4, 6);
    const day = timestamp.substring(6, 8);
    const hour = timestamp.substring(8, 10);
    const minute = timestamp.substring(10, 12);
    const second = timestamp.substring(12, 14);

    return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
  };

  if (!isOpen) return null;

  const query = search.trim().toLowerCase();
  const filteredGames = query ? games.filter((g) => g.name.toLowerCase().includes(query)) : games;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="open-game-title"
        onKeyDown={(event) => event.stopPropagation()}
        style={{ ...drag.style, maxHeight: "min(600px, calc(100dvh - 24px))" }}
        className="draggable-dialog w-[500px] flex flex-col">
        <div className="dialog-drag-header flex justify-between items-center mb-4" {...drag.pointerHandlers}
          data-dragging={drag.dragging} tabIndex={0} onKeyDown={drag.onKeyDown}
          title="Drag to move; focus the header and use arrow keys to move 10px, Shift + arrows for 1px">
          <h2 id="open-game-title" className="text-xl font-bold text-white">Open Game</h2>
          <button
            onClick={onClose}
            aria-label="Close open game dialog"
            className="command-button command-icon-button"
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className="dialog-alert mb-4 text-sm">
            {error}
          </div>
        )}

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by game title..."
          autoFocus
          className="dialog-input mb-3"
        />

        <div className="max-h-[290px] overflow-y-auto pr-1">
          {loading ? (
            <div className="text-center text-zinc-400 py-8">Loading games...</div>
          ) : games.length === 0 ? (
            <div className="text-center text-zinc-400 py-8">No games found</div>
          ) : filteredGames.length === 0 ? (
            <div className="text-center text-zinc-400 py-8">No games match your search</div>
          ) : (
            <div className="space-y-2">
              {filteredGames.map((game) => (
                <button
                  key={game.id}
                  onClick={() => handleOpenGame(game)}
                  className="dialog-list-item w-full text-left group cursor-pointer"
                  style={{ pointerEvents: "auto" }}
                >
                  <div className="font-semibold text-white group-hover:text-blue-300">
                    {game.name}
                  </div>
                  <div className="text-xs text-zinc-400">
                    {formatDate(game.timestamp)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-4">
          <button
            onClick={onClose}
            className="command-button flex-1"
          >
            Close
          </button>
        </div>
      </div>

      {missingVideoGame && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60]">
          <div
            ref={missingVideoRef}
            onKeyDown={(event) => event.stopPropagation()}
            style={missingVideoDrag.style}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="missing-video-title"
            aria-describedby="missing-video-desc"
            className="draggable-dialog dialog-warning w-[440px]"
          >
            <h3 id="missing-video-title" className="dialog-drag-header text-lg font-bold text-white mb-2"
              {...missingVideoDrag.pointerHandlers} data-dragging={missingVideoDrag.dragging} tabIndex={0}
              onKeyDown={missingVideoDrag.onKeyDown}
              title="Drag to move; focus the header and use arrow keys to move 10px, Shift + arrows for 1px">
              Video not found
            </h3>
            <div id="missing-video-desc" className="text-sm text-zinc-300 space-y-2">
              <p>
                The video for <span className="font-semibold text-white">{missingVideoGame.name}</span> was
                moved, renamed or deleted. Locate it to open the game.
              </p>
              {missingVideoGame.video_path && (
                <p className="text-xs text-zinc-400 break-all">
                  Last known location: {missingVideoGame.video_path}
                </p>
              )}
            </div>
            <div className="flex gap-3 pt-5">
              <button
                onClick={handleCancelLocate}
                className="command-button flex-1"
              >
                Cancel
              </button>
              <button
                onClick={handleLocateVideo}
                autoFocus
                className="command-button command-primary flex-1 font-medium"
              >
                Locate video...
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OpenGameDialog;
