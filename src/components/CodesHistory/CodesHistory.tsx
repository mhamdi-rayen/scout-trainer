import React, { useState } from "react";
import { useScoutingStore } from "../../stores/scoutingStore";
import { RallyDisplayData } from "../../types/rally";
import { ScoutEvent } from "../../types/lineup";
import { useScouting } from "../../hooks/useScouting";
import { formatTime } from "../../utils/rallies";

interface CodesHistoryProps {
  onRallyClick?: (rally: RallyDisplayData) => void;
  onSeekTo?: (time: number) => void;
  /** Manual games have no video time, only the order of the codes. */
  showTimes?: boolean;
}

const CodesHistory: React.FC<CodesHistoryProps> = ({ onRallyClick, onSeekTo, showTimes = true }) => {
  const rallies = useScoutingStore((state) => state.rallies);
  const events = useScoutingStore((state) => state.events);
  const setCurrentCode = useScoutingStore((state) => state.setCurrentCode);
  const setRallyStartTimestamp = useScoutingStore((state) => state.setRallyStartTimestamp);
  const setEditingEventId = useScoutingStore((state) => state.setEditingEventId);
  const { toggleSetEnd, removeRally, removeEvent } = useScouting();
  const [contextMenu, setContextMenu] = useState<{ rally: RallyDisplayData; x: number; y: number } | null>(null);
  const [eventMenu, setEventMenu] = useState<{ event: ScoutEvent; x: number; y: number } | null>(null);

  const handleRallyClick = (rally: RallyDisplayData) => {
    const timeMatch = rally.start.match(/(\d+):(\d+):(\d+)\.(\d+)/);
    if (timeMatch) {
      const hours = parseInt(timeMatch[1]);
      const minutes = parseInt(timeMatch[2]);
      const seconds = parseInt(timeMatch[3]);
      const millis = parseInt(timeMatch[4]);
      const totalSeconds = hours * 3600 + minutes * 60 + seconds + millis / 1000;
      
      onSeekTo?.(totalSeconds);
      onRallyClick?.(rally);
    }
  };

  const handleRightClick = (e: React.MouseEvent, rally: RallyDisplayData) => {
    e.preventDefault();
    setContextMenu({ rally, x: e.clientX, y: e.clientY });
  };

  const renderRally = (rally: RallyDisplayData, index: number, leftScored: boolean) => (
    <div
      key={`${rally.start}-${index}`}
      onClick={() => handleRallyClick(rally)}
      onContextMenu={(e) => handleRightClick(e, rally)}
      className="p-3 hover:bg-zinc-800 cursor-pointer transition-colors border-b border-zinc-700 group"
      style={{ pointerEvents: "auto" }}
    >
      <div className="flex justify-between items-start mb-1">
        <div className="font-semibold text-zinc-200 text-sm">
          Rally {index + 1}
        </div>
        <div className="text-xs text-zinc-400 flex items-center gap-2">
          {rally.set_end && (
            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold">
              Set End
            </span>
          )}
          Set {rally.set}
        </div>
      </div>

      {showTimes && <div className="text-xs text-zinc-400 mb-2">
        {rally.start.split(".")[0]} - {rally.end.split(".")[0]}
      </div>}

      <div className="flex justify-between items-center">
        <code className="text-sm font-mono text-green-400 bg-black px-2 py-1 rounded min-w-0">
          {(rally.code.match(/.{1,30}/g) ?? []).map((chunk, i) => (
            <div key={i}>{chunk}</div>
          ))}
        </code>
        <div className="text-sm font-semibold">
          <span className={leftScored ? "text-blue-400" : "text-zinc-200"}>
            {rally.left_score}
          </span>
          <span className="text-zinc-500 mx-1">-</span>
          <span className={leftScored ? "text-zinc-200" : "text-red-400"}>
            {rally.right_score}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="bg-zinc-900 border-l border-zinc-700 h-full flex flex-col">
      {/* Header */}
      <div className="h-[35px] border-b border-zinc-700 px-4 flex items-center bg-zinc-800">
        <h3 className="text-sm font-semibold text-zinc-300">Codes History</h3>
      </div>

      {/* Rallies List */}
      <div className="flex-1 overflow-y-auto">
        {rallies.length === 0 && events.length === 0 ? (
          <div className="p-4 text-center text-zinc-500 text-sm">No rallies recorded yet</div>
        ) : (
          <div className="divide-y divide-zinc-700">
            {[
              ...rallies.map((rally, index) => {
                const prev = rallies[index - 1];
                const prevLeft = prev && prev.set === rally.set ? prev.left_score : 0;
                return { kind: "rally" as const, time: rally.end_sec, order: 0, rally, index, leftScored: rally.left_score > prevLeft };
              }),
              ...events.map((event, index) => ({ kind: "event" as const, time: event.time, order: 1, event, index })),
            ]
              .sort((a, b) => a.time - b.time || a.order - b.order || a.index - b.index)
              .reverse()
              .map((item) =>
                item.kind === "event" ? (
                  <div
                    key={`event-${item.event.id}`}
                    onClick={() => onSeekTo?.(item.event.time)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setEventMenu({ event: item.event, x: e.clientX, y: e.clientY });
                    }}
                    className="p-3 hover:bg-zinc-800 cursor-pointer transition-colors border-b border-zinc-700"
                  >
                    <div className="flex justify-between items-center mb-1 text-xs">
                      <span className="font-semibold text-zinc-300 capitalize">{item.event.type}</span>
                      <span className="text-zinc-400">
                        {item.event.type === "serve" ? item.event.side : `${item.event.side} team`}
                        {showTimes && <>{" · "}{formatTime(item.event.time).split(".")[0]}</>}
                      </span>
                    </div>
                    <code
                      className={`block text-sm font-mono bg-black px-2 py-1 rounded break-words ${
                        item.event.side === "left" ? "text-blue-400" : "text-red-400"
                      }`}
                    >
                      {item.event.code}
                    </code>
                  </div>
                ) : (
                  renderRally(item.rally, item.index, item.leftScored)
                )
              )}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-zinc-700 py-1.5 text-center text-[11px] text-zinc-500">
        Created with <span className="text-red-500">♥</span> by Rayen Mhamdi
      </div>

      {eventMenu && (
        <div
          className="fixed bg-zinc-700 border border-zinc-600 rounded shadow-lg z-50 py-1 min-w-48"
          style={{ top: eventMenu.y, left: eventMenu.x }}
          onMouseLeave={() => setEventMenu(null)}
        >
          <button
            onClick={() => {
              const { event } = eventMenu;
              setCurrentCode(event.code);
              setRallyStartTimestamp(event.time);
              setEditingEventId(event.id);
              setEventMenu(null);
            }}
            className="w-full text-left px-4 py-2 hover:bg-zinc-600 text-sm text-zinc-200 transition-colors"
          >
            Edit (press Left / Right PT to save)
          </button>
          <button
            onClick={() => {
              removeEvent(eventMenu.event.id);
              setEventMenu(null);
            }}
            className="w-full text-left px-4 py-2 hover:bg-zinc-600 text-sm text-red-300 transition-colors"
          >
            Remove {eventMenu.event.type}
          </button>
        </div>
      )}

      {/* Context Menu */}
      {contextMenu && (
        <div
          className="fixed bg-zinc-700 border border-zinc-600 rounded shadow-lg z-50 py-1 min-w-48"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onMouseLeave={() => setContextMenu(null)}
        >
          <button
            onClick={() => {
              toggleSetEnd(contextMenu.rally.id);
              setContextMenu(null);
            }}
            className="w-full text-left px-4 py-2 hover:bg-zinc-600 text-sm text-zinc-200 transition-colors"
          >
            {contextMenu.rally.set_end ? "Unmark as End of Set" : "Mark as End of Set"}
          </button>
          <button
            onClick={() => {
              removeRally(contextMenu.rally.id);
              setContextMenu(null);
            }}
            className="w-full text-left px-4 py-2 hover:bg-zinc-600 text-sm text-red-300 transition-colors"
          >
            Remove rally
          </button>
        </div>
      )}
    </div>
  );
};

export default CodesHistory;
