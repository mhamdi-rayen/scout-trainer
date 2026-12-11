import { invoke } from "@tauri-apps/api/core";
import { Game } from "../types/game";
import { useGameStore } from "../stores/gameStore";
import { useScoutingStore } from "../stores/scoutingStore";
import { useViewStore } from "../stores/viewStore";
import { parseCodesLines } from "./rallies";
import { parseEventLines } from "./lineup";

export async function restoreGame(game: Game): Promise<void> {
  const codes = await invoke<string[]>("read_codes_file", { gamePath: game.path });
  const restored = parseCodesLines(codes);
  const events = parseEventLines(codes);
  const scouting = useScoutingStore.getState();
  scouting.reset();
  scouting.setRallies(restored.rallies);
  scouting.setEvents(events);
  scouting.setScores(restored.leftScore, restored.rightScore);
  scouting.setCurrentSet(restored.currentSet);
  useGameStore.getState().setCurrentGame({ ...game, videoPath: game.video_path ?? game.videoPath });
  useViewStore.getState().setView("scouting");
}
