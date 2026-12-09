export interface Game {
  id: string;
  name: string;
  timestamp: string;
  created_at: number;
  path: string;
  videoPath?: string;
  video_path?: string;
  video_found?: boolean;
}

export interface GameState {
  currentGame: Game | null;
  games: Game[];
  setCurrentGame: (game: Game | null) => void;
  addGame: (game: Game) => void;
  removeGame: (gameId: string) => void;
}
