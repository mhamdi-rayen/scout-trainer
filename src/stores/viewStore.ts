import { create } from "zustand";

export type AppView = "games" | "scouting" | "highlights" | "seasons" | "teams";

interface ViewStore {
  view: AppView;
  setView: (view: AppView) => void;
  lineupVisible: boolean;
  toggleLineup: () => void;
  highlightsReset: number;
  resetHighlights: () => void;
  /** A command another component asks the scouting panel to open (optionally for a given set). */
  requestedCommand: { id: string; set?: number } | null;
  requestCommand: (id: string, set?: number) => void;
  clearRequestedCommand: () => void;
}

export const useViewStore = create<ViewStore>((set) => ({
  view: "games",
  setView: (view) => set({ view }),
  lineupVisible: true,
  toggleLineup: () => set((state) => ({ lineupVisible: !state.lineupVisible })),
  highlightsReset: 0,
  resetHighlights: () => set((state) => ({ highlightsReset: state.highlightsReset + 1 })),
  requestedCommand: null,
  requestCommand: (id, setNumber) => set({ requestedCommand: { id, set: setNumber } }),
  clearRequestedCommand: () => set({ requestedCommand: null }),
}));
