import { Side } from "./lineup";

export const PLAYER_ROLES = ["Setter", "Opposite", "Outside hitter", "Middle blocker", "Libero", "Other"] as const;
export const STAFF_ROLES = ["Head coach", "Assistant coach", "Doctor", "Physiotherapist", "Other"] as const;

export interface RosterPerson {
  id: string;
  name: string;
  number: string;
  role: string;
  captain: boolean;
}

export interface TeamDraft {
  id: string;
  name: string;
  code: string;
  color: string;
  seasonId?: string;
  players: RosterPerson[];
  staff: RosterPerson[];
}

// Drops the empty spare rows used for fast typing before a team is stored.
export const pruneTeam = (team: TeamDraft): TeamDraft => {
  const filled = (person: RosterPerson) => person.name.trim() || person.number.trim() || person.role;
  return { ...team, name: team.name.trim(), code: team.code.trim(), players: team.players.filter(filled), staff: team.staff.filter(filled) };
};

export const GAME_FIELDS = [
  ["name", "Game name", "text"],
  ["competition", "Competition", "text"],
  ["season", "Season", "text"],
  ["stage", "Stage", "text"],
  ["matchNumber", "Match number", "text"],
  ["dateTime", "Date and time", "datetime-local"],
  ["venue", "Venue", "text"],
  ["city", "City", "text"],
  ["firstReferee", "First referee", "text"],
  ["secondReferee", "Second referee", "text"],
  ["scorer", "Scorer", "text"],
  ["otherOfficials", "Other officials", "text"],
] as const;

export type GameDetails = Record<(typeof GAME_FIELDS)[number][0], string> & {
  tossWinner: string;
  tossChoice: string;
  initialLeft: string;
  notes: string;
};

export interface LineupDraft {
  positions: string[];
  system: string;
  libero1: string;
  libero2: string;
}

export type BothLineups = Record<Side, LineupDraft>;

export interface CommandFormDraft {
  team: string;
  person: string;
  kind: string;
  comment: string;
  substitutions: Record<Side, { out: string; in: string }[]>;
}

export interface GameCommandDraft {
  details: GameDetails;
  teams: Record<Side, TeamDraft>;
  startingLineups: Record<number, BothLineups>;
  currentLineups: Record<string, BothLineups>;
  forms: Record<string, CommandFormDraft>;
}

export const createLineup = (): LineupDraft => ({
  positions: ["", "", "", "", "", ""], system: "5-1", libero1: "", libero2: "",
});

export const createFormDraft = (): CommandFormDraft => ({
  team: "", person: "", kind: "", comment: "",
  substitutions: { left: [{ out: "", in: "" }], right: [{ out: "", in: "" }] },
});

export const createGameDraft = (name: string): GameCommandDraft => ({
  details: {
    name, competition: "", season: "", stage: "", matchNumber: "", dateTime: "",
    venue: "", city: "", firstReferee: "", secondReferee: "", scorer: "",
    otherOfficials: "", tossWinner: "", tossChoice: "", initialLeft: "", notes: "",
  },
  teams: {
    left: { id: crypto.randomUUID(), name: "", code: "", color: "#2563eb", players: [], staff: [] },
    right: { id: crypto.randomUUID(), name: "", code: "", color: "#dc2626", players: [], staff: [] },
  },
  startingLineups: {}, currentLineups: {}, forms: {},
});
