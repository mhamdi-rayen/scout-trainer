import { AlertCircle, Check, X } from "lucide-react";
import type { Game } from "../../types/game";
import { OFFICIAL_FORMAT } from "../../types/gameFormat";
import { useViewStore } from "../../stores/viewStore";
import "./GameStatusChips.css";

export type ChipStatus = "missing" | "incomplete" | "set";

const STATUS = {
  missing: { label: "Missing", Icon: X },
  incomplete: { label: "Incomplete", Icon: AlertCircle },
  set: { label: "Set", Icon: Check },
} as const;

function Chip({ name, status, onClick }: { name: string; status: ChipStatus; onClick: () => void }) {
  const { label, Icon } = STATUS[status];
  return <button type="button" className={`game-chip game-chip-${status}`} title={`${name}: ${label.toLowerCase()}. Click to edit`} onClick={onClick}>
    <span>{name}</span>
    <Icon size={12} strokeWidth={3} aria-hidden="true" />
    <span className="sr-only">{label}</span>
  </button>;
}

/** Setup progress of a game: its info plus one starting lineup per set of its format. */
export default function GameStatusChips({ game }: { game: Game }) {
  const sets = (game.format ?? OFFICIAL_FORMAT).sets;
  const requestCommand = useViewStore((state) => state.requestCommand);
  return <div className="game-chips" role="group" aria-label="Game setup status">
    <Chip name="Game info" status="incomplete" onClick={() => requestCommand("game")} />
    <span className="game-chips-label">Lineups</span>
    {Array.from({ length: sets }, (_, index) => <Chip key={index} name={`Set ${index + 1}`} status="missing" onClick={() => requestCommand("slineup", index + 1)} />)}
  </div>;
}
