import { useState } from "react";
import { X } from "lucide-react";
import { PLAYER_ROLES, RosterPerson, STAFF_ROLES, TeamDraft } from "../../types/commands";
import { Field } from "../FormFields/FormFields";

type Group = "players" | "staff";

const isBlank = (person: RosterPerson) => !person.name.trim() && !person.number.trim() && !person.role;
const blankPerson = (id: string): RosterPerson => ({ id, name: "", number: "", role: "", captain: false });

export default function TeamEditor({ team, update, label, requiredName = false }: {
  team: TeamDraft; update: (team: TeamDraft) => void; label: string; requiredName?: boolean;
}) {
  // Pre-generated ids keep the trailing empty row mounted (and focused) while it becomes a real row.
  const [spare, setSpare] = useState<Record<Group, string>>(() => ({ players: crypto.randomUUID(), staff: crypto.randomUUID() }));

  const edit = (group: Group, row: RosterPerson, patch: Partial<RosterPerson>) => {
    const list = team[group];
    const exists = list.some((person) => person.id === row.id);
    const next = { ...row, ...patch };
    update({ ...team, [group]: exists ? list.map((person) => person.id === row.id ? next : person) : [...list, next] });
    if (!exists) setSpare((ids) => ({ ...ids, [group]: crypto.randomUUID() }));
  };
  const normalized = (value: string) => String(parseInt(value, 10));
  const duplicateNumber = (person: RosterPerson) => !!person.number.trim() &&
    team.players.some((other) => other.id !== person.id && other.number.trim() && normalized(other.number) === normalized(person.number));
  const remove = (group: Group, id: string) => update({ ...team, [group]: team[group].filter((person) => person.id !== id) });
  // Cleared rows are dropped once focus leaves the table, never while the user is tabbing through it.
  const prune = (group: Group, event: React.FocusEvent<HTMLFieldSetElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    if (team[group].some(isBlank)) update({ ...team, [group]: team[group].filter((person) => !isBlank(person)) });
  };

  return <>
    <div className="command-grid command-team-identity">
      <Field label={`Team name${requiredName ? " (required)" : ""}`}><input required={requiredName} value={team.name} onChange={(e) => update({ ...team, name: e.target.value })} /></Field>
      <Field label="Code"><input value={team.code} maxLength={6} placeholder="COK"
        onChange={(e) => update({ ...team, code: e.target.value.toUpperCase().replace(/\s/g, "") })} /></Field>
      <Field label="Team color"><input type="color" value={team.color} onChange={(e) => update({ ...team, color: e.target.value })} /></Field>
    </div>
    {(["players", "staff"] as const).map((group) => {
      const people = team[group];
      const last = people[people.length - 1];
      const rows = last && isBlank(last) ? people : [...people, blankPerson(spare[group])];
      const roles = group === "players" ? PLAYER_ROLES : STAFF_ROLES;
      const noun = group === "players" ? "player" : "staff member";
      return <fieldset key={group} className="command-roster" onBlur={(event) => prune(group, event)}>
        <legend>{group === "players" ? "Players" : "Staff"}</legend>
        <div className={`command-roster-grid${group === "staff" ? " command-staff-fields" : ""}`} role="group"
          aria-label={`${label} ${group}. Type across a row with Tab; a new row is always ready at the end.`}>
          <span className="command-roster-heading">Name *</span>
          {group === "players" && <span className="command-roster-heading">No. *</span>}
          <span className="command-roster-heading">Role *</span>
          <span aria-hidden="true" className="command-roster-heading" />
          {rows.map((person, index) => {
            const name = `${label} ${noun} ${index + 1}`;
            return <div key={person.id} className="command-roster-row" role="presentation">
              <input aria-label={`${name} name`} required={!isBlank(person)} value={person.name} autoComplete="off" onChange={(e) => edit(group, person, { name: e.target.value })} />
              {group === "players" && <input aria-label={`${name} number`} required={!isBlank(person)} value={person.number} inputMode="numeric" maxLength={3} autoComplete="off"
                ref={(input) => input?.setCustomValidity(duplicateNumber(person) ? "This number is already used by another player." : "")}
                title={duplicateNumber(person) ? "This number is already used by another player." : undefined}
                onChange={(e) => edit(group, person, { number: e.target.value.replace(/\D/g, "") })} />}
              <select aria-label={`${name} role`} required={!isBlank(person)} value={person.role} onChange={(e) => edit(group, person, { role: e.target.value })}>
                <option value="" />
                {roles.map((role) => <option key={role} value={role}>{role}</option>)}
              </select>
              {isBlank(person) ? <span aria-hidden="true" /> :
                <button type="button" tabIndex={-1} className="command-button command-icon-button" aria-label={`Remove ${name}`}
                  onClick={() => remove(group, person.id)}><X size={14} /></button>}
            </div>;
          })}
        </div>
      </fieldset>;
    })}
  </>;
}
