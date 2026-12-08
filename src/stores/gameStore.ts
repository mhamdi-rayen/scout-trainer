import { create } from "zustand";
import { Game } from "../types/game";

interface GameStore {
  currentGame: Game | null;
  games: Game[];
  setCurrentGame: (game: Game | null) => void;
  addGame: (game: Game) => void;
  removeGame: (gameId: string) => void;
  setGames: (games: Game[]) => void;
}

export const useGameStore = create<GameStore>((set) => ({
  currentGame: null,
  games: [],
  setCurrentGame: (game) => set({ currentGame: game }),
  addGame: (game) => set((state) => ({ games: [game, ...state.games] })),
  removeGame: (gameId) =>
    set((state) => ({
      games: state.games.filter((g) => g.id !== gameId),
    })),
  setGames: (games) => set({ games }),
}));
