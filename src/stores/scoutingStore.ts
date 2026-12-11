import { create } from "zustand";
import { RallyDisplayData } from "../types/rally";
import { ScoutEvent } from "../types/lineup";
import { recomputeRallies } from "../utils/rallies";

interface ScoutingStore {
  currentCode: string;
  rallies: RallyDisplayData[];
  events: ScoutEvent[];
  editingEventId: number | null;
  leftScore: number;
  rightScore: number;
  currentSet: number;
  rallyStartTimestamp: number | null;
  
  setCurrentCode: (code: string) => void;
  setRallies: (rallies: RallyDisplayData[]) => void;
  setEvents: (events: ScoutEvent[]) => void;
  setEditingEventId: (id: number | null) => void;
  addRally: (rally: RallyDisplayData) => void;
  setScores: (left: number, right: number) => void;
  setCurrentSet: (set: number) => void;
  setRallyStartTimestamp: (timestamp: number | null) => void;
  resetForNewRally: () => void;
  resetForNewSet: () => void;
  toggleSetEnd: (id: number) => RallyDisplayData[];
  removeRally: (id: number) => RallyDisplayData[];
  reset: () => void;
}

export const useScoutingStore = create<ScoutingStore>((set, get) => ({
  currentCode: "",
  rallies: [],
  events: [],
  editingEventId: null,
  leftScore: 0,
  rightScore: 0,
  currentSet: 1,
  rallyStartTimestamp: null,
  
  setCurrentCode: (code) => set({ currentCode: code }),
  setRallies: (rallies) => set({ rallies }),
  setEvents: (events) => set({ events }),
  setEditingEventId: (id) => set({ editingEventId: id }),
  addRally: (rally) => set((state) => ({ rallies: [...state.rallies, rally] })),
  setScores: (left, right) => set({ leftScore: left, rightScore: right }),
  setCurrentSet: (set_num) => set({ currentSet: set_num }),
  setRallyStartTimestamp: (timestamp) => set({ rallyStartTimestamp: timestamp }),
  resetForNewRally: () => set({ currentCode: "", rallyStartTimestamp: null, editingEventId: null }),
  resetForNewSet: () => set({ leftScore: 0, rightScore: 0, currentCode: "", rallyStartTimestamp: null }),
  reset: () =>
    set({
      rallies: [],
      events: [],
      editingEventId: null,
      leftScore: 0,
      rightScore: 0,
      currentSet: 1,
      currentCode: "",
      rallyStartTimestamp: null,
    }),
  toggleSetEnd: (id) => {
    const toggled = get().rallies.map((r) => (r.id === id ? { ...r, set_end: !r.set_end } : r));
    const { rallies, leftScore, rightScore, currentSet } = recomputeRallies(toggled);
    set({ rallies, leftScore, rightScore, currentSet });
    return rallies;
  },
  removeRally: (id) => {
    const current = get().rallies;
    const index = current.findIndex((r) => r.id === id);
    if (index === -1) return current;

    const remaining = current.filter((r) => r.id !== id);
    // Keep the set boundary when the removed rally was the last of its set
    const prev = remaining[index - 1];
    if (current[index].set_end && prev && prev.set === current[index].set) {
      remaining[index - 1] = { ...prev, set_end: true };
    }

    const { rallies, leftScore, rightScore, currentSet } = recomputeRallies(remaining);
    set({ rallies, leftScore, rightScore, currentSet });
    return rallies;
  },
}));
