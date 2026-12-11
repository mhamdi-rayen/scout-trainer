export type Side = "left" | "right";

export type LineupSystem = "5-1" | "4-2" | "6-2";

export interface LineupPlayer {
  n: number;
  s: boolean;
}

export interface LineupEvent {
  type: "lineup";
  id: number;
  time: number;
  side: Side;
  code: string;
  players: LineupPlayer[]; // P1 to P6
  liberos: number[];
  system: LineupSystem;
}

export interface ServeEvent {
  type: "serve";
  id: number;
  time: number;
  side: Side;
  code: string;
}

export interface SubPair {
  out: number;
  in: number;
  newSetter?: number;
}

export interface SubEvent {
  type: "sub";
  id: number;
  time: number;
  side: Side;
  code: string;
  pairs: SubPair[];
}

export type ScoutEvent = LineupEvent | ServeEvent | SubEvent;

export interface TeamLineup {
  positions: LineupPlayer[]; // index 0 to 5 = P1 to P6
  liberos: number[];
  system: LineupSystem;
}

export interface LineupState {
  left: TeamLineup | null;
  right: TeamLineup | null;
  serving: Side | null;
}
