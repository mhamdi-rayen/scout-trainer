import React, { useState } from "react";
import { useGameStore } from "../../stores/gameStore";
import { Settings } from "lucide-react";
import NewGameDialog from "../NewGameDialog/NewGameDialog";
import OpenGameDialog from "../OpenGameDialog/OpenGameDialog";
import KeyboardMappingDialog from "../KeyboardMappingDialog/KeyboardMappingDialog";

const TopMenu: React.FC = () => {
  const [showNewGame, setShowNewGame] = useState(false);
  const [showOpenGame, setShowOpenGame] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const currentGame = useGameStore((state) => state.currentGame);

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
        
        <div className="flex-1 text-center">
          <span className="text-sm font-semibold text-zinc-300">
            {currentGame ? currentGame.name : "No Game Loaded"}
          </span>
        </div>

        <button
          onClick={() => setShowSettings(true)}
          className="p-2 text-zinc-100 hover:text-white transition-colors px-3 py-1 rounded hover:bg-zinc-800 flex items-center gap-2"
          title="Application settings"
        >
          <Settings size={16} />
          <span className="text-sm font-medium">Settings</span>
        </button>
      </div>

      <NewGameDialog isOpen={showNewGame} onClose={() => setShowNewGame(false)} />
      <OpenGameDialog isOpen={showOpenGame} onClose={() => setShowOpenGame(false)} />
      <KeyboardMappingDialog isOpen={showSettings} onClose={() => setShowSettings(false)} />
    </>
  );
};

export default TopMenu;
