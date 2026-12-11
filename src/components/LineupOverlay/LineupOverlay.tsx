import React, { useLayoutEffect, useRef, useState } from "react";
import { Eye, EyeOff, Minus, Plus, RotateCcw } from "lucide-react";
import { LineupState, Side, TeamLineup } from "../../types/lineup";
import { useViewStore } from "../../stores/viewStore";
import { useDraggable } from "../../hooks/useDraggable";

// Spot centers in the court drawing (index 0 to 5 = P1 to P6)
const SPOTS: Record<Side, [number, number][]> = {
  left: [[99, 397], [330, 397], [330, 275], [330, 157], [99, 157], [72, 275]],
  right: [[702, 157], [471, 157], [471, 275], [471, 397], [702, 397], [729, 275]],
};
const LIBERO_SPOTS: Record<Side, [number, number][]> = {
  left: [[146, 513], [230, 513]],
  right: [[578, 513], [662, 513]],
};
const COLORS: Record<Side, { fill: string; stroke: string }> = {
  left: { fill: "#2563eb", stroke: "#1e3a8a" },
  right: { fill: "#dc2626", stroke: "#7f1d1d" },
};

const Spot: React.FC<{ x: number; y: number; n: number; side: Side; setter?: boolean }> = ({ x, y, n, side, setter }) => (
  <g>
    <circle cx={x} cy={y} r={33} fill={COLORS[side].fill} stroke={COLORS[side].stroke} strokeWidth={3} />
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      fill="#fff"
      fontSize={String(n).length > 2 ? 22 : 28}
      fontWeight={600}
    >
      {n}
    </text>
    {setter && (
      <g>
        <circle cx={x + 26} cy={y - 26} r={14} fill="#fbbf24" stroke="#78350f" strokeWidth={2} />
        <text x={x + 26} y={y - 26} textAnchor="middle" dominantBaseline="central" fill="#451a03" fontSize={17} fontWeight={700}>
          S
        </text>
      </g>
    )}
  </g>
);

const Team: React.FC<{ side: Side; team: TeamLineup | null }> = ({ side, team }) => {
  if (!team) return null;
  return (
    <>
      {team.positions.map((p, i) => (
        <Spot key={`p${i}`} x={SPOTS[side][i][0]} y={SPOTS[side][i][1]} n={p.n} side={side} setter={p.s} />
      ))}
      {team.liberos.slice(0, 2).map((n, i) => (
        <Spot key={`l${i}`} x={LIBERO_SPOTS[side][i][0]} y={LIBERO_SPOTS[side][i][1]} n={n} side={side} />
      ))}
    </>
  );
};

const Ball: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <title>Serving</title>
    <circle r={14} fill="#fff" stroke="#111" strokeWidth={2.5} />
    <path d="M-13 -4 Q0 -11 13 -4 M-13 4 Q0 11 13 4 M-4 -13 Q-11 0 -4 13" fill="none" stroke="#111" strokeWidth={2} />
  </g>
);

const dotted = { stroke: "#fff", strokeWidth: 6, strokeLinecap: "round" as const, strokeDasharray: "1 15" };
const overlayButton = "flex items-center justify-center min-w-6 h-6 rounded text-white hover:bg-white/20 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-400 [@media(pointer:coarse)]:min-w-11 [@media(pointer:coarse)]:h-11";

const LineupOverlay: React.FC<{ state: LineupState }> = ({ state }) => {
  const visible = useViewStore((s) => s.lineupVisible);
  const toggle = useViewStore((s) => s.toggleLineup);
  const overlayRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const drag = useDraggable(overlayRef, "parent");
  const [size, setSize] = useState(100);
  const [available, setAvailable] = useState({ width: 0, height: 0, toolbarHeight: 28 });

  useLayoutEffect(() => {
    const parent = overlayRef.current?.parentElement;
    const toolbar = toolbarRef.current;
    if (!parent || !toolbar) return;
    const measure = () => setAvailable((previous) => {
      const next = { width: parent.clientWidth, height: parent.clientHeight, toolbarHeight: toolbar.offsetHeight };
      return next.width === previous.width && next.height === previous.height && next.toolbarHeight === previous.toolbarHeight ? previous : next;
    });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, []);

  const defaultWidth = Math.min(380, Math.max(185, available.width * 0.32));
  const width = Math.min(
    Math.max(140, defaultWidth * size / 100),
    Math.max(0, available.width - 16),
    Math.max(0, (available.height - 16 - available.toolbarHeight) * 851 / 553),
  );

  return (
    <div
      ref={overlayRef}
      role="region"
      aria-label="Court overlay"
      tabIndex={0}
      onKeyDown={drag.onKeyDown}
      title="Drag to move; focus the court and use arrow keys to move 10px, Shift + arrows for 1px"
      {...drag.pointerHandlers}
      style={{ ...drag.style, width: visible ? available.width ? width : "clamp(140px, 32%, 380px)" : undefined }}
      className={`absolute bottom-2 right-2 opacity-60 hover:opacity-100 focus-within:opacity-100 transition-opacity touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-400 ${drag.dragging ? "cursor-grabbing" : "cursor-move"}`}
    >
      <div ref={toolbarRef} className="flex flex-wrap items-center justify-end gap-0.5 p-0.5 rounded-t bg-black/70">
        {visible && <>
          <button type="button" className={overlayButton} aria-label="Shrink court overlay" title="Smaller court"
            disabled={size <= 40} onClick={() => setSize((value) => Math.max(40, value - 10))}><Minus size={14} /></button>
          <button type="button" className={overlayButton} aria-label="Enlarge court overlay" title="Larger court"
            disabled={size >= 150} onClick={() => setSize((value) => Math.min(150, value + 10))}><Plus size={14} /></button>
          <button type="button" className={overlayButton} aria-label="Reset court overlay" title="Reset size and position"
            onClick={() => { setSize(100); drag.reset(); }}><RotateCcw size={14} /></button>
        </>}
        <button type="button" onClick={toggle}
          title={visible ? "Hide lineup" : "Show lineup"} aria-label={visible ? "Hide lineup" : "Show lineup"}
          className={overlayButton}>{visible ? <EyeOff size={14} /> : <Eye size={14} />}</button>
      </div>
      {visible && (
        <svg viewBox="-22 0 851 553" className="w-full h-auto rounded-b block" role="img" aria-label="Players on court">
          <rect x={-22} width={851} height={553} fill="#1cb5da" />
          <rect x={25} y={90} width={760} height={378} fill="#f5a07f" stroke="#fff" strokeWidth={5} />
          <line x1={279} y1={90} x2={279} y2={468} stroke="#fff" strokeWidth={5} />
          <line x1={529} y1={90} x2={529} y2={468} stroke="#fff" strokeWidth={5} />
          <line x1={279} y1={10} x2={279} y2={78} {...dotted} />
          <line x1={279} y1={480} x2={279} y2={548} {...dotted} />
          <line x1={529} y1={10} x2={529} y2={78} {...dotted} />
          <line x1={529} y1={480} x2={529} y2={548} {...dotted} />
          <line x1={407} y1={55} x2={407} y2={512} stroke="#111" strokeWidth={4} />
          <Team side="left" team={state.left} />
          <Team side="right" team={state.right} />
          {state.serving && <Ball x={state.serving === "left" ? 2 : 805} y={state.serving === "left" ? 432 : 126} />}
        </svg>
      )}
    </div>
  );
};

export default LineupOverlay;
