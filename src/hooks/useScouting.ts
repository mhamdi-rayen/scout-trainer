import { useScoutingStore } from "../stores/scoutingStore";
import { useGameStore } from "../stores/gameStore";
import { invoke } from "@tauri-apps/api/core";
import { Rally, RallyDisplayData } from "../types/rally";
import { ScoutEvent, Side } from "../types/lineup";
import { formatTime, ralliesToLines } from "../utils/rallies";
import { buildEvent, computeTimeline, eventsToLines, stateAtTime } from "../utils/lineup";

export const useScouting = () => {
  const {
    currentCode,
    rallyStartTimestamp,
    leftScore,
    rightScore,
    currentSet,
    setCurrentCode,
    setRallyStartTimestamp,
    setScores,
    resetForNewRally,
    addRally,
  } = useScoutingStore();

  const { currentGame } = useGameStore();

  const onFirstCharacter = (currentVideoTime: number) => {
    if (rallyStartTimestamp === null) {
      setRallyStartTimestamp(currentVideoTime);
    }
  };

  const saveRally = async (endTime: number, point: "left" | "right") => {
    if (!currentGame || !currentCode || rallyStartTimestamp === null) {
      return { success: false, error: "Missing rally data" };
    }

    const newLeftScore = point === "left" ? leftScore + 1 : leftScore;
    const newRightScore = point === "right" ? rightScore + 1 : rightScore;

    const rally: Rally = {
      type: "rally",
      id: Date.now(),
      start: rallyStartTimestamp,
      end: endTime,
      code: currentCode,
      point,
      leftScore: newLeftScore,
      rightScore: newRightScore,
      set: currentSet,
    };

    try {
      await invoke("append_rally", {
        gamePath: currentGame.path,
        rally,
      });

      setScores(newLeftScore, newRightScore);
      addRally({
        id: rally.id,
        rally_number: 0, // Will be calculated in display
        start: formatTime(rallyStartTimestamp),
        end: formatTime(endTime),
        start_sec: rallyStartTimestamp,
        end_sec: endTime,
        code: currentCode,
        point,
        left_score: newLeftScore,
        right_score: newRightScore,
        set: currentSet,
        set_end: false,
      });

      resetForNewRally();
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  };

  const persistAll = async (rallies: RallyDisplayData[], events: ScoutEvent[]) => {
    if (!currentGame) return { success: false, error: "No game loaded" };
    try {
      await invoke("write_codes_file", {
        gamePath: currentGame.path,
        lines: [...ralliesToLines(rallies), ...eventsToLines(events)],
      });
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  };

  const persistRallies = (updated: RallyDisplayData[]) =>
    persistAll(updated, useScoutingStore.getState().events);

  // Lineup, serve and sub codes are saved as events instead of rallies
  const saveEvent = async (time: number, pressedSide: Side) => {
    const store = useScoutingStore.getState();
    if (!currentGame || !store.currentCode) return { success: false, error: "Missing code" };

    const others = store.events.filter((e) => e.id !== store.editingEventId);
    const current = stateAtTime(computeTimeline(store.rallies, others), time);
    const result = buildEvent(store.currentCode, pressedSide, time, Date.now(), current);
    if (!result.ok) return { success: false, error: result.error };

    const events = [...others, result.value];
    const saved = await persistAll(store.rallies, events);
    if (!saved.success) return saved;

    store.setEvents(events);
    store.resetForNewRally();
    return { success: true };
  };

  const removeEvent = async (eventId: number) => {
    const store = useScoutingStore.getState();
    const events = store.events.filter((e) => e.id !== eventId);
    store.setEvents(events);
    return persistAll(store.rallies, events);
  };

  const toggleSetEnd = (rallyId: number) =>
    persistRallies(useScoutingStore.getState().toggleSetEnd(rallyId));

  const removeRally = (rallyId: number) =>
    persistRallies(useScoutingStore.getState().removeRally(rallyId));

  return {
    currentCode,
    rallyStartTimestamp,
    leftScore,
    rightScore,
    currentSet,
    setCurrentCode,
    onFirstCharacter,
    saveRally,
    saveEvent,
    removeEvent,
    toggleSetEnd,
    removeRally,
  };
};

