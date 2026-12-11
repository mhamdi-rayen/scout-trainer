import { useState } from "react";
import { ArrowRightLeft, Plus, Star, Trash2, Users } from "lucide-react";
import { useManagementStore } from "../../stores/managementStore";
import { useNewShortcut } from "../../hooks/useNewShortcut";
import { Season } from "../../types/management";
import { TeamDraft, pruneTeam } from "../../types/commands";
import { Field } from "../FormFields/FormFields";
import TeamEditor from "../TeamEditor/TeamEditor";
import Modal from "../Modal/Modal";
import "../GameLibrary/GameLibrary.css";

export default function ManagementPage({ kind }: { kind: "seasons" | "teams" }) {
  const { teams, seasons, currentSeasonId, loaded, loading, saving, error: loadError, load, saveTeams, saveSeasons } = useManagementStore();
  const [season, setSeason] = useState<Season | null>(null);
  const [team, setTeam] = useState<TeamDraft | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [transferring, setTransferring] = useState(false);
  const [transferTo, setTransferTo] = useState("");
  const [transferResult, setTransferResult] = useState("");
  const isSeasons = kind === "seasons";

  const run = async (action: () => Promise<void>, done?: () => void) => {
    setError("");
    try { await action(); done?.(); }
    catch (failure) { setError(String(failure)); }
  };
  const create = () => {
    if (!loaded || saving || (!isSeasons && !currentSeason)) return;
    setError("");
    if (isSeasons) setSeason({ id: crypto.randomUUID(), name: "", startDate: "", endDate: "" });
    else setTeam({ id: crypto.randomUUID(), name: "", code: "", color: "#3b82f6", seasonId: currentSeasonId ?? undefined, players: [], staff: [] });
  };
  const closeEditor = () => { setSeason(null); setTeam(null); setError(""); };
  useNewShortcut(create);
  const teamRecords = teams.filter((item) => item.seasonId === currentSeasonId);
  const records = isSeasons ? seasons : teamRecords;
  const currentSeason = seasons.find((item) => item.id === currentSeasonId);
  const selectedTeams = teamRecords.filter((item) => selected.has(item.id));
  const otherSeasons = seasons.filter((item) => item.id !== currentSeasonId);
  const allSelected = !isSeasons && records.length > 0 && selectedTeams.length === records.length;
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(records.map((item) => item.id)));
  const toggleOne = (id: string) => setSelected((ids) => { const next = new Set(ids); if (!next.delete(id)) next.add(id); return next; });
  const transfer = () => run(async () => {
    const target = teams.filter((item) => item.seasonId === transferTo);
    const taken = new Set(target.map((item) => item.name.trim().toLocaleLowerCase()));
    const copies = selectedTeams.filter((item) => !taken.has(item.name.trim().toLocaleLowerCase()))
      .map((item) => ({ ...structuredClone(item), id: crypto.randomUUID(), seasonId: transferTo }));
    if (copies.length) await saveTeams([...teams, ...copies]);
    setTransferResult(`${copies.length} team${copies.length === 1 ? "" : "s"} copied` +
      (copies.length < selectedTeams.length ? `, ${selectedTeams.length - copies.length} skipped (same name already in that season)` : "") + ".");
  });
  const closeTransfer = () => {
    if (transferResult) setSelected(new Set());
    setTransferring(false);
    setError("");
  };
  return <main id="main-content" className="library-page">
    <header className="library-page-heading">
      <div><p className="library-eyebrow">Management</p><h1>{isSeasons ? "Seasons" : "Teams"}</h1>
        <p className="library-description">{isSeasons ? "The Games list shows the current season. New games join it automatically; switching closes an open game from another season."         : `Rosters of ${currentSeason ? currentSeason.name : "the current season"}, shared with the /Team command. Switch season to see other teams.`}</p></div>
              <div className="library-row-actions">
        {!isSeasons && selectedTeams.length > 0 && <button className="library-button" disabled={saving || otherSeasons.length === 0}
          title={otherSeasons.length === 0 ? "Create another season first" : undefined}
          onClick={() => { setError(""); setTransferResult(""); setTransferTo(otherSeasons[0]?.id ?? ""); setTransferring(true); }}><ArrowRightLeft size={16} />Transfer teams to another season</button>}
        <button className="library-button library-primary" onClick={create} disabled={!loaded || saving || (!isSeasons && !currentSeason)}><Plus size={16} />New {isSeasons ? "season" : "team"}</button>
      </div>
    </header>
    {loadError && <div role="alert" className="library-error">{loadError}<button className="library-button" onClick={() => void load()}>Retry</button></div>}
    {error && <p role="alert" className="library-error">{error}</p>}
    {!loaded ? <p role="status" className="library-empty">{loading ? "Loading management data..." : "Management data is unavailable."}</p> :
      records.length === 0 ? <div className="library-empty"><Users size={28} /><h2>No {kind} yet</h2><p>Create a {isSeasons ? "season and set it as current to start a new game" : "team to reuse its players and staff"}.</p></div> :
      <div className="library-table-scroll"><table className="library-table">
        <thead><tr>{!isSeasons && <th scope="col" className="w-8"><input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all teams" /></th>}<th scope="col">Name</th><th scope="col">{isSeasons ? "Dates" : "Roster"}</th><th scope="col" className="library-actions">Actions</th></tr></thead>
        <tbody>{records.map((record) => {
          const itemSeason = seasons.find((item) => item.id === record.id);
          const itemTeam = teams.find((item) => item.id === record.id);
          return <tr key={record.id}>
            {!isSeasons && <td><input type="checkbox" checked={selected.has(record.id)} onChange={() => toggleOne(record.id)} aria-label={`Select ${record.name}`} /></td>}            <th scope="row"><span className="library-name">{!isSeasons && itemTeam && <span className="library-team-color" style={{ backgroundColor: itemTeam.color }} />}
              {record.name}{!isSeasons && itemTeam?.code && <span className="library-badge">{itemTeam.code}</span>}{isSeasons && record.id === currentSeasonId && <span className="library-badge"><Star size={12} />Current</span>}</span></th>
            <td>{isSeasons ? `${itemSeason?.startDate || "Not set"} - ${itemSeason?.endDate || "Not set"}` : `${itemTeam?.players.length ?? 0} players / ${itemTeam?.staff.length ?? 0} staff`}</td>
            <td><div className="library-row-actions">
              {isSeasons && record.id !== currentSeasonId && <button className="library-button" disabled={saving} onClick={() => void run(() => saveSeasons(seasons, record.id))}>Set as current</button>}
              <button className="library-button" disabled={saving} aria-label={`Edit ${record.name}`} onClick={() => {
                setError("");
                if (isSeasons && itemSeason) setSeason(structuredClone(itemSeason));
                else if (itemTeam) setTeam(structuredClone(itemTeam));
              }}>Edit</button>
              <button className="delete-icon-button" disabled={saving} aria-label={`Delete ${record.name}`} title={`Delete ${record.name}`}
                onClick={() => { setError(""); setDeleting(record); }}><Trash2 size={16} aria-hidden="true" /></button>
            </div></td>
          </tr>;
        })}</tbody>
      </table></div>}
    {(season || team) && <Modal title={`${records.some((item) => item.id === (season ?? team)?.id) ? "Edit" : "New"} ${isSeasons ? "season" : "team"}`} onClose={closeEditor} busy={saving} wide={Boolean(team)}>
      <form className="command-dialog-form" onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          if (season) await saveSeasons([...seasons.filter((item) => item.id !== season.id), { ...season, name: season.name.trim() }], currentSeasonId);
          if (team) await saveTeams([...teams.filter((item) => item.id !== team.id), pruneTeam(team)]);
        }, closeEditor);
      }}>
        <fieldset disabled={saving} className="command-dialog-body">
          {error && <p role="alert" className="text-red-300">{error}</p>}
          {season && <>
            <Field label="Season name (required)"><input autoFocus required value={season.name} onChange={(e) => setSeason({ ...season, name: e.target.value })} /></Field>
            <div className="command-grid">
              <Field label="Start date (optional)"><input type="date" value={season.startDate} onChange={(e) => setSeason({ ...season, startDate: e.target.value })} /></Field>
              <Field label="End date (optional)"><input type="date" min={season.startDate || undefined} value={season.endDate} onChange={(e) => setSeason({ ...season, endDate: e.target.value })} /></Field>
            </div>
          </>}
          {team && <TeamEditor label="Team" team={team} update={setTeam} requiredName />}
        </fieldset>
        <footer className="command-dialog-footer"><button type="button" className="command-button" disabled={saving} onClick={closeEditor}>Cancel</button><button type="submit" className="command-button command-primary" disabled={saving}>{saving ? "Saving..." : "Save"}</button></footer>
      </form>
    </Modal>}
    {transferring && <Modal title="Transfer teams to another season"     busy={saving} onClose={closeTransfer}>
      <form className="command-dialog-form" onSubmit={(event) => { event.preventDefault(); if (!transferResult) void transfer(); }}>
        <div className="command-dialog-body">
              {!transferResult && <p>Copy {selectedTeams.length} selected team{selectedTeams.length === 1 ? "" : "s"} with their players and staff. The originals stay in {currentSeason?.name}.</p>}
          {!transferResult && <Field label="Destination season">
            <select autoFocus value={transferTo} onChange={(e) => setTransferTo(e.target.value)}>
              {otherSeasons.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </Field>}
          {transferResult && <p role="status">{transferResult}</p>}
          {error && <p role="alert" className="text-red-300">{error}</p>}
        </div>
        <footer className="command-dialog-footer">
          <button type="button" className="command-button" disabled={saving} onClick={closeTransfer}>{transferResult ? "Close" : "Cancel"}</button>
          {!transferResult && <button type="submit" className="command-button command-primary" disabled={saving || !transferTo}>{saving ? "Copying..." : "Copy teams"}</button>}
        </footer>
      </form>
    </Modal>}
    {deleting && <Modal title={`Delete ${isSeasons ? "season" : "team"}?`} busy={saving} onClose={() => { setDeleting(null); setError(""); }}>
      <div className="command-dialog-body">
        <p>Delete "{deleting.name}" from the library? Existing game snapshots are kept.</p>
        {isSeasons && deleting.id === currentSeasonId && <p className="text-amber-200">This is the current season. Set another season as current before creating more games.</p>}
        {error && <p role="alert" className="text-red-300">{error}</p>}
      </div>
      <footer className="command-dialog-footer">
        <button autoFocus className="command-button" disabled={saving} onClick={() => setDeleting(null)}>Cancel</button>
        <button className="command-button library-danger" disabled={saving} onClick={() => void run(
          () => isSeasons ? saveSeasons(seasons.filter((item) => item.id !== deleting.id), currentSeasonId === deleting.id ? null : currentSeasonId) : saveTeams(teams.filter((item) => item.id !== deleting.id)),
          () => setDeleting(null),
        )}>{saving ? "Deleting..." : "Delete"}</button>
      </footer>
    </Modal>}
  </main>;
}
