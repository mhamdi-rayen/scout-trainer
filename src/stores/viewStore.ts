import { create } from "zustand";

export type AppView = "scouting" | "highlights";

interface ViewStore {
  view: AppView;
  setView: (view: AppView) => void;
}

export const useViewStore = create<ViewStore>((set) => ({
  view: "scouting",
  setView: (view) => set({ view }),
}));
