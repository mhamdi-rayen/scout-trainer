import { Game } from "./game";
import { RallyDisplayData } from "./rally";

export interface OverlaySettings {
  enabled: boolean;
  showCode: boolean;
  showScore: boolean;
  showGame: boolean;
  customText: string;
}

export const DEFAULT_OVERLAY: OverlaySettings = {
  enabled: true,
  showCode: true,
  showScore: true,
  showGame: true,
  customText: "",
};

export const DEFAULT_PAD_BEFORE = 2;
export const DEFAULT_PAD_AFTER = 1.5;

/** A rally in a highlight reel. Rally data is a snapshot taken when the clip was added. */
export interface HighlightClip {
  id: string;
  gamePath: string;
  gameName: string;
  rallyId: number;
  rallyNumber: number;
  code: string;
  set: number;
  leftScore: number;
  rightScore: number;
  point: "left" | "right";
  start: number;
  end: number;
  padBefore: number;
  padAfter: number;
  overlay: OverlaySettings;
}

export type ExportQuality = "1080p" | "720p";

export const OUTPUT_SIZES: Record<ExportQuality, { width: number; height: number }> = {
  "1080p": { width: 1920, height: 1080 },
  "720p": { width: 1280, height: 720 },
};

export interface LastExport {
  path: string;
  exportedAt: number;
  quality: ExportQuality;
  clipCount: number;
}

export interface HighlightProject {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  quality: ExportQuality;
  clips: HighlightClip[];
  seasonId?: string;
  lastExport?: LastExport;
}

export interface LibraryGame {
  game: Game;
  rallies: RallyDisplayData[];
  error?: string;
}

export const clipKey = (gamePath: string, rallyId: number) => `${gamePath}|${rallyId}`;

export const clipRange = (clip: HighlightClip) => ({
  start: Math.max(0, clip.start - clip.padBefore),
  end: clip.end + clip.padAfter,
});
