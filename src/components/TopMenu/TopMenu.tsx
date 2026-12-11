import React, { useEffect, useMemo, useRef, useState } from "react";
import { useGameStore } from "../../stores/gameStore";
import { useScoutingStore } from "../../stores/scoutingStore";
import { useViewStore } from "../../stores/viewStore";
import { useManagementStore } from "../../stores/managementStore";
import { Settings, HelpCircle, Clapperboard, Check, ChevronDown, Gamepad2, X, BarChart3, Users, CalendarDays, Minus, Square, Copy } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import appIcon from "../../../src-tauri/icons/32x32.png";
import KeyboardMappingDialog from "../KeyboardMappingDialog/KeyboardMappingDialog";

const itemClass = "w-full flex items-center gap-3 px-3 py-2 text-sm text-left text-zinc-100 hover:bg-zinc-700 focus:bg-zinc-700";
const navClass = "text-sm font-medium px-3 py-1 rounded flex items-center gap-2 whitespace-nowrap hover:bg-zinc-800";

export default function TopMenu() {
  const [maximized, setMaximized] = useState(false);
  useEffect(() => {
    const appWindow = getCurrentWindow();
    const sync = () => void appWindow.isMaximized().then(setMaximized).catch(() => undefined);
    sync();
    const unlisten = appWindow.onResized(sync);
    return () => void unlisten.then((stop) => stop());
  }, []);
  const [showSettings, setShowSettings] = useState(false);
  const [managementOpen, setManagementOpen] = useState(false);
  const currentGame = useGameStore((state) => state.currentGame);
  const currentSeason = useManagementStore((state) =>
    state.seasons.find((season) => season.id === state.currentSeasonId)?.name
      ?? (state.error ? "Unavailable" : state.loaded ? "Not selected" : "Loading..."));
  const seasons = useManagementStore((state) => state.seasons);
  const currentSeasonId = useManagementStore((state) => state.currentSeasonId);
  const saving = useManagementStore((state) => state.saving);
  const [seasonOpen, setSeasonOpen] = useState(false);
  const [seasonError, setSeasonError] = useState("");
  const seasonRef = useRef<HTMLDivElement>(null);
  const seasonButtonRef = useRef<HTMLButtonElement>(null);
  // Newest start date first; seasons without a date fall back to most recently created.
  const recentSeasons = useMemo(() => seasons.map((season, index) => ({ season, index }))
    .sort((a, b) => (b.season.startDate || "").localeCompare(a.season.startDate || "") || b.index - a.index)
    .slice(0, 5).map(({ season }) => season), [seasons]);
  useEffect(() => {
    if (!seasonOpen) return;
    seasonRef.current?.querySelector<HTMLElement>('[role="menuitemradio"]')?.focus();
    const outside = (event: MouseEvent) => {
      if (!seasonRef.current?.contains(event.target as Node)) setSeasonOpen(false);
    };
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, [seasonOpen]);
  const seasonKey = (event: React.KeyboardEvent) => {
    if (!seasonOpen) return;
    event.stopPropagation();
    if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") { event.preventDefault(); seasonButtonRef.current?.focus(); }
      setSeasonOpen(false);
    } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const items = Array.from(seasonRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }
  };
  const selectSeason = async (id: string) => {
    if (id === currentSeasonId) { setSeasonOpen(false); seasonButtonRef.current?.focus(); return; }
    try {
      await useManagementStore.getState().saveSeasons(seasons, id);
      setSeasonOpen(false);
      seasonButtonRef.current?.focus();
    } catch (failure) { setSeasonError(`Failed to change season: ${String(failure)}`); }
  };
  const { view, setView } = useViewStore();
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!managementOpen) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const outside = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setManagementOpen(false);
    };
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, [managementOpen]);
  const menuKey = (event: React.KeyboardEvent) => {
    if (!managementOpen) return;
    event.stopPropagation();
    if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") { event.preventDefault(); buttonRef.current?.focus(); }
      setManagementOpen(false);
    } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }
  };
  return <>
    <nav aria-label="Main navigation" data-tauri-drag-region className="app-navigation bg-zinc-900 border-b border-zinc-700 flex items-center px-3 gap-1 text-zinc-100 shrink-0">
      <img src={appIcon} alt="" aria-hidden="true" draggable={false} className="w-5 h-5 shrink-0 pointer-events-none" />
      <span className="font-bold text-sm mr-5 whitespace-nowrap pointer-events-none">Scout Trainer</span>
      <button className={`${navClass} ${view === "games" ? "bg-zinc-800 text-white" : ""}`} aria-current={view === "games" ? "page" : undefined} onClick={() => setView("games")}><Gamepad2 size={16} />Games</button>
      <button className={`${navClass} ${view === "highlights" ? "bg-zinc-800 text-white" : ""}`} aria-current={view === "highlights" ? "page" : undefined} onClick={() => { setView("highlights"); useViewStore.getState().resetHighlights(); }}><Clapperboard size={16} />Highlights</button>
      <button className={`${navClass} opacity-50 cursor-not-allowed`} disabled title="Reports are not available yet"><BarChart3 size={16} />Report</button>
      <div data-tauri-drag-region className="flex-1 min-w-0 flex items-center justify-center gap-2 px-2">
        <div ref={seasonRef} className={`relative min-w-0 shrink-0 ${currentGame ? "max-w-[50%]" : "max-w-full"}`} onKeyDown={seasonKey}>
          <button ref={seasonButtonRef} type="button" aria-haspopup="menu" aria-expanded={seasonOpen}
            aria-label={`Current season: ${currentSeason}. Change season`} title={`Current season: ${currentSeason}`}
            onClick={() => { setSeasonError(""); setSeasonOpen((open) => !open); }}
            className="flex items-center gap-1 max-w-full px-2 py-1 rounded text-xs text-blue-200 hover:bg-zinc-800">
            <span className="shrink-0 text-zinc-400">Season:</span>
            <span className="truncate font-medium">{currentSeason}</span>
            <ChevronDown size={12} className="shrink-0" aria-hidden="true" />
          </button>
          {seasonOpen && <div role="menu" aria-label="Select current season" className="absolute left-1/2 -translate-x-1/2 top-full mt-1 w-56 py-1 bg-zinc-800 border border-zinc-700 rounded shadow-xl z-50">
            {recentSeasons.length === 0 && <p className="px-3 py-2 text-xs text-zinc-400">No seasons yet. Create one in Management &gt; Seasons.</p>}
            {recentSeasons.map((season) => <button key={season.id} role="menuitemradio" aria-checked={season.id === currentSeasonId}
              disabled={saving} className={`${itemClass} disabled:opacity-50`} onClick={() => void selectSeason(season.id)}>
              <Check size={14} aria-hidden="true" className={season.id === currentSeasonId ? "" : "invisible"} /><span className="truncate">{season.name}</span>
            </button>)}
            {seasonError && <p role="alert" className="px-3 py-2 text-xs text-red-300">{seasonError}</p>}
          </div>}
        </div>
        {currentGame && <>
          <span aria-hidden="true" className="shrink-0 text-zinc-600">/</span>
          <div className="flex items-center min-w-0">
          <button className="text-xs text-zinc-300 truncate px-2 hover:text-white" title={`Return to ${currentGame.name}`} onClick={() => setView("scouting")}>{currentGame.name}</button>
          <button className="shrink-0 p-1 text-zinc-400 hover:text-white" aria-label="Close game" title="Close game" onClick={() => {
            useGameStore.getState().setCurrentGame(null);
            useScoutingStore.getState().reset();
            setView("games");
          }}><X size={14} /></button>
          </div>
        </>}
      </div>
      <div className="app-navigation-meta flex items-center shrink-0 ml-auto">
      <div ref={menuRef} className="relative shrink-0" onKeyDown={menuKey}>
        <button ref={buttonRef} className={`${navClass} ${view === "seasons" || view === "teams" ? "bg-zinc-800" : ""}`} aria-haspopup="menu" aria-expanded={managementOpen}
          aria-current={view === "seasons" || view === "teams" ? "page" : undefined} onClick={() => setManagementOpen((open) => !open)}>
          <Users size={16} />Management<ChevronDown size={14} />
        </button>
        {managementOpen && <div role="menu" aria-label="Management" className="absolute right-0 top-full mt-1 w-44 py-1 bg-zinc-800 border border-zinc-700 rounded shadow-xl z-50">
          <button role="menuitem" className={itemClass} onClick={() => { setManagementOpen(false); setView("seasons"); buttonRef.current?.focus(); }}><CalendarDays size={16} />Seasons</button>
          <button role="menuitem" className={itemClass} onClick={() => { setManagementOpen(false); setView("teams"); buttonRef.current?.focus(); }}><Users size={16} />Teams</button>
        </div>}
      </div>
      <button className={navClass} onClick={() => setShowSettings(true)} title="Application settings"><Settings size={16} />Settings</button>
      <button className="p-2 rounded hover:bg-zinc-800 shrink-0" aria-label="Help" title="Open the help guide (PDF)" onClick={() => invoke("open_helper").catch((error) => alert(String(error)))}><HelpCircle size={18} /></button>
      <span aria-hidden="true" className="w-px h-5 bg-zinc-700 mx-1" />
      <button className="p-2 rounded hover:bg-zinc-800 shrink-0" aria-label="Minimize window" title="Minimize" onClick={() => void getCurrentWindow().minimize()}><Minus size={16} /></button>
      <button className="p-2 rounded hover:bg-zinc-800 shrink-0" aria-label={maximized ? "Restore window" : "Maximize window"} title={maximized ? "Restore" : "Maximize"} onClick={() => void getCurrentWindow().toggleMaximize()}>
        {maximized ? <Copy size={14} /> : <Square size={14} />}
      </button>
      <button className="p-2 rounded hover:bg-red-700 shrink-0" aria-label="Close application" title="Close" onClick={() => void getCurrentWindow().close()}><X size={16} /></button>
      </div>
    </nav>
    <KeyboardMappingDialog isOpen={showSettings} onClose={() => setShowSettings(false)} />
  </>;
}
