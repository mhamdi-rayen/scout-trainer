import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useGameStore } from "../../stores/gameStore";
import { useScoutingStore } from "../../stores/scoutingStore";
import { Game } from "../../types/game";
import { X } from "lucide-react";
import { formatTime, recomputeRallies } from "../../utils/rallies";

interface OpenGameDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

const OpenGameDialog: React.FC<OpenGameDialogProps> = ({ isOpen, onClose }) => {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  
  const setCurrentGame = useGameStore((state) => state.setCurrentGame);
  const { setRallies, setScores, setCurrentSet, reset: resetScouting } = useScoutingStore();

  useEffect(() => {
    if (isOpen) {
      setSearch("");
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
    try {
      // Find the actual video file in the game folder
      const files = await invoke<string[]>("list_game_files", {
        gamePath: game.path,
      });
      
      const videoFile = files.find((f) =>
        /\.(mp4|mkv|avi|mov|flv|wmv)$/i.test(f)
      );

      // Set as current game using the video_path from GameInfo
      const updatedGame: Game = {
        ...game,
        videoPath: game.video_path || (videoFile ? `${game.path}\\${videoFile}` : undefined),
      };
      setCurrentGame(updatedGame);

      // Load codes history
      const codesLines = await invoke<string[]>("read_codes_file", {
        gamePath: game.path,
      });

      // Parse codes and restore state
      const rallies: any[] = [];

      for (const line of codesLines) {
        if (!line.trim()) continue;
        const record = JSON.parse(line);
        if (record.type === "rally") {
          rallies.push({
            id: record.id,
            rally_number: record.id,
            start: formatTime(record.start),
            end: formatTime(record.end),
            start_sec: record.start,
            end_sec: record.end,
            code: record.code,
            point: record.point,
            left_score: record.leftScore,
            right_score: record.rightScore,
            set: record.set,
            set_end: false,
          });
        } else if (record.type === "set_end" && rallies.length > 0) {
          rallies[rallies.length - 1].set_end = true;
        }
      }

      const restored = recomputeRallies(rallies);
      resetScouting();
      setRallies(restored.rallies);
      setScores(restored.leftScore, restored.rightScore);
      setCurrentSet(restored.currentSet);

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
      <div className="bg-zinc-800 rounded-lg shadow-xl w-[500px] max-h-[600px] p-6 border border-zinc-700 flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-white">Open Game</h2>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-900/50 border border-red-700 rounded text-red-200 text-sm">
            {error}
          </div>
        )}

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by game title..."
          autoFocus
          className="mb-3 w-full px-3 py-2 bg-zinc-900 border border-zinc-600 rounded text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500"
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
                  className="w-full text-left p-3 bg-zinc-700 hover:bg-zinc-600 rounded border border-zinc-600 transition-colors group cursor-pointer"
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

        <div className="flex gap-3 pt-4 border-t border-zinc-700">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-white rounded transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default OpenGameDialog;
