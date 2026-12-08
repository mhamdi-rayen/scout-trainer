export interface KeyboardMapping {
  source: string;
  action: "insert" | "left_pt" | "right_pt";
  value?: string; // For insert actions, the character to insert
}

export interface KeyboardConfig {
  mappings: KeyboardMapping[];
  leftPTKey?: string;
  rightPTKey?: string;
  jumpSmallSeconds?: number; // "<" and ">" buttons
  jumpLargeSeconds?: number; // "<<" and ">>" buttons
}
