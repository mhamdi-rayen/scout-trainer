import { create } from "zustand";
import { GameCommandDraft, TeamDraft } from "../types/commands";
import { useManagementStore } from "./managementStore";

interface CommandDraftStore {
  games: Record<string, GameCommandDraft>;
  saveDraft: (gameId: string, draft: GameCommandDraft, libraryTeams: TeamDraft[]) => Promise<void>;
  removeDraft: (gameId: string) => void;
}

export const useCommandDraftStore = create<CommandDraftStore>((set) => ({
  games: {},
  removeDraft: (gameId) => set((state) => {
    const games = { ...state.games };
    delete games[gameId];
    return { games };
  }),
  saveDraft: async (gameId, draft, libraryTeams) => {
    if (libraryTeams.length) await useManagementStore.getState().upsertTeams(libraryTeams);
    set((state) => ({ games: { ...state.games, [gameId]: structuredClone(draft) } }));
  },
}));
