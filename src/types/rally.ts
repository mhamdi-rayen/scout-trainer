export interface Rally {
  type: "rally";
  id: number;
  start: number;
  end: number;
  code: string;
  point: "left" | "right";
  leftScore: number;
  rightScore: number;
  set: number;
}

export interface SetEnd {
  type: "set_end";
  set: number;
}

export type CodesRecord = Rally | SetEnd;

export interface RallyDisplayData {
  id: number;
  rally_number: number;
  start: string;
  end: string;
  start_sec: number;
  end_sec: number;
  code: string;
  point: "left" | "right";
  left_score: number;
  right_score: number;
  set: number;
  set_end: boolean;
}
