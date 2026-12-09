import { RallyDisplayData } from "../types/rally";

export const formatTime = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const millis = Math.floor((seconds % 1) * 1000);

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
};

// Recomputes set numbers and scores from the point winners and set-end marks.
export const recomputeRallies = (rallies: RallyDisplayData[]) => {
  let set = 1;
  let left = 0;
  let right = 0;

  const result = rallies.map((rally) => {
    if (rally.point === "left") left += 1;
    else right += 1;

    const updated = { ...rally, set, left_score: left, right_score: right };

    if (rally.set_end) {
      set += 1;
      left = 0;
      right = 0;
    }
    return updated;
  });

  return { rallies: result, leftScore: left, rightScore: right, currentSet: set };
};

export const ralliesToLines = (rallies: RallyDisplayData[]): string[] => {
  const lines: string[] = [];
  for (const r of rallies) {
    lines.push(
      JSON.stringify({
        type: "rally",
        id: r.id,
        start: r.start_sec,
        end: r.end_sec,
        code: r.code,
        point: r.point,
        leftScore: r.left_score,
        rightScore: r.right_score,
        set: r.set,
      })
    );
    if (r.set_end) {
      lines.push(JSON.stringify({ type: "set_end", set: r.set }));
    }
  }
  return lines;
};

/** Parses the code lines of codes.txt (rallies and set ends) and recomputes scores and sets. */
export const parseCodesLines = (lines: string[]) => {
  const rallies: RallyDisplayData[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const record = JSON.parse(line);
    if (record.type === "rally") {
      rallies.push({
        id: record.id,
        rally_number: record.id,
        start: formatTime(record.start),
        end: formatTime(record.end),
        start_sec: record.start,
        end_sec: record.end,
        code: record.code,
        point: record.point,
        left_score: record.leftScore,
        right_score: record.rightScore,
        set: record.set,
        set_end: false,
      });
    } else if (record.type === "set_end" && rallies.length > 0) {
      rallies[rallies.length - 1].set_end = true;
    }
  }
  return recomputeRallies(rallies);
};
