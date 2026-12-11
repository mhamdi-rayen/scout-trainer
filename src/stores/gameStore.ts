import { create } from "zustand";
import { Game } from "../types/game";
import { invoke } from "@tauri-apps/api/core";

interface GameStore {
  currentGame: Game | null;
  games: Game[];
  setCurrentGame: (game: Game | null) => void;
  addGame: (game: Game) => void;
  removeGame: (gameId: string) => void;
  setGames: (games: Game[]) => void;
  loaded: boolean;
  loading: boolean;
  error: string;
  loadGames: () => Promise<void>;
}

export const useGameStore = create<GameStore>((set, get) => {
  let reloadRequested = false;
  return {
  currentGame: null,
  games: [],
  loaded: false, loading: false, error: "",
  loadGames: async () => {
    if (get().loading) {
      reloadRequested = true;
      return;
    }
    do {
      reloadRequested = false;
      set({ loading: true, error: "" });
      try {
        const gamesDir = await invoke<string>("ensure_games_dir");
        const games = await invoke<Game[]>("list_games", { gamesDir });
        set({ games, loaded: true });
      } catch (error) {
        set({ error: `Failed to load games: ${String(error)}` });
      } finally {
        if (!reloadRequested) set({ loading: false });
      }
    } while (reloadRequested);
  },
  setCurrentGame: (game) => set({ currentGame: game }),
  addGame: (game) => set((state) => ({ games: [game, ...state.games] })),
  removeGame: (gameId) =>
    set((state) => ({
      games: state.games.filter((g) => g.id !== gameId),
      currentGame: state.currentGame?.id === gameId ? null : state.currentGame,
    })),
  setGames: (games) => set({ games }),
  };
});
