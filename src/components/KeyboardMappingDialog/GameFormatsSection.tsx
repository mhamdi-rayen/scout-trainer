import React, { useState } from "react";
import { Lock, Plus, Trash2 } from "lucide-react";
import { useSettingsStore } from "../../stores/settingsStore";
import { describeFormat, GameFormat, OFFICIAL_FORMAT } from "../../types/gameFormat";
import { Field } from "../FormFields/FormFields";

interface Draft { name: string; sets: string; points: string; deciding: string; diff: string; toWin: string }

const EMPTY: Draft = { name: "", sets: "3", points: "25", deciding: "15", diff: "2", toWin: "2" };

const GameFormatsSection: React.FC = () => {
  const formats = useSettingsStore((state) => state.keyboardConfig.gameFormats) ?? [];
  const setGameFormats = useSettingsStore((state) => state.setGameFormats);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [open, setOpen] = useState(false);

  const num = (value: string) => Math.max(0, Math.floor(Number(value) || 0));
  const sets = num(draft.sets);
  const toWin = num(draft.toWin);
  const name = draft.name.trim();
  const error = !name ? "Give the format a name."
    : [OFFICIAL_FORMAT, ...formats].some((format) => format.name.toLowerCase() === name.toLowerCase()) ? "A format with this name already exists."
    : sets < 1 || num(draft.points) < 1 || num(draft.deciding) < 1 || num(draft.diff) < 1 ? "Sets, points and difference must be at least 1."
    : toWin < 1 || toWin > sets ? "Sets to win must be between 1 and the number of sets."
    : "";

  const add = () => {
    if (error) return;
    const format: GameFormat = {
      id: `format-${Date.now().toString(36)}`, name, sets, pointsPerSet: num(draft.points),
      decidingSetPoints: num(draft.deciding), minDifference: num(draft.diff), setsToWin: toWin,
    };
    setGameFormats([...formats, format]);
    setDraft(EMPTY);
    setOpen(false);
  };

  const set = (key: keyof Draft) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setDraft((current) => ({ ...current, [key]: event.target.value }));

  return <section className="command-section" aria-labelledby="settings-formats">
    <h3 id="settings-formats">Game formats</h3>
    <div className="command-row">
      <span><strong>{OFFICIAL_FORMAT.name}</strong><br /><span className="command-muted">{describeFormat(OFFICIAL_FORMAT)}</span></span>
      <span className="delete-icon-button" role="img" aria-label="Built in, cannot be changed" title="Built in, cannot be changed"><Lock size={16} aria-hidden="true" /></span>
    </div>
    {formats.map((format) => <div key={format.id} className="command-row">
      <span><strong>{format.name}</strong><br /><span className="command-muted">{describeFormat(format)}</span></span>
      <button type="button" className="delete-icon-button" aria-label={`Delete format ${format.name}`} title={`Delete format ${format.name}`}
        onClick={() => setGameFormats(formats.filter((item) => item.id !== format.id))}><Trash2 size={16} aria-hidden="true" /></button>
    </div>)}
    {open ? <div className="command-stack">
      <Field label="Name"><input value={draft.name} onChange={set("name")} maxLength={40} /></Field>
      <div className="command-grid">
        <Field label="Number of sets"><input type="number" min={1} value={draft.sets} onChange={set("sets")} /></Field>
        <Field label="Sets to win the game"><input type="number" min={1} value={draft.toWin} onChange={set("toWin")} /></Field>
        <Field label="Points to win a set"><input type="number" min={1} value={draft.points} onChange={set("points")} /></Field>
        <Field label="Points in the last set"><input type="number" min={1} value={draft.deciding} onChange={set("deciding")} /></Field>
        <Field label="Point difference"><input type="number" min={1} value={draft.diff} onChange={set("diff")} /></Field>
      </div>
      {error && draft.name && <p role="alert" className="command-muted">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="command-button command-accent" disabled={!!error} onClick={add}>Add format</button>
        <button type="button" className="command-button" onClick={() => { setOpen(false); setDraft(EMPTY); }}>Cancel</button>
      </div>
    </div> : <button type="button" className="command-button flex items-center gap-2" onClick={() => setOpen(true)}><Plus size={14} />New format</button>}
    <p className="command-muted">A game keeps the format it was created with, so editing or deleting a format never changes existing games.</p>
  </section>;
};

export default GameFormatsSection;
