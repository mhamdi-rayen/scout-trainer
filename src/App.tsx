import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";
import TopMenu from "./components/TopMenu/TopMenu";
import VideoPlayer from "./components/VideoPlayer/VideoPlayer";
import ScoutingPanel from "./components/ScoutingPanel/ScoutingPanel";
import CodesHistory from "./components/CodesHistory/CodesHistory";
import { useGameStore } from "./stores/gameStore";
import { useSettingsStore } from "./stores/settingsStore";
import { useViewStore } from "./stores/viewStore";
import HighlightsStudio from "./components/Highlights/HighlightsStudio";
import logo from "./assets/logo.png";
import "./App.css";

function App() {
  const currentGame = useGameStore((state) => state.currentGame);
  const loadSettings = useSettingsStore((state) => state.loadSettings);
  const view = useViewStore((state) => state.view);
  const setView = useViewStore((state) => state.setView);
  const [currentVideoTime, setCurrentVideoTime] = useState(0);
  const [version, setVersion] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    getVersion()
      .then((v) => {
        setVersion(v);
        return getCurrentWindow().setTitle(`Scout Trainer v${v}`);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    // Initialize games directory and load settings
    invoke("ensure_games_dir").catch(console.error);
    loadSettings().catch(console.error);
  }, [loadSettings]);

  // Creating or opening a game always brings the user back to scouting
  useEffect(() => {
    if (currentGame) setView("scouting");
  }, [currentGame, setView]);

  const handleSeekTo = (time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      setCurrentVideoTime(time);
    }
  };

  return (
    <div className="h-screen w-screen bg-zinc-950 flex flex-col overflow-hidden">
      <TopMenu />

      {view === "highlights" ? (
        <HighlightsStudio onBack={() => setView("scouting")} />
      ) : !currentGame ? (
        <div className="flex-1 flex items-center justify-center gap-8 select-none">
          <img src={logo} alt="Scout Trainer" className="w-48 h-48 object-contain shrink-0" draggable={false} />
          <div className="flex flex-col gap-2">
            <h1 className="text-5xl font-bold text-zinc-100 tracking-tight">
              Scout Trainer
              {version && <span className="ml-3 text-2xl font-medium text-zinc-400">v{version}</span>}
            </h1>
            <p className="text-base text-zinc-400">
              Created with <span className="text-red-500">♥</span> by Rayen Mhamdi
            </p>
          </div>
        </div>
      ) : (
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Left Column: Video + Scouting */}
        <div data-fullscreen-root className="flex-1 flex flex-col min-w-0 max-w-[80%] overflow-hidden bg-zinc-950 [&:fullscreen]:max-w-none">
          <div className="flex-1 min-h-0 overflow-hidden">
            <VideoPlayer
              videoPath={currentGame?.videoPath}
              onTimeUpdate={setCurrentVideoTime}
              ref={videoRef}
            />
          </div>
          <ScoutingPanel currentVideoTime={currentVideoTime} />
        </div>

        {/* Right Column: Codes History */}
        <div className="w-[20%] min-w-[300px] flex flex-col overflow-hidden">
          <CodesHistory
            onSeekTo={handleSeekTo}
          />
        </div>
      </div>
      )}
    </div>
  );
}

export default App;
