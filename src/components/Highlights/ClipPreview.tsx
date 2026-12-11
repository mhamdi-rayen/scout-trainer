import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { AlertTriangle, Pause, Play, RotateCcw } from "lucide-react";
import { HighlightClip, clipRange } from "../../types/highlights";
import { overlayDataUrl } from "../../utils/overlay";

interface ClipPreviewProps {
  clip: HighlightClip | null;
  videoPath?: string;
  /** Start of this file on the game's combined timeline, for games made of several videos. */
  timeOffset?: number;
  videoFound: boolean;
  /** Incremented to start playing the current clip from its beginning (used by "Play reel"). */
  playToken: number;
  onClipEnd: () => void;
  onLocate: () => void;
  onUserPause: () => void;
}

const SPEEDS = [0.25, 0.5, 1];

const formatClock = (seconds: number) => {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toFixed(1).padStart(4, "0")}`;
};

const isTypingTarget = (target: EventTarget | null) => {
  const el = target as HTMLElement | null;
  return !!el && (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(el.tagName) || el.isContentEditable);
};

const ClipPreview: React.FC<ClipPreviewProps> = ({
  clip,
  videoPath,
  timeOffset = 0,
  videoFound,
  playToken,
  onClipEnd,
  onLocate,
  onUserPause,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef<{ start: number; play: boolean } | null>(null);
  const lastTokenRef = useRef(playToken);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [rate, setRate] = useState(1);

  const range = useMemo(() => {
    if (!clip) return null;
    const full = clipRange(clip);
    return { start: Math.max(0, full.start - timeOffset), end: Math.max(0, full.end - timeOffset) };
  }, [clip, timeOffset]);
  const src = videoPath && videoFound ? convertFileSrc(videoPath) : "";
  const overlayUrl = useMemo(() => (clip ? overlayDataUrl(clip) : null), [clip]);

  // Keep a 16:9 frame that fits the panel, like the exported video
  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const w = Math.min(width, (height * 16) / 9);
      setBox({ width: w, height: (w * 9) / 16 });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const applySeek = (start: number, play: boolean) => {
    const video = videoRef.current;
    if (!video) return;
    if (video.readyState < 1) {
      pendingRef.current = { start, play };
      return;
    }
    video.currentTime = start;
    setTime(start);
    if (play) video.play().catch(console.error);
    else video.pause();
  };

  useEffect(() => {
    if (!range || !src) return;
    const autoPlay = playToken !== lastTokenRef.current;
    lastTokenRef.current = playToken;
    applySeek(range.start, autoPlay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip?.id, range?.start, range?.end, src, playToken]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = rate;
  }, [rate, src]);

  // Stop exactly at the clip end (timeupdate alone is too coarse)
  useEffect(() => {
    if (!playing || !range) return;
    let frame = 0;
    const tick = () => {
      const video = videoRef.current;
      if (video) {
        setTime(video.currentTime);
        if (video.currentTime >= range.end) {
          video.pause();
          video.currentTime = range.end;
          onClipEnd();
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, range?.end, onClipEnd]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video || !range) return;
    if (video.paused) {
      if (video.currentTime >= range.end - 0.05 || video.currentTime < range.start) {
        video.currentTime = range.start;
      }
      video.play().catch(console.error);
    } else {
      video.pause();
      onUserPause();
    }
  };

  const restart = () => {
    if (range) applySeek(range.start, true);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || isTypingTarget(e.target)) return;
      e.preventDefault();
      togglePlay();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const length = range ? range.end - range.start : 0;
  const elapsed = range ? Math.min(Math.max(time - range.start, 0), length) : 0;

  return (
    <div className="flex flex-col h-full min-h-0">
      <div ref={frameRef} className="flex-1 min-h-0 flex items-center justify-center">
        <div className="relative bg-black rounded overflow-hidden" style={{ width: box.width, height: box.height }}>
          {src && (
            <video
              ref={videoRef}
              src={src}
              className="absolute inset-0 w-full h-full object-contain"
              onClick={togglePlay}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onLoadedMetadata={() => {
                const pending = pendingRef.current;
                pendingRef.current = null;
                if (pending) applySeek(pending.start, pending.play);
                if (videoRef.current) videoRef.current.playbackRate = rate;
              }}
            />
          )}
          {src && overlayUrl && (
            <img src={overlayUrl} alt="" className="absolute inset-0 w-full h-full pointer-events-none" draggable={false} />
          )}
          {!clip ? (
            <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-zinc-400">
              Add rallies from the library, then select a clip to preview it.
            </div>
          ) : (
            !src && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <AlertTriangle className="text-amber-400" />
                <p className="text-sm text-zinc-300">The video of {clip.gameName} was not found.</p>
                <button
                  onClick={onLocate}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded transition-colors"
                >
                  Locate video...
                </button>
              </div>
            )
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 pt-3">
        <button
          onClick={togglePlay}
          disabled={!src || !clip}
          aria-label={playing ? "Pause" : "Play"}
          title="Play / pause (Space)"
          className="p-2 rounded bg-zinc-700 hover:bg-zinc-600 disabled:opacity-40 text-white transition-colors"
        >
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button
          onClick={restart}
          disabled={!src || !clip}
          aria-label="Replay clip"
          title="Replay clip"
          className="p-2 rounded bg-zinc-700 hover:bg-zinc-600 disabled:opacity-40 text-white transition-colors"
        >
          <RotateCcw size={16} />
        </button>
        <input
          type="range"
          min={0}
          max={length || 1}
          step={0.05}
          value={elapsed}
          disabled={!src || !clip}
          aria-label="Position in clip"
          onChange={(e) => {
            if (videoRef.current && range) {
              videoRef.current.currentTime = range.start + Number(e.target.value);
              setTime(videoRef.current.currentTime);
            }
          }}
          className="flex-1 accent-blue-500"
        />
        <span className="text-xs tabular-nums text-zinc-300 w-24 text-right">
          {formatClock(elapsed)} / {formatClock(length)}
        </span>
        <div className="flex gap-1" role="group" aria-label="Playback speed">
          {SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => setRate(s)}
              aria-pressed={rate === s}
              className={`px-2 py-1 text-xs rounded transition-colors ${
                rate === s ? "bg-blue-600 text-white" : "bg-zinc-700 text-zinc-300 hover:bg-zinc-600"
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ClipPreview;
