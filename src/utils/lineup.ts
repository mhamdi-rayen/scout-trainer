import { RallyDisplayData } from "../types/rally";
import {
  LineupEvent,
  LineupPlayer,
  LineupState,
  LineupSystem,
  ScoutEvent,
  Side,
  SubEvent,
  SubPair,
  TeamLineup,
} from "../types/lineup";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const fail = <T>(error: string): Result<T> => ({ ok: false, error });
const ok = <T>(value: T): Result<T> => ({ ok: true, value });

const EVENT_CODE = /^\s*\/\s*(lineup|serve|sub)\b\s*:?(.*)$/is;
const SYSTEMS: LineupSystem[] = ["5-1", "4-2", "6-2"];

export const EMPTY_LINEUP_STATE: LineupState = { left: null, right: null, serving: null };

export const isEventCode = (code: string): boolean => EVENT_CODE.test(code);

// Action codes start with "/": key mappings (e.g. l -> L) must not rewrite what follows
export const isEventTyping = (value: string): boolean => value.trimStart().startsWith("/");

const parseLineup = (body: string): Result<Pick<LineupEvent, "players" | "liberos" | "system">> => {
  const tokens = body.trim().split(/\s+/).filter(Boolean);
  let explicitSystem: string | null = null;

  const last = tokens[tokens.length - 1];
  if (last && /^\d-\d$/.test(last)) {
    explicitSystem = tokens.pop() as string;
    if (!SYSTEMS.includes(explicitSystem as LineupSystem)) {
      return fail(`Unknown system "${explicitSystem}" (use 5-1, 4-2 or 6-2)`);
    }
  }

  const players: LineupPlayer[] = [];
  const liberos: number[] = [];
  for (const token of tokens) {
    const match = token.match(/^(\d{1,3})([sl])?$/i);
    if (!match) return fail(`Unrecognized "${token}" in lineup`);
    const n = Number(match[1]);
    const letter = match[2]?.toLowerCase();
    if (letter === "l") liberos.push(n);
    else players.push({ n, s: letter === "s" });
  }

  if (players.length !== 6) return fail(`A lineup needs exactly 6 players (found ${players.length})`);
  if (liberos.length > 2) return fail("A lineup has 2 liberos at most");

  const all = [...players.map((p) => p.n), ...liberos];
  const duplicate = all.find((n, i) => all.indexOf(n) !== i);
  if (duplicate !== undefined) return fail(`Player ${duplicate} appears more than once`);

  const setters = players.filter((p) => p.s).length;
  if (setters === 0) return fail("Mark the setter with S (e.g. 15S)");
  if (setters > 2) return fail("A lineup has 2 setters at most");

  let system: LineupSystem;
  if (setters === 1) {
    if (explicitSystem && explicitSystem !== "5-1") return fail("One setter means a 5-1 system");
    system = "5-1";
  } else {
    if (!explicitSystem) return fail("Two setters: add the system at the end (4-2 or 6-2)");
    if (explicitSystem === "5-1") return fail("Two setters means a 4-2 or 6-2 system");
    system = explicitSystem as LineupSystem;
  }

  return ok({ players, liberos, system });
};

const parseSubs = (body: string): Result<SubPair[]> => {
  const pairs: SubPair[] = [];
  for (const part of body.split(",")) {
    const match = part.match(/^\s*(\d+)\s+(\d+)\s*(?:\(\s*(\d+)\s*s?\s*\))?\s*$/i);
    if (!match) return fail(`Unrecognized substitution "${part.trim()}" (use e.g. sub: 5 8)`);
    pairs.push({
      out: Number(match[1]),
      in: Number(match[2]),
      ...(match[3] ? { newSetter: Number(match[3]) } : {}),
    });
  }
  return ok(pairs);
};

export const applySubs = (team: TeamLineup, pairs: SubPair[]): Result<TeamLineup> => {
  const positions = team.positions.map((p) => ({ ...p }));

  for (const pair of pairs) {
    if (team.liberos.includes(pair.out) || team.liberos.includes(pair.in)) {
      return fail("Liberos can't be substituted");
    }
    const index = positions.findIndex((p) => p.n === pair.out);
    if (index === -1) return fail(`Player ${pair.out} is not on court`);
    if (positions.some((p) => p.n === pair.in)) return fail(`Player ${pair.in} is already on court`);

    const wasSetter = positions[index].s;
    if (pair.newSetter === undefined) {
      positions[index] = { n: pair.in, s: wasSetter };
      continue;
    }

    if (!wasSetter) return fail(`Player ${pair.out} is not the setter`);
    positions[index] = { n: pair.in, s: false };
    const setterIndex = positions.findIndex((p) => p.n === pair.newSetter);
    if (setterIndex === -1) return fail(`New setter ${pair.newSetter} is not on court`);
    if (positions[setterIndex].s) return fail(`Player ${pair.newSetter} is already a setter`);
    positions[setterIndex] = { ...positions[setterIndex], s: true };
  }

  return ok({ ...team, positions });
};

// Clockwise: the player in P2 moves to P1, P1 to P6, P6 to P5, P5 to P4, P4 to P3 and P3 to P2
const rotate = (team: TeamLineup): TeamLineup => ({
  ...team,
  positions: team.positions.map((_, i, all) => all[(i + 1) % 6]),
});

interface TimelineItem {
  time: number;
  order: number;
  index: number;
  rally?: RallyDisplayData;
  event?: ScoutEvent;
}

export interface LineupSnapshot {
  time: number;
  state: LineupState;
}

/** Replays rallies and events in video order, returning the lineups after each of them. */
export const computeTimeline = (rallies: RallyDisplayData[], events: ScoutEvent[]): LineupSnapshot[] => {
  const items: TimelineItem[] = [
    ...rallies.map((rally, i) => ({ time: rally.end_sec, order: 0, index: i, rally })),
    ...events.map((event, i) => ({ time: event.time, order: 1, index: i, event })),
  ].sort((a, b) => a.time - b.time || a.order - b.order || a.index - b.index);

  let state = EMPTY_LINEUP_STATE;
  let serving: Side | null = null;
  const snapshots: LineupSnapshot[] = [];

  for (const item of items) {
    if (item.rally) {
      const winner = item.rally.point;
      const team = state[winner];
      if (serving !== null && winner !== serving && team) {
        state = { ...state, [winner]: rotate(team) };
      }
      serving = item.rally.set_end ? null : winner;
    } else if (item.event) {
      const event = item.event;
      if (event.type === "lineup") {
        state = {
          ...state,
          [event.side]: { positions: event.players, liberos: event.liberos, system: event.system },
        };
      } else if (event.type === "serve") {
        serving = event.side;
      } else {
        const team = state[event.side];
        const result = team ? applySubs(team, event.pairs) : null;
        if (result?.ok) state = { ...state, [event.side]: result.value };
      }
    }
    snapshots.push({ time: item.time, state: { ...state, serving } });
  }

  return snapshots;
};

export const stateAtTime = (timeline: LineupSnapshot[], time: number): LineupState => {
  for (let i = timeline.length - 1; i >= 0; i--) {
    if (timeline[i].time <= time) return timeline[i].state;
  }
  return EMPTY_LINEUP_STATE;
};

/** Parses an event code typed in the scouting input. `current` is the lineup state at `time`. */
export const buildEvent = (
  code: string,
  pressedSide: Side,
  time: number,
  id: number,
  current: LineupState
): Result<ScoutEvent> => {
  const match = code.match(EVENT_CODE);
  if (!match) return fail("Not a lineup, serve or sub code");
  const kind = match[1].toLowerCase();
  const body = match[2];
  const cleanCode = code.trim();

  if (kind === "lineup") {
    const lineup = parseLineup(body);
    if (!lineup.ok) return fail(lineup.error);
    return ok({ type: "lineup", id, time, side: pressedSide, code: cleanCode, ...lineup.value });
  }

  if (kind === "serve") {
    if (body.trim()) return fail("Type /serve alone and press Left PT or Right PT for the serving team");
    return ok({ type: "serve", id, time, side: pressedSide, code: cleanCode });
  }

  const pairs = parseSubs(body);
  if (!pairs.ok) return fail(pairs.error);
  const team = current[pressedSide];
  if (!team) return fail(`No lineup set for the ${pressedSide} team`);
  const applied = applySubs(team, pairs.value);
  if (!applied.ok) return fail(applied.error);
  const event: SubEvent = { type: "sub", id, time, side: pressedSide, code: cleanCode, pairs: pairs.value };
  return ok(event);
};

export const eventsToLines = (events: ScoutEvent[]): string[] => events.map((e) => JSON.stringify(e));

export const parseEventLines = (lines: string[]): ScoutEvent[] => {
  const events: ScoutEvent[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const record = JSON.parse(line);
    if (record.type === "lineup" || record.type === "serve" || record.type === "sub") events.push(record);
  }
  return events;
};
