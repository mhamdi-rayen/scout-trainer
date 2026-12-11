import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { Game } from "../../types/game";
import { Side, TeamLineup } from "../../types/lineup";
import {
  BothLineups, CommandFormDraft, GAME_FIELDS, GameCommandDraft, LineupDraft,
  RosterPerson, TeamDraft, pruneTeam,
  createFormDraft, createGameDraft, createLineup,
} from "../../types/commands";
import { CommandDefinition } from "../../utils/commandCatalog";
import { computeTimeline, stateAtTime } from "../../utils/lineup";
import { formatTime } from "../../utils/rallies";
import { useCommandDraftStore } from "../../stores/commandDraftStore";
import { useScoutingStore } from "../../stores/scoutingStore";
import { useDraggable } from "../../hooks/useDraggable";
import { useManagementStore } from "../../stores/managementStore";
import { Field, Select } from "../FormFields/FormFields";
import TeamRosterEditor from "../TeamEditor/TeamEditor";
import "./CommandDialog.css";

const SIDES: Side[] = ["left", "right"];
const SIDE_LABEL = { left: "Left team", right: "Right team" };
const MISCONDUCT = [
  ["warning", "Warning - Yellow card"],
  ["penalty", "Penalty - Red card"],
  ["expulsion", "Expulsion - Red + Yellow cards jointly"],
  ["disqualification", "Disqualification - Red + Yellow cards separately"],
] as const;
const DELAYS = [
  ["warning", "Warning - Yellow card on wrist"],
  ["penalty", "Penalty - Red card on wrist"],
] as const;
const STATS_TABS = [
  { id: "players", label: "Players" },
  { id: "rotations", label: "Rotations" },
  { id: "actions", label: "Actions" },
  { id: "momentum", label: "Momentum" },
  { id: "trajectories", label: "Trajectories" },
] as const;
type StatsTab = (typeof STATS_TABS)[number]["id"];

const personName = (person: RosterPerson): string =>
  `${person.number ? `#${person.number} ` : ""}${person.name || "Unnamed"}${person.role ? ` (${person.role})` : ""}`;

function TeamEditor({
  side, team, library, update, saveToLibrary, setSaveToLibrary,
}: {
  side: Side; team: TeamDraft; library: TeamDraft[]; update: (team: TeamDraft) => void;
  saveToLibrary: boolean; setSaveToLibrary: (save: boolean) => void;
}) {
  const [selectedTeam, setSelectedTeam] = useState(() => library.some((item) => item.id === team.id) ? team.id : "");

  return (
    <section className="command-section" aria-label={SIDE_LABEL[side]}>
      <h3>{SIDE_LABEL[side]}</h3>
      <Select label="Use a saved team" value={selectedTeam} empty="New / custom team"
        options={library.map((item) => [item.id, item.name || "Unnamed team"])}
        onChange={(id) => {
          setSelectedTeam(id);
          setSaveToLibrary(false);
          const selected = library.find((item) => item.id === id);
          if (selected) update(structuredClone(selected));
          else update({ id: crypto.randomUUID(), name: "", code: "", color: team.color, players: [], staff: [] });
        }} />
      {library.length === 0 && <p className="command-muted">No saved teams yet. Set up a roster and opt in below to reuse it.</p>}
      <TeamRosterEditor team={team} update={update} label={SIDE_LABEL[side]} requiredName={saveToLibrary} />
      <label className="command-check">
        <input type="checkbox" checked={saveToLibrary} onChange={(e) => setSaveToLibrary(e.target.checked)} />
        {library.some((item) => item.id === team.id) ? "Also update this team in the saved library on Apply" : "Also save a copy to the team library on Apply"}
      </label>
      <p className="command-muted">Game roster edits do not change the saved library unless selected.</p>
    </section>
  );
}

function LineupEditor({ side, team, lineup, update }: {
  side: Side; team: TeamDraft; lineup: LineupDraft; update: (lineup: LineupDraft) => void;
}) {
  const listId = `command-${side}-numbers`;
  return (
    <section className="command-section" aria-label={SIDE_LABEL[side]}>
      <h3>{team.name || SIDE_LABEL[side]}</h3>
      <p className="command-muted">{SIDE_LABEL[side]} - leave unknown positions blank. Use S after a number to mark a setter.</p>
      <datalist id={listId}>{team.players.filter((p) => p.number !== "").map((p) => <option key={p.id} value={p.number}>{p.name}</option>)}</datalist>
      <div className="command-positions">
        {lineup.positions.map((number, index) => (
          <Field key={index} label={`P${index + 1}`}>
            <input list={listId} value={number} placeholder="Unknown" onChange={(e) => update({
              ...lineup, positions: lineup.positions.map((value, i) => i === index ? e.target.value : value),
            })} />
          </Field>
        ))}
      </div>
      <div className="command-grid command-lineup-options">
        <Select label="System" value={lineup.system} options={["5-1", "4-2", "6-2"].map((s) => [s, s])} onChange={(system) => update({ ...lineup, system })} />
        <Field label="Libero 1"><input list={listId} value={lineup.libero1} onChange={(e) => update({ ...lineup, libero1: e.target.value })} /></Field>
        <Field label="Libero 2"><input list={listId} value={lineup.libero2} onChange={(e) => update({ ...lineup, libero2: e.target.value })} /></Field>
      </div>
    </section>
  );
}

function snapshotLineup(team: TeamLineup | null): LineupDraft {
  if (!team) return createLineup();
  return {
    positions: team.positions.map((player) => `${player.n}${player.s ? "S" : ""}`),
    system: team.system, libero1: String(team.liberos[0] ?? ""), libero2: String(team.liberos[1] ?? ""),
  };
}

interface CommandDialogProps {
  command: CommandDefinition;
  game: Game;
  currentVideoTime: number;
  initialSet?: number;
  onClose: () => void;
}

export default function CommandDialog({ command, game, currentVideoTime, initialSet, onClose }: CommandDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const drag = useDraggable(dialogRef, "viewport");
  const allTeams = useManagementStore((state) => state.teams);
  const currentSeasonId = useManagementStore((state) => state.currentSeasonId);
  const library = useMemo(() => allTeams.filter((team) => team.seasonId === currentSeasonId), [allTeams, currentSeasonId]);
  const managementError = useManagementStore((state) => state.error);
  const saveDraft = useCommandDraftStore((state) => state.saveDraft);
  const [draft, setDraft] = useState<GameCommandDraft>(() => {
    const saved = useCommandDraftStore.getState().games[game.id];
    if (saved) return structuredClone(saved);
    const initial = createGameDraft(game.name);
    initial.details.season = game.season_name ?? "";
    initial.details.dateTime = game.game_date ?? "";
    return initial;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [context] = useState(() => {
    const { rallies, events } = useScoutingStore.getState();
    const previous = rallies.filter((rally) => rally.end_sec <= currentVideoTime)
      .sort((a, b) => a.end_sec - b.end_sec).at(-1);
    const set = previous ? previous.set + (previous.set_end ? 1 : 0) : 1;
    const left = previous && !previous.set_end ? previous.left_score : 0;
    const right = previous && !previous.set_end ? previous.right_score : 0;
    const timeline = stateAtTime(computeTimeline(rallies, events), currentVideoTime);
    return { set, left, right, scoreKey: `${set}:${left}:${right}`, timeline };
  });
  const [setNumber, setSetNumber] = useState(initialSet ?? context.set);
  const formKey = `${command.id}:${context.scoreKey}`;
  const [form, setForm] = useState<CommandFormDraft>(() =>
    structuredClone(draft.forms[formKey] ?? createFormDraft()));
  const [saveTeams, setSaveTeams] = useState<Record<Side, boolean>>({ left: false, right: false });
  const [statsTeam, setStatsTeam] = useState("");
  const [statsPlayer, setStatsPlayer] = useState("");
  const [statsRotation, setStatsRotation] = useState("");
  const [statsAction, setStatsAction] = useState("");
  const [statsSet, setStatsSet] = useState(String(context.set));
  const [statsTab, setStatsTab] = useState<StatsTab>("players");
  const [trajectoryGroup, setTrajectoryGroup] = useState<"players" | "rotations">("players");
  const isStats = command.id === "stats";
  const readOnly = command.id === "infos" || isStats;
  const wideDialog = ["game", "team", "slineup", "lineup", "sub", "infos"].includes(command.id);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => { dialog?.close(); };
  }, []);

  const teamOptions = SIDES.map((side): [string, string] => [side, `${SIDE_LABEL[side]}${draft.teams[side].name ? ` - ${draft.teams[side].name}` : ""}`]);
  const people = (includeStaff: boolean): [string, string][] => SIDES
    .filter((side) => !form.team || form.team === side)
    .flatMap((side) => [
      ...draft.teams[side].players.map((person): [string, string] => [`${side}:player:${person.id}`, `${SIDE_LABEL[side]} - ${personName(person)}`]),
      ...(includeStaff ? draft.teams[side].staff.map((person): [string, string] =>
        [`${side}:staff:${person.id}`, `${SIDE_LABEL[side]} - Staff: ${personName(person)}`]) : []),
    ]);

  const detailsField = (key: keyof GameCommandDraft["details"], value: string) =>
    setDraft({ ...draft, details: { ...draft.details, [key]: value } });

  const bothLineups = (): BothLineups => command.id === "slineup"
    ? draft.startingLineups[setNumber] ?? { left: createLineup(), right: createLineup() }
    : draft.currentLineups[context.scoreKey] ?? {
      left: snapshotLineup(context.timeline.left), right: snapshotLineup(context.timeline.right),
    };

  const renderBody = (): ReactNode => {
    switch (command.id) {
      case "game":
        return <>
          <div className="command-grid command-metadata-grid">
            {GAME_FIELDS.map(([key, label, type]) => <Field key={key} label={label}>
              <input type={type} value={draft.details[key]} onChange={(e) => detailsField(key, e.target.value)} />
            </Field>)}
            <Select label="Toss winner" value={draft.details.tossWinner} options={teamOptions} onChange={(value) => detailsField("tossWinner", value)} />
            <Select label="Toss winner's choice" value={draft.details.tossChoice} options={[["serve", "Serve"], ["receive", "Receive"]]} onChange={(value) => detailsField("tossChoice", value)} />
            <Select label="Initially on the left" value={draft.details.initialLeft} options={teamOptions} onChange={(value) => detailsField("initialLeft", value)} />
          </div>
          <p className="command-muted">The other team starts on the right.</p>
          <Field label="Notes / other game information"><textarea rows={3} value={draft.details.notes} onChange={(e) => detailsField("notes", e.target.value)} /></Field>
        </>;
      case "team":
        return <div className="command-grid command-team-grid">{SIDES.map((side) =>
          <TeamEditor key={side} side={side} team={draft.teams[side]} library={library}
            update={(team) => setDraft({ ...draft, teams: { ...draft.teams, [side]: team } })}
            saveToLibrary={saveTeams[side]} setSaveToLibrary={(save) => setSaveTeams({ ...saveTeams, [side]: save })} />
        )}</div>;
      case "slineup":
      case "lineup": {
        const lineups = bothLineups();
        return <>
          {command.id === "slineup" && <Field label="Set"><input type="number" min="1" step="1" required value={setNumber} onChange={(e) => {
            if (e.target.valueAsNumber >= 1) setSetNumber(e.target.valueAsNumber);
          }} /></Field>}
          <div className="command-grid command-team-grid">{SIDES.map((side) =>
            <LineupEditor key={side} side={side} team={draft.teams[side]} lineup={lineups[side]}
              update={(lineup) => {
                const next = { ...lineups, [side]: lineup };
                setDraft(command.id === "slineup"
                  ? { ...draft, startingLineups: { ...draft.startingLineups, [setNumber]: next } }
                  : { ...draft, currentLineups: { ...draft.currentLineups, [context.scoreKey]: next } });
              }} />
          )}</div>
        </>;
      }
      case "sub":
        return <div className="command-grid command-team-grid">{SIDES.map((side) =>
          <section key={side} className="command-section" aria-label={SIDE_LABEL[side]}>
            <h3>{draft.teams[side].name || SIDE_LABEL[side]}</h3>
            <p className="command-muted">{SIDE_LABEL[side]} - choose or type shirt numbers. No substitution rules are applied yet.</p>
            <datalist id={`sub-${side}-players`}>{draft.teams[side].players.filter((p) => p.number !== "").map((p) => <option key={p.id} value={p.number}>{p.name}</option>)}</datalist>
            {form.substitutions[side].map((pair, index) => <div key={index} className="command-person">
              <div className="command-grid">{(["out", "in"] as const).map((direction) =>
                <Field key={direction} label={`Player ${direction} (${index + 1})`}>
                  <input list={`sub-${side}-players`} value={pair[direction]} onChange={(e) => setForm({
                    ...form, substitutions: { ...form.substitutions, [side]: form.substitutions[side].map((item, i) => i === index ? { ...item, [direction]: e.target.value } : item) },
                  })} />
                </Field>
              )}</div>
              <button type="button" className="command-button" onClick={() => setForm({
                ...form, substitutions: { ...form.substitutions, [side]: form.substitutions[side].filter((_, i) => i !== index) },
              })}>Remove substitution {index + 1}</button>
            </div>)}
            <button type="button" className="command-button" onClick={() => setForm({
              ...form, substitutions: { ...form.substitutions, [side]: [...form.substitutions[side], { out: "", in: "" }] },
            })}>Add substitution for {SIDE_LABEL[side].toLowerCase()}</button>
          </section>
        )}</div>;
      case "serve":
      case "timeout":
      case "misconduct":
      case "delays":
      case "injury":
        return <div className="command-stack">
          <Select label={command.id === "serve" ? "Serving team" : command.id === "timeout" ? "Team taking timeout" : "Team"}
            required value={form.team} options={teamOptions} onChange={(team) => setForm({ ...form, team, person: "" })} />
          {(command.id === "misconduct" || command.id === "injury") && <>
            <Select required label={command.id === "injury" ? "Injured player" : "Player or staff member"} value={form.person}
              options={people(command.id === "misconduct")} onChange={(person) => {
                setForm({ ...form, person, team: person ? person.split(":")[0] : form.team });
              }} />
            {people(command.id === "misconduct").length === 0 && <p className="command-muted">No eligible people. Add {command.id === "injury" ? "players" : "players or staff"} using /Team first.</p>}
          </>}
          {(command.id === "misconduct" || command.id === "delays") &&
            <Select required label="Sanction" value={form.kind} options={command.id === "misconduct" ? MISCONDUCT : DELAYS}
              onChange={(kind) => setForm({ ...form, kind })} />}
          <Field label="Optional note"><textarea rows={2} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} /></Field>
        </div>;
      case "comment":
        return <Field label="Comment, interruption or other note"><textarea rows={4} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} /></Field>;
      case "infos":
        return <div className="command-stack">
          <section className="command-section"><h3>Match details and officials</h3>
            <dl className="command-info">{GAME_FIELDS.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{draft.details[key] || "Not set"}</dd></div>)}
              <div><dt>Toss winner</dt><dd>{teamOptions.find(([id]) => id === draft.details.tossWinner)?.[1] || "Not set"}</dd></div>
              <div><dt>Toss choice</dt><dd>{draft.details.tossChoice || "Not set"}</dd></div>
              <div><dt>Initially on the left</dt><dd>{teamOptions.find(([id]) => id === draft.details.initialLeft)?.[1] || "Not set"}</dd></div>
              <div><dt>Initially on the right</dt><dd>{draft.details.initialLeft ? teamOptions.find(([id]) => id !== draft.details.initialLeft)?.[1] : "Not set"}</dd></div>
              <div><dt>Notes</dt><dd className="whitespace-pre-wrap">{draft.details.notes || "None"}</dd></div>
            </dl>
          </section>
          <div className="command-grid">{SIDES.map((side) => <section key={side} className="command-section">
            <h3>{SIDE_LABEL[side]} - {draft.teams[side].name || "Not set"}</h3>
            <p>Color: {draft.teams[side].color}</p>
            <h4>Players</h4>
            {draft.teams[side].players.length ? <ul>{draft.teams[side].players.map((person) =>
              <li key={person.id}>{personName(person)}{person.captain ? " - Captain" : ""}</li>)}</ul> : <p className="command-muted">No players.</p>}
            <h4>Staff</h4>
            {draft.teams[side].staff.length ? <ul>{draft.teams[side].staff.map((person) =>
              <li key={person.id}>{personName(person)}</li>)}</ul> : <p className="command-muted">No staff.</p>}
          </section>)}</div>
        </div>;
      case "stats":
        return <>
          <div className="command-tabs" role="tablist" aria-label="Statistics categories" onKeyDown={(event) => {
            const index = STATS_TABS.findIndex((tab) => tab.id === statsTab);
            let nextIndex: number;
            switch (event.key) {
              case "ArrowRight": nextIndex = (index + 1) % STATS_TABS.length; break;
              case "ArrowLeft": nextIndex = (index + STATS_TABS.length - 1) % STATS_TABS.length; break;
              case "Home": nextIndex = 0; break;
              case "End": nextIndex = STATS_TABS.length - 1; break;
              default: return;
            }
            event.preventDefault();
            setStatsTab(STATS_TABS[nextIndex].id);
            event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]?.focus();
          }}>
            {STATS_TABS.map((tab) => <button key={tab.id} type="button" role="tab"
              id={`command-stats-tab-${tab.id}`} aria-controls={`command-stats-panel-${tab.id}`}
              aria-selected={statsTab === tab.id} tabIndex={statsTab === tab.id ? 0 : -1}
              className="command-tab" onClick={() => setStatsTab(tab.id)}>{tab.label}</button>)}
          </div>
          {STATS_TABS.map((tab) => <div key={tab.id} role="tabpanel" id={`command-stats-panel-${tab.id}`}
            aria-labelledby={`command-stats-tab-${tab.id}`} hidden={statsTab !== tab.id} tabIndex={0}>
            {statsTab === tab.id && <>
              {statsTab === "trajectories" && <fieldset className="command-trajectory-mode">
                <legend>Group trajectories by</legend>
                <div className="command-row">
                  <label className="command-check"><input type="radio" name="trajectory-group" checked={trajectoryGroup === "players"} onChange={() => setTrajectoryGroup("players")} />Player</label>
                  <label className="command-check"><input type="radio" name="trajectory-group" checked={trajectoryGroup === "rotations"} onChange={() => setTrajectoryGroup("rotations")} />Rotation</label>
                </div>
              </fieldset>}
              <div className="command-grid command-stats-filters">
                <Select label="Team" value={statsTeam} empty="Both teams" options={teamOptions} onChange={(team) => { setStatsTeam(team); setStatsPlayer(""); }} />
                {(statsTab === "players" || (statsTab === "trajectories" && trajectoryGroup === "players")) &&
                  <Select label="Player" value={statsPlayer} empty="All players" onChange={setStatsPlayer}
                    options={SIDES.filter((side) => !statsTeam || statsTeam === side).flatMap((side) =>
                      draft.teams[side].players.map((person): [string, string] => [`${side}:${person.id}`, `${SIDE_LABEL[side]} - ${personName(person)}`]))} />}
                {(statsTab === "rotations" || (statsTab === "trajectories" && trajectoryGroup === "rotations")) &&
                  <Select label="Rotation" value={statsRotation} empty="All rotations" onChange={setStatsRotation}
                    options={[1, 2, 3, 4, 5, 6].map((n) => [String(n), `Rotation ${n}`])} />}
                {statsTab === "actions" && <Select label="Action" value={statsAction} empty="All actions" onChange={setStatsAction}
                  options={["Serve", "Reception", "Set", "Attack", "Block", "Defence"].map((action) => [action, action])} />}
                <Field label="Set (blank for all)"><input type="number" min="1" step="1" value={statsSet} onChange={(e) => setStatsSet(e.target.value)} /></Field>
              </div>
              <div className="command-empty" role="status">
                <h3>No statistics calculated yet</h3>
                <p>{tab.label} view - GUI preview only. Calculations are not implemented yet.</p>
              </div>
            </>}
          </div>)}
        </>;
    }
  };

  return (
    <dialog ref={dialogRef} style={drag.style} className={`command-dialog${isStats ? " command-dialog-stats" : wideDialog ? " command-dialog-wide" : ""}`} aria-labelledby="command-dialog-title"
      aria-describedby="command-dialog-scope" onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }}
      onKeyDown={(event) => event.stopPropagation()}>
      <form className="command-dialog-form" onSubmit={async (event) => {
        event.preventDefault();
        if (saving) return;
        setSaving(true);
        setError("");
        try {
          if (!readOnly) {
            const next = { ...draft, forms: { ...draft.forms, [formKey]: form },
              teams: { left: pruneTeam(draft.teams.left), right: pruneTeam(draft.teams.right) } };
            if (command.id === "slineup") next.startingLineups = { ...draft.startingLineups, [setNumber]: bothLineups() };
            if (command.id === "lineup") next.currentLineups = { ...draft.currentLineups, [context.scoreKey]: bothLineups() };
            await saveDraft(game.id, next,
              command.id === "team" ? SIDES.filter((side) => saveTeams[side]).map((side) => next.teams[side]) : []);
          }
          onClose();
        } catch (saveError) {
          setError(`Failed to save: ${String(saveError)}`);
        } finally {
          setSaving(false);
        }
      }}>
        <header className="command-dialog-header" {...drag.pointerHandlers} data-dragging={drag.dragging}
          tabIndex={0} onKeyDown={drag.onKeyDown}
          title="Drag to move; focus the header and use arrow keys to move 10px, Shift + arrows for 1px">
          <div>
            <p className="command-muted">{command.name} / Set {context.set} / {context.left} - {context.right} / {formatTime(currentVideoTime)}</p>
            <h2 id="command-dialog-title">{command.title}</h2>
          </div>
          <button type="button" disabled={saving} className="command-button command-icon-button" aria-label="Close dialog" onClick={onClose}><X size={16} /></button>
        </header>
        <div className="command-dialog-body">
          <p id="command-dialog-scope" className="command-notice">Game changes are session drafts only. Opted-in team library updates are saved to disk. No scores or timeline changes.</p>
          {error && <p role="alert" className="text-red-300">{error}</p>}
          {command.id === "team" && managementError && <p role="alert" className="text-red-300">{managementError} Retry from Management.</p>}
          <fieldset disabled={saving} className="command-stack">{renderBody()}</fieldset>
        </div>
        <footer className="command-dialog-footer">
          {!readOnly && <button type="button" disabled={saving} className="command-button" onClick={onClose}>Cancel</button>}
          <button type="submit" disabled={saving} className="command-button command-primary">{saving ? "Saving..." : readOnly ? "Close" : "Apply to session draft"}</button>
        </footer>
      </form>
    </dialog>
  );
}
