import { useEffect, useMemo, useRef, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";
import TopMenu from "./components/TopMenu/TopMenu";
import VideoPlayer, { PlayerHandle } from "./components/VideoPlayer/VideoPlayer";
import ScoutingPanel from "./components/ScoutingPanel/ScoutingPanel";
import CodesHistory from "./components/CodesHistory/CodesHistory";
import { useGameStore } from "./stores/gameStore";
import { useSettingsStore } from "./stores/settingsStore";
import { useViewStore } from "./stores/viewStore";
import { useScoutingStore } from "./stores/scoutingStore";
import LineupOverlay from "./components/LineupOverlay/LineupOverlay";
import LiveCameraPanel from "./components/LiveCamera/LiveCameraPanel";
import GameStatusChips from "./components/GameStatusChips/GameStatusChips";
import { computeTimeline, stateAtTime } from "./utils/lineup";
import { comboFromEvent } from "./utils/shortcut";
import HighlightsPage from "./components/Highlights/HighlightsPage";
import GameLibrary from "./components/GameLibrary/GameLibrary";
import ManagementPage from "./components/Management/ManagementPage";
import { useManagementStore } from "./stores/managementStore";
import "./App.css";

function App() {
  const currentGame = useGameStore((state) => state.currentGame);
  const loadSettings = useSettingsStore((state) => state.loadSettings);
  const loadGames = useGameStore((state) => state.loadGames);
  const loadManagement = useManagementStore((state) => state.load);
  const managementLoaded = useManagementStore((state) => state.loaded);
  const currentSeasonId = useManagementStore((state) => state.currentSeasonId);
  const previousSeasonId = useRef(currentSeasonId);
  const view = useViewStore((state) => state.view);
  const setView = useViewStore((state) => state.setView);
  const [currentVideoTime, setCurrentVideoTime] = useState(0);
  const [version, setVersion] = useState("");
  const videoRef = useRef<PlayerHandle>(null);

  const rallies = useScoutingStore((state) => state.rallies);
  const events = useScoutingStore((state) => state.events);
  const manual = currentGame?.scout_type === "Manual Scout" || currentGame?.scout_type === "Live Scout";
  // Manual games have no video: every new code goes right after the last one
  const manualPosition = useMemo(
    () => Math.max(0, ...rallies.map((r) => r.end_sec), ...events.map((e) => e.time)) + 1,
    [rallies, events]
  );
  const scoutTime = manual ? manualPosition : currentVideoTime;
  const toggleLineup = useViewStore((state) => state.toggleLineup);
  const lineupToggleKey = useSettingsStore((state) => state.keyboardConfig.lineupToggleKey);
  const lineupState = useMemo(
    () => stateAtTime(computeTimeline(rallies, events), manual ? manualPosition - 1 : currentVideoTime),
    [rallies, events, currentVideoTime, manual, manualPosition]
  );

  useEffect(() => {
    if (!lineupToggleKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (useViewStore.getState().view !== "scouting" || document.querySelector("dialog[open]")) return;
      if (comboFromEvent(e) !== lineupToggleKey) return;
      e.preventDefault();
      toggleLineup();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lineupToggleKey, toggleLineup]);

  useEffect(() => {
    getVersion()
      .then((v) => {
        setVersion(v);
        return getCurrentWindow().setTitle(`Scout Trainer v${v}`);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    void loadManagement();
    loadSettings().catch(console.error);
  }, [loadSettings, loadManagement]);

  useEffect(() => {
    if (!managementLoaded) return;
    if (previousSeasonId.current !== currentSeasonId) {
      previousSeasonId.current = currentSeasonId;
      const store = useGameStore.getState();
      if (store.currentGame && store.currentGame.season_id !== currentSeasonId) {
        store.setCurrentGame(null);
        useScoutingStore.getState().reset();
        setView("games");
      }
    }
    void loadGames();
  }, [managementLoaded, currentSeasonId, loadGames, setView]);

  useEffect(() => {
    setCurrentVideoTime(0);
    videoRef.current?.seek(0);
  }, [currentGame]);

  useEffect(() => {
    if (view !== "scouting") videoRef.current?.pause();
  }, [view]);

  const handleSeekTo = (time: number) => {
    if (videoRef.current) {
      videoRef.current.seek(time);
      setCurrentVideoTime(time);
    }
  };

  return (
    <div className="h-screen w-screen bg-zinc-950 flex flex-col overflow-hidden">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <TopMenu />

      {(view === "games" || (view === "scouting" && !currentGame)) && <GameLibrary version={version} />}
      {(view === "seasons" || view === "teams") && <ManagementPage key={view} kind={view} />}
      {view === "highlights" && <HighlightsPage />}
      {currentGame && (
      <main id={view === "scouting" ? "main-content" : undefined} style={{ display: view === "scouting" ? "flex" : "none" }} className="flex-1 overflow-hidden min-h-0">
        {/* Left Column: Video + Scouting */}
        <div data-fullscreen-root className="flex-1 flex flex-col min-w-0 max-w-[80%] overflow-hidden bg-zinc-950 [&:fullscreen]:max-w-none">
          <div className="relative flex-1 min-h-0 overflow-hidden">
            <GameStatusChips game={currentGame} />
            {manual ? (
              currentGame?.scout_type === "Live Scout" ? (
                <LiveCameraPanel key={currentGame.id} gamePath={currentGame.path} videos={currentGame.videos} durations={currentGame.video_durations}><LineupOverlay state={lineupState} /></LiveCameraPanel>
              ) : (
                <div className="relative h-full bg-zinc-900 border-b border-zinc-700 p-3">
                  <div className="relative w-full h-full bg-black rounded flex items-center justify-center text-zinc-500 text-sm">
                    Manual Scout: no video. Codes are added in the order you type them.
                    <LineupOverlay state={lineupState} />
                  </div>
                </div>
              )
            ) : (
            <VideoPlayer
              videoPath={currentGame?.videoPath}
              videos={currentGame?.videos}
              durations={currentGame?.video_durations}
              onTimeUpdate={setCurrentVideoTime}
              overlay={<LineupOverlay state={lineupState} />}
              ref={videoRef}
            />
            )}
          </div>
          <ScoutingPanel key={currentGame.id} currentVideoTime={scoutTime} />
        </div>

        {/* Right Column: Codes History */}
        <div className="w-[20%] min-w-[300px] flex flex-col overflow-hidden">
          <CodesHistory
            onSeekTo={manual ? undefined : handleSeekTo}
            showTimes={!manual}
          />
        </div>
      </main>
      )}
    </div>
  );
}

export default App;
