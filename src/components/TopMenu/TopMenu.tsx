import React, { useState } from "react";
import { useGameStore } from "../../stores/gameStore";
import { useScoutingStore } from "../../stores/scoutingStore";
import { Settings, HelpCircle } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import NewGameDialog from "../NewGameDialog/NewGameDialog";
import OpenGameDialog from "../OpenGameDialog/OpenGameDialog";
import KeyboardMappingDialog from "../KeyboardMappingDialog/KeyboardMappingDialog";

const TopMenu: React.FC = () => {
  const [showNewGame, setShowNewGame] = useState(false);
  const [showOpenGame, setShowOpenGame] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const currentGame = useGameStore((state) => state.currentGame);
  const setCurrentGame = useGameStore((state) => state.setCurrentGame);
  const resetScouting = useScoutingStore((state) => state.reset);

  const handleCloseGame = () => {
    setCurrentGame(null);
    resetScouting();
  };

  return (
    <>
      <div className="h-[35px] bg-zinc-900 border-b border-zinc-700 flex items-center px-4 gap-6">
        <button
          onClick={() => setShowNewGame(true)}
          className="text-sm font-medium text-zinc-100 hover:text-white transition-colors px-3 py-1 rounded hover:bg-zinc-800"
        >
          New Game
        </button>
        <button
          onClick={() => setShowOpenGame(true)}
          className="text-sm font-medium text-zinc-100 hover:text-white transition-colors px-3 py-1 rounded hover:bg-zinc-800"
        >
          Open Game
        </button>
        {currentGame && (
          <button
            onClick={handleCloseGame}
            className="text-sm font-medium text-zinc-100 hover:text-white transition-colors px-3 py-1 rounded hover:bg-zinc-800"
          >
            Close Game
          </button>
        )}
        
        <div className="flex-1 text-center">
          <span className="text-sm font-semibold text-zinc-300">
            {currentGame ? currentGame.name : "No Game Loaded"}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowSettings(true)}
            className="p-2 text-zinc-100 hover:text-white transition-colors px-3 py-1 rounded hover:bg-zinc-800 flex items-center gap-2"
            title="Application settings"
          >
            <Settings size={16} />
            <span className="text-sm font-medium">Settings</span>
          </button>
          <button
            onClick={() => invoke("open_helper").catch((e) => alert(String(e)))}
            className="text-zinc-100 hover:text-white transition-colors p-1.5 rounded hover:bg-zinc-800"
            title="Open the help guide (PDF)"
            aria-label="Help"
          >
            <HelpCircle size={18} />
          </button>
        </div>
      </div>

      <NewGameDialog isOpen={showNewGame} onClose={() => setShowNewGame(false)} />
      <OpenGameDialog isOpen={showOpenGame} onClose={() => setShowOpenGame(false)} />
      <KeyboardMappingDialog isOpen={showSettings} onClose={() => setShowSettings(false)} />
    </>
  );
};

export default TopMenu;
