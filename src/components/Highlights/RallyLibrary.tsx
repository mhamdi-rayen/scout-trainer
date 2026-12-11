import React, { useMemo, useState } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronRight, Plus, Search } from "lucide-react";
import { LibraryGame, clipKey } from "../../types/highlights";
import { RallyDisplayData } from "../../types/rally";

export interface LibrarySelection {
  entry: LibraryGame;
  rally: RallyDisplayData;
  rallyNumber: number;
}

interface RallyLibraryProps {
  library: LibraryGame[];
  loading: boolean;
  inReel: Set<string>;
  onAdd: (items: LibrarySelection[]) => void;
  onLocate: (gamePath: string) => void;
}

const selectClass =
  "px-2 py-1 bg-zinc-900 border border-zinc-600 rounded text-sm text-white focus:outline-none focus:border-[#3d4a5c] focus:bg-[#3d4a5c]";

const RallyLibrary: React.FC<RallyLibraryProps> = ({ library, loading, inReel, onAdd, onLocate }) => {
  const [gameFilter, setGameFilter] = useState("all");
  const [setFilter, setSetFilter] = useState("all");
  const [pointFilter, setPointFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const maxSet = useMemo(
    () => Math.max(1, ...library.flatMap((l) => l.rallies.map((r) => r.set))),
    [library]
  );

  const filtering = search.trim() !== "" || setFilter !== "all" || pointFilter !== "all";

  const groups = useMemo(() => {
    const query = search.trim().toLowerCase();
    return library
      .filter((l) => gameFilter === "all" || l.game.path === gameFilter)
      .map((entry) => ({
        entry,
        rallies: entry.rallies
          .map((rally, index) => ({ rally, rallyNumber: index + 1 }))
          .filter(({ rally }) => setFilter === "all" || rally.set === Number(setFilter))
          .filter(({ rally }) => pointFilter === "all" || rally.point === pointFilter)
          .filter(({ rally }) => !query || rally.code.toLowerCase().includes(query)),
      }))
      .filter((g) => g.rallies.length > 0 || !filtering);
  }, [library, gameFilter, setFilter, pointFilter, search, filtering]);

  const toggleIn = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, key: string) =>
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const addSelected = () => {
    const items: LibrarySelection[] = [];
    for (const g of groups) {
      for (const r of g.rallies) {
        if (selected.has(clipKey(g.entry.game.path, r.rally.id))) {
          items.push({ entry: g.entry, rally: r.rally, rallyNumber: r.rallyNumber });
        }
      }
    }
    onAdd(items);
    setSelected(new Set());
  };

  return (
    <div className="flex flex-col min-h-0 h-full">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">Rally library</h2>

      <div className="space-y-2 mb-2">
        <select
          value={gameFilter}
          onChange={(e) => setGameFilter(e.target.value)}
          className={`${selectClass} w-full`}
          aria-label="Filter by game"
        >
          <option value="all">All games</option>
          {library.map((l) => (
            <option key={l.game.path} value={l.game.path}>
              {l.game.name}
            </option>
          ))}
        </select>
        <div className="relative">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search codes, e.g. S#"
            aria-label="Search codes"
            className="w-full pl-7 pr-2 py-1 bg-zinc-900 border border-zinc-600 rounded text-sm text-white placeholder-zinc-500 font-mono focus:outline-none focus:border-[#3d4a5c] focus:bg-[#3d4a5c]"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={setFilter}
            onChange={(e) => setSetFilter(e.target.value)}
            className={`${selectClass} flex-1 min-w-0`}
            aria-label="Filter by set"
          >
            <option value="all">All sets</option>
            {Array.from({ length: maxSet }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                Set {i + 1}
              </option>
            ))}
          </select>
          <select
            value={pointFilter}
            onChange={(e) => setPointFilter(e.target.value)}
            className={`${selectClass} flex-1 min-w-0`}
            aria-label="Filter by point"
          >
            <option value="all">All points</option>
            <option value="left">Left point</option>
            <option value="right">Right point</option>
          </select>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto -mx-1 px-1">
        {loading ? (
          <p className="text-sm text-zinc-400 py-6 text-center">Loading games...</p>
        ) : library.length === 0 ? (
          <p className="text-sm text-zinc-400 py-6 text-center">No games yet. Scout a game first.</p>
        ) : groups.length === 0 ? (
          <p className="text-sm text-zinc-400 py-6 text-center">No rallies match the filters</p>
        ) : (
          groups.map(({ entry, rallies }) => {
            const path = entry.game.path;
            const isCollapsed = collapsed.has(path);
            return (
              <div key={path} className="mb-1">
                <div className="flex items-center gap-1 py-1">
                  <button
                    onClick={() => toggleIn(setCollapsed, path)}
                    aria-expanded={!isCollapsed}
                    className="flex-1 min-w-0 flex items-center gap-1 text-left text-sm font-semibold text-zinc-200 hover:text-white"
                  >
                    {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                    <span className="truncate">{entry.game.name}</span>
                    <span className="text-xs font-normal text-zinc-500 shrink-0">({rallies.length})</span>
                  </button>
                  {!entry.game.video_found && (
                    <button
                      onClick={() => onLocate(path)}
                      title="The video of this game was not found. Click to locate it."
                      className="shrink-0 flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200 px-1.5 py-0.5 rounded bg-amber-500/10"
                    >
                      <AlertTriangle size={12} /> Locate video
                    </button>
                  )}
                </div>
                {entry.error && <p className="text-xs text-red-300 pl-5">{entry.error}</p>}
                {!isCollapsed && rallies.length === 0 && !entry.error && (
                  <p className="text-xs text-zinc-500 pl-5 py-1">No rallies scouted</p>
                )}
                {!isCollapsed &&
                  rallies.map(({ rally, rallyNumber }) => {
                    const key = clipKey(path, rally.id);
                    const added = inReel.has(key);
                    return (
                      <div
                        key={key}
                        onDoubleClick={() => onAdd([{ entry, rally, rallyNumber }])}
                        title="Double-click to add to the reel"
                        className="group flex items-center gap-2 pl-4 pr-1 py-1 rounded hover:bg-zinc-800 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={selected.has(key)}
                          onChange={() => toggleIn(setSelected, key)}
                          aria-label={`Select rally ${rallyNumber} of ${entry.game.name}`}
                          className="accent-blue-500"
                        />
                        <span className="text-zinc-500 w-7 shrink-0">#{rallyNumber}</span>
                        <code className="flex-1 min-w-0 truncate font-mono text-green-400" title={rally.code}>
                          {rally.code || "—"}
                        </code>
                        <span className="shrink-0 tabular-nums">
                          <span className={rally.point === "left" ? "text-blue-400" : "text-zinc-300"}>
                            {rally.left_score}
                          </span>
                          <span className="text-zinc-500">-</span>
                          <span className={rally.point === "right" ? "text-red-400" : "text-zinc-300"}>
                            {rally.right_score}
                          </span>
                        </span>
                        <span className="shrink-0 text-zinc-500 w-6">S{rally.set}</span>
                        {added ? (
                          <Check size={14} className="shrink-0 text-blue-400" aria-label="In the reel" />
                        ) : (
                          <button
                            onClick={() => onAdd([{ entry, rally, rallyNumber }])}
                            title="Add to the reel"
                            aria-label={`Add rally ${rallyNumber} to the reel`}
                            className="shrink-0 text-zinc-400 hover:text-white opacity-0 group-hover:opacity-100 focus:opacity-100"
                          >
                            <Plus size={14} />
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>
            );
          })
        )}
      </div>

      <button
        onClick={addSelected}
        disabled={selected.size === 0}
        className="mt-2 w-full px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 disabled:text-zinc-400 text-white text-sm font-medium rounded transition-colors flex items-center justify-center gap-1"
      >
        <Plus size={16} /> Add selected{selected.size > 0 ? ` (${selected.size})` : ""}
      </button>
    </div>
  );
};

export default RallyLibrary;
