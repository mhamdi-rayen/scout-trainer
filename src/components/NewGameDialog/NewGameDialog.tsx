import React, { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import { useGameStore } from "../../stores/gameStore";
import { useScoutingStore } from "../../stores/scoutingStore";
import { X } from "lucide-react";

interface NewGameDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

interface CopyProgress {
  copied: number;
  total: number;
}

const formatBytes = (bytes: number): string => {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

const NewGameDialog: React.FC<NewGameDialogProps> = ({ isOpen, onClose }) => {
  const [gameName, setGameName] = useState("");
  const [videoPath, setVideoPath] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<CopyProgress | null>(null);
  
  const setCurrentGame = useGameStore((state) => state.setCurrentGame);
  const addGame = useGameStore((state) => state.addGame);
  const resetScouting = useScoutingStore((state) => state.reset);

  const handleSelectVideo = async () => {
    try {
      setError("");
      const result = await open({
        multiple: false,
        filters: [
          {
            name: "Video Files",
            extensions: ["mp4", "mkv", "avi", "mov", "flv", "wmv"],
          },
          {
            name: "All Files",
            extensions: ["*"],
          },
        ],
      });
      
      if (result && typeof result === "string") {
        setVideoPath(result);
        setError("");
      } else if (result) {
        const path = Array.isArray(result) ? result[0] : result;
        if (path) {
          setVideoPath(path);
          setError("");
        }
      }
    } catch (err) {
      console.error("Dialog error:", err);
      setError(`Failed to select video file: ${String(err)}`);
    }
  };

  const handleStartScouting = async () => {
    setError("");
    
    if (!gameName.trim()) {
      setError("Game name is required");
      return;
    }

    if (!videoPath) {
      setError("Video file is required");
      return;
    }

    setLoading(true);
    setProgress(null);
    const unlisten = await listen<CopyProgress>("create-game-progress", (event) => {
      setProgress(event.payload);
    });

    try {
      const gamesDir = await invoke<string>("get_games_dir");
      const gameInfo = await invoke<any>("create_game", {
        gamesDir,
        gameName,
        videoSource: videoPath,
      });

      const videoFileName = videoPath.split(/[/\\]/).pop() || "video.mp4";
      const fullVideoPath = gameInfo.video_path || `${gameInfo.path}\\${videoFileName}`;

      // Clear the previous game's rallies, scores and pending code before loading the new one
      resetScouting();
      setCurrentGame({
        id: gameInfo.id,
        name: gameInfo.name,
        timestamp: gameInfo.timestamp,
        created_at: gameInfo.created_at,
        path: gameInfo.path,
        videoPath: fullVideoPath,
      });

      addGame(gameInfo);

      setGameName("");
      setVideoPath(null);
      onClose();
    } catch (err) {
      console.error("Scouting error:", err);
      setError(`Failed to create game: ${String(err)}`);
    } finally {
      unlisten();
      setLoading(false);
      setProgress(null);
    }
  };

  if (!isOpen) return null;

  const percent = progress
    ? progress.total > 0
      ? Math.floor((progress.copied / progress.total) * 100)
      : 100
    : 0;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-zinc-800 rounded-lg shadow-xl w-96 p-6 border border-zinc-700 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-white">New Game</h2>
          <button
            onClick={onClose}
            disabled={loading}
            className="text-zinc-400 hover:text-white disabled:opacity-50 disabled:hover:text-zinc-400 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-900/50 border border-red-700 rounded text-red-200 text-sm">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Game Name
            </label>
            <input
              type="text"
              value={gameName}
              onChange={(e) => setGameName(e.target.value)}
              placeholder="e.g., COKvsESK"
              className="w-full px-3 py-2 bg-zinc-700 border border-zinc-600 rounded text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-zinc-400 mt-1">
              Only alphanumeric characters allowed
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Video File
            </label>
            <button
              onClick={handleSelectVideo}
              disabled={loading}
              className="w-full px-3 py-2 bg-zinc-700 border border-zinc-600 rounded text-left text-white hover:bg-zinc-600 disabled:opacity-50 transition-colors"
            >
              {videoPath ? videoPath.split(/[/\\]/).pop() : "Select video file..."}
            </button>
          </div>

          {loading && (
            <div>
              <div className="flex justify-between text-xs text-zinc-300 mb-1">
                <span>Copying video...</span>
                <span>{percent}%</span>
              </div>
              <div
                className="w-full h-2 bg-zinc-700 rounded overflow-hidden"
                role="progressbar"
                aria-label="Copying video"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
              >
                <div
                  className="h-full bg-blue-500 transition-[width] duration-200"
                  style={{ width: `${percent}%` }}
                />
              </div>
              {progress && progress.total > 0 && (
                <p className="text-xs text-zinc-400 mt-1">
                  {formatBytes(progress.copied)} / {formatBytes(progress.total)}
                </p>
              )}
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              onClick={onClose}
              disabled={loading}
              className="flex-1 px-4 py-2 bg-zinc-700 hover:bg-zinc-600 disabled:opacity-50 text-white rounded transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleStartScouting}
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded transition-colors font-medium"
            >
              {loading ? "Creating..." : "Start Scouting"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NewGameDialog;
