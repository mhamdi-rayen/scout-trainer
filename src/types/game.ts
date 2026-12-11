export type ScoutType = "Live Scout" | "Video Scout" | "Manual Scout";
export type CodingType = "Basic" | "Professional";
import type { GameFormat } from "./gameFormat";

export interface Game {
  id: string;
  name: string;
  timestamp: string;
  created_at: number;
  path: string;
  videoPath?: string;
  video_path?: string;
  video_found?: boolean;
  game_date?: string | null;
  season_id?: string | null;
  season_name?: string | null;
  scout_type?: ScoutType;
  format?: GameFormat | null;
  coding_type?: CodingType;
  videos?: string[];
  video_durations?: number[];
}

/** Maps a time on a game's combined timeline to the file that holds it. */
export function locateVideo(game: Pick<Game, "videos" | "video_durations" | "video_path">, time: number): { path: string; time: number } | undefined {
  const videos = game.videos?.length ? game.videos : game.video_path ? [game.video_path] : [];
  const durations = game.video_durations ?? [];
  let offset = 0;
  for (let i = 0; i < videos.length; i++) {
    const length = durations[i];
    if (i === videos.length - 1 || length === undefined || time < offset + length) {
      return { path: videos[i], time: Math.max(0, time - offset) };
    }
    offset += length;
  }
  return undefined;
}

export interface GameState {
  currentGame: Game | null;
  games: Game[];
  setCurrentGame: (game: Game | null) => void;
  addGame: (game: Game) => void;
  removeGame: (gameId: string) => void;
}
