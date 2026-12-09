import React, { useEffect, useRef, useState } from "react";
import { useGameStore } from "../../stores/gameStore";
import { useScoutingStore } from "../../stores/scoutingStore";
import { useViewStore } from "../../stores/viewStore";
import {
  Settings,
  HelpCircle,
  Clapperboard,
  ChevronDown,
  FilePlus,
  FolderOpen,
  Gamepad2,
  XCircle,
} from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import NewGameDialog from "../NewGameDialog/NewGameDialog";
import OpenGameDialog from "../OpenGameDialog/OpenGameDialog";
import KeyboardMappingDialog from "../KeyboardMappingDialog/KeyboardMappingDialog";

const menuItemClass =
  "w-full flex items-center gap-3 px-3 py-2 text-sm text-left text-zinc-100 hover:bg-zinc-700 focus:bg-zinc-700 focus:outline-none";

const TopMenu: React.FC = () => {
  const [showNewGame, setShowNewGame] = useState(false);
  const [showOpenGame, setShowOpenGame] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const currentGame = useGameStore((state) => state.currentGame);
  const setCurrentGame = useGameStore((state) => state.setCurrentGame);
  const resetScouting = useScoutingStore((state) => state.reset);
  const view = useViewStore((state) => state.view);
  const setView = useViewStore((state) => state.setView);

  const [gamesMenuOpen, setGamesMenuOpen] = useState(false);
  const gamesMenuRef = useRef<HTMLDivElement>(null);
  const gamesButtonRef = useRef<HTMLButtonElement>(null);

  const handleCloseGame = () => {
    setCurrentGame(null);
    resetScouting();
    setView("scouting");
  };

  useEffect(() => {
    if (!gamesMenuOpen) return;
    gamesMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const closeOnOutsideClick = (e: MouseEvent) => {
      if (!gamesMenuRef.current?.contains(e.target as Node)) setGamesMenuOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [gamesMenuOpen]);

  const runMenuAction = (action: () => void) => {
    setGamesMenuOpen(false);
    action();
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent) => {
    if (!gamesMenuOpen) return;
    // Keep menu keys away from the global scouting shortcuts
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      setGamesMenuOpen(false);
      gamesButtonRef.current?.focus();
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = Array.from(gamesMenuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const index = items.indexOf(document.activeElement as HTMLElement);
    const step = e.key === "ArrowDown" ? 1 : -1;
    items[(index + step + items.length) % items.length]?.focus();
  };

  return (
    <>
      <div className="h-[35px] bg-zinc-900 border-b border-zinc-700 flex items-center px-4 gap-6">
        <div ref={gamesMenuRef} className="relative" onKeyDown={handleMenuKeyDown}>
          <button
            ref={gamesButtonRef}
            onClick={() => setGamesMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={gamesMenuOpen}
            className={`text-sm font-medium transition-colors px-3 py-1 rounded flex items-center gap-2 ${
              gamesMenuOpen ? "bg-zinc-800 text-white" : "text-zinc-100 hover:text-white hover:bg-zinc-800"
            }`}
          >
            <Gamepad2 size={16} />
            Games
            <ChevronDown size={14} className={`transition-transform ${gamesMenuOpen ? "rotate-180" : ""}`} />
          </button>
          {gamesMenuOpen && (
            <div
              role="menu"
              aria-label="Games"
              className="absolute left-0 top-full mt-1 w-48 py-1 bg-zinc-800 border border-zinc-700 rounded shadow-xl z-50"
            >
              <button role="menuitem" onClick={() => runMenuAction(() => setShowNewGame(true))} className={menuItemClass}>
                <FilePlus size={16} /> New Game
              </button>
              <button role="menuitem" onClick={() => runMenuAction(() => setShowOpenGame(true))} className={menuItemClass}>
                <FolderOpen size={16} /> Open Game
              </button>
              {currentGame && (
                <>
                  <div role="separator" className="my-1 border-t border-zinc-700" />
                  <button role="menuitem" onClick={() => runMenuAction(handleCloseGame)} className={menuItemClass}>
                    <XCircle size={16} /> Close Game
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        <button
          onClick={() => setView(view === "highlights" ? "scouting" : "highlights")}
          aria-pressed={view === "highlights"}
          title="Build a highlight video from rallies of any game"
          className={`text-sm font-medium transition-colors px-3 py-1 rounded flex items-center gap-2 ${
            view === "highlights" ? "bg-blue-600 text-white hover:bg-blue-700" : "text-zinc-100 hover:text-white hover:bg-zinc-800"
          }`}
        >
          <Clapperboard size={16} />
          Highlights
        </button>

        <div className="flex-1 text-center">
          <span className="text-sm font-semibold text-zinc-300">
            {view === "highlights" ? "Highlights studio" : currentGame ? currentGame.name : "No Game Loaded"}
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
