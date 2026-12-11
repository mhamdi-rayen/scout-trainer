export interface GameFormat {
  id: string;
  name: string;
  sets: number;
  pointsPerSet: number;
  /** Points needed in the last possible set (tie break). */
  decidingSetPoints: number;
  minDifference: number;
  setsToWin: number;
}

export const OFFICIAL_FORMAT_ID = "official-indoor";

/** Built in and read-only: 5 sets of 25 with a 15 point tie break, 2 points apart, 3 sets win. */
export const OFFICIAL_FORMAT: GameFormat = {
  id: OFFICIAL_FORMAT_ID,
  name: "Official indoor",
  sets: 5,
  pointsPerSet: 25,
  decidingSetPoints: 15,
  minDifference: 2,
  setsToWin: 3,
};

export const describeFormat = (format: GameFormat): string => {
  const tieBreak = format.sets > 1 && format.decidingSetPoints !== format.pointsPerSet
    ? `, last set to ${format.decidingSetPoints}` : "";
  return `${format.sets} sets to ${format.pointsPerSet}${tieBreak}, ${format.minDifference} pt difference, ${format.setsToWin} to win`;
};
