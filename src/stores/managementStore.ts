import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { ManagementData, Season } from "../types/management";
import { TeamDraft } from "../types/commands";

interface ManagementStore extends ManagementData {
  loaded: boolean;
  loading: boolean;
  saving: boolean;
  error: string;
  load: () => Promise<void>;
  saveTeams: (teams: TeamDraft[]) => Promise<void>;
  upsertTeams: (teams: TeamDraft[]) => Promise<void>;
  saveSeasons: (seasons: Season[], currentSeasonId: string | null) => Promise<void>;
}

export const useManagementStore = create<ManagementStore>((set, get) => ({
  teams: [], seasons: [], currentSeasonId: null,
  loaded: false, loading: false, saving: false, error: "",
  load: async () => {
    if (get().loading || get().loaded) return;
    set({ loading: true, error: "" });
    try {
      const data = await invoke<ManagementData>("read_management");
      set({ ...data, loaded: true });
    } catch (error) {
      set({ error: `Failed to load management data: ${String(error)}` });
    } finally {
      set({ loading: false });
    }
  },
  saveTeams: async (teams) => {
    if (!get().loaded) throw new Error("Management data has not loaded");
    if (get().saving) throw new Error("Another management change is still being saved");
    set({ saving: true });
    try {
      const { currentSeasonId } = get();
      const stamped = teams.map((team) => team.seasonId || !currentSeasonId ? team : { ...team, seasonId: currentSeasonId });
      await invoke("save_teams", { teams: stamped });
      set({ teams: structuredClone(stamped) });
    } finally {
      set({ saving: false });
    }
  },
  upsertTeams: async (teams) => {
    const merged = new Map(get().teams.map((team) => [team.id, team]));
    for (const team of teams) merged.set(team.id, team);
    await get().saveTeams([...merged.values()]);
  },
  saveSeasons: async (seasons, currentSeasonId) => {
    if (!get().loaded) throw new Error("Management data has not loaded");
    if (get().saving) throw new Error("Another management change is still being saved");
    set({ saving: true });
    try {
      await invoke("save_seasons", { seasons, currentSeasonId });
      set({ seasons: structuredClone(seasons), currentSeasonId });
    } finally {
      set({ saving: false });
    }
  },
}));
