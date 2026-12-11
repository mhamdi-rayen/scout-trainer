export interface KeyboardMapping {
  source: string;
  action: "insert" | "left_pt" | "right_pt";
  value?: string; // For insert actions, the character to insert
}

export interface KeyboardConfig {
  mappings: KeyboardMapping[];
  leftPTKey?: string;
  rightPTKey?: string;
  lineupToggleKey?: string; // shortcut such as "ctrl+l"
  jumpSmallSeconds?: number; // "<" and ">" buttons
  jumpLargeSeconds?: number; // "<<" and ">>" buttons
  gameFormats?: GameFormat[]; // user-created formats; the official one is built in
}
import type { GameFormat } from "./gameFormat";
