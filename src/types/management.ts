import { TeamDraft } from "./commands";

export interface Season {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}

export interface ManagementData {
  teams: TeamDraft[];
  seasons: Season[];
  currentSeasonId: string | null;
}
