import React, { forwardRef, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { useVideo } from "../../hooks/useVideo";
import { useSettingsStore } from "../../stores/settingsStore";
import { useViewStore } from "../../stores/viewStore";
import { Play, Pause, Maximize, Minimize } from "lucide-react";

interface VideoPlayerProps {
  videoPath?: string;
  /** Ordered files that play as one video; lengths in seconds, same order. */
  videos?: string[];
  durations?: number[];
  onTimeUpdate?: (time: number) => void;
  overlay?: React.ReactNode;
}

export interface PlayerHandle {
  seek: (time: number) => void;
  pause: () => void;
}

const PLAYBACK_SPEEDS = [0.1, 0.25, 0.5, 0.75, 1.0];

const VideoPlayer = forwardRef<PlayerHandle, VideoPlayerProps>(
  ({ videoPath, videos, durations, onTimeUpdate, overlay }, forwardedRef) => {
    const { videoRef, play, pause, setPlaybackRate } = useVideo();
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [playbackRate, setPlaybackRateState] = useState(1.0);
    const [playing, setPlaying] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(!!document.fullscreenElement);
    const [index, setIndex] = useState(0);
    const pendingRef = React.useRef<{ time: number; play: boolean } | null>(null);
    const containerRef = React.useRef<HTMLDivElement>(null);
    const keyboardConfig = useSettingsStore((state) => state.keyboardConfig);

    const list = React.useMemo(() => (videos?.length ? videos : videoPath ? [videoPath] : []), [videos, videoPath]);
    const lengths = durations && durations.length === list.length ? durations : undefined;
    const offsetOf = (i: number) => (lengths ? lengths.slice(0, i).reduce((sum, value) => sum + value, 0) : 0);
    const total = lengths ? lengths.reduce((sum, value) => sum + value, 0) : duration;
    const currentPath = list[index];
    const videoSrc = currentPath ? convertFileSrc(currentPath) : "";

    React.useEffect(() => {
      setPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setIndex(0);
      pendingRef.current = null;
    }, [list]);

    // Seeks on the combined timeline, switching file when the time falls in another one
    const seekGlobal = (time: number, autoplay = false) => {
      let target = 0;
      let local = Math.max(0, time);
      if (lengths) {
        while (target < list.length - 1 && local >= lengths[target]) { local -= lengths[target]; target++; }
      }
      setCurrentTime(offsetOf(target) + local);
      if (target === index) {
        if (videoRef.current) videoRef.current.currentTime = local;
        if (autoplay) void videoRef.current?.play();
      } else {
        pendingRef.current = { time: local, play: autoplay || playing };
        setIndex(target);
      }
    };

    React.useImperativeHandle(forwardedRef, () => ({
      seek: (time: number) => seekGlobal(time),
      pause: () => videoRef.current?.pause(),
    }));

    const handlePlayPause = () => {
      if (playing) {
        pause();
        setPlaying(false);
      } else {
        play();
        setPlaying(true);
      }
    };

    // Ctrl+Space toggles play/pause (plain Space is a valid character in codes)
    React.useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        if (useViewStore.getState().view !== "scouting" || e.defaultPrevented || document.querySelector("dialog[open]")) return;
        if (e.code !== "Space" || !e.ctrlKey || !videoPath) return;
        e.preventDefault();
        const video = videoRef.current;
        if (!video) return;
        if (video.paused) {
          video.play();
        } else {
          video.pause();
        }
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }, [videoPath, videoRef]);

    const handleSeek = (time: number) => seekGlobal(time);

    const handlePlaybackRateChange = (rate: number) => {
      setPlaybackRate(rate);
      setPlaybackRateState(rate);
    };

    const handleTimeUpdate = () => {
      if (videoRef.current) {
        const time = offsetOf(index) + videoRef.current.currentTime;
        setCurrentTime(time);
        onTimeUpdate?.(time);
      }
    };

    const handleLoadedMetadata = () => {
      const video = videoRef.current;
      if (!video) return;
      setDuration(video.duration);
      video.playbackRate = playbackRate;
      const pending = pendingRef.current;
      if (pending) {
        pendingRef.current = null;
        video.currentTime = pending.time;
        if (pending.play) void video.play();
      }
    };

    const handleEnded = () => {
      if (index < list.length - 1) {
        pendingRef.current = { time: 0, play: true };
        setIndex(index + 1);
      } else {
        setPlaying(false);
      }
    };

    const handleError = (e: React.SyntheticEvent<HTMLVideoElement>) => {
      const video = e.currentTarget;
      console.error("Video error details:", {
        code: video.error?.code,
        message: video.error?.message,
        src: videoSrc,
        originalPath: videoPath,
        videoReadyState: video.readyState,
        videoNetworkState: video.networkState,
      });
    };

    const formatTime = (seconds: number): string => {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      const secs = Math.floor(seconds % 60);

      return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    };

    React.useEffect(() => {
      const sync = () => setIsFullscreen(!!document.fullscreenElement);
      document.addEventListener("fullscreenchange", sync);
      return () => document.removeEventListener("fullscreenchange", sync);
    }, []);

    const handleFullscreen = () => {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        const root = containerRef.current?.closest("[data-fullscreen-root]") ?? containerRef.current;
        root?.requestFullscreen();
      }
    };

    const jumpBy = (delta: number) => {
      if (!videoRef.current) return;
      const max = total > 0 ? total : Infinity;
      handleSeek(Math.min(Math.max(currentTime + delta, 0), max));
    };

    const small = keyboardConfig.jumpSmallSeconds ?? 5;
    const large = keyboardConfig.jumpLargeSeconds ?? 30;
    const jumpButtons = [
      { label: "<<", delta: -large, shortcut: "Ctrl+←", mod: "ctrl", code: "ArrowLeft" },
      { label: "<", delta: -small, shortcut: "Shift+←", mod: "shift", code: "ArrowLeft" },
      { label: ">", delta: small, shortcut: "Shift+→", mod: "shift", code: "ArrowRight" },
      { label: ">>", delta: large, shortcut: "Ctrl+→", mod: "ctrl", code: "ArrowRight" },
    ];

    // Latest handlers kept in a ref so the single key listener never goes stale
    const shortcutsRef = React.useRef<{ match: (e: KeyboardEvent) => boolean; run: () => void }[]>([]);
    shortcutsRef.current = [
      ...PLAYBACK_SPEEDS.map((speed, i) => ({
        match: (e: KeyboardEvent) =>
          e.ctrlKey && !e.shiftKey && (e.code === `Digit${i + 1}` || e.code === `Numpad${i + 1}`),
        run: () => handlePlaybackRateChange(speed),
      })),
      ...jumpButtons.map((b) => ({
        match: (e: KeyboardEvent) =>
          e.code === b.code && (b.mod === "ctrl" ? e.ctrlKey && !e.shiftKey : e.shiftKey && !e.ctrlKey),
        run: () => jumpBy(b.delta),
      })),
      { match: (e: KeyboardEvent) => e.code === "F11", run: handleFullscreen },
    ];
    React.useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        if (useViewStore.getState().view !== "scouting" || e.defaultPrevented || document.querySelector("dialog[open]")) return;
        if (e.altKey || e.metaKey || !videoPath) return;
        const shortcut = shortcutsRef.current.find((s) => s.match(e));
        if (!shortcut) return;
        e.preventDefault();
        shortcut.run();
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }, [videoPath]);

    return (
      <div ref={containerRef} className="bg-zinc-900 border-b border-zinc-700 p-3 flex flex-col gap-2 h-full min-h-0">
        {/* Video Element */}
        {videoPath ? (
          <div className="relative flex-1 min-h-0 bg-black rounded overflow-hidden">
            <video
              ref={videoRef}
              src={videoSrc}
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onEnded={handleEnded}
              onError={handleError}
              onClick={handlePlayPause}
              className="w-full h-full object-contain"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
            />
            {overlay}
          </div>
        ) : (
          <div className="w-full bg-black rounded flex items-center justify-center text-zinc-500 flex-1 min-h-0">
            No video loaded
          </div>
        )}

        {/* Controls */}
        <div className="flex gap-4 items-center shrink-0">
          <button
            onClick={handlePlayPause}
            disabled={!videoPath}
            className="p-2 shrink-0 text-white bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 disabled:opacity-50 rounded transition-colors"
          >
            {playing ? <Pause size={20} /> : <Play size={20} />}
          </button>

          {/* Timeline Slider */}
          <div className="flex-1 flex items-center gap-2">
            <input
              type="range"
              min="0"
              max={total || 0}
              value={currentTime}
              onChange={(e) => handleSeek(parseFloat(e.target.value))}
              disabled={!videoPath}
              className="flex-1 h-1 bg-zinc-700 rounded appearance-none cursor-pointer disabled:opacity-50"
            />
          </div>

          {/* Time Display */}
          <div className="text-xs font-mono text-zinc-300 whitespace-nowrap text-right shrink-0">
            {formatTime(currentTime)} / {formatTime(total)}
          </div>
        </div>

        {/* Speed, Jump and Full screen */}
        <div className="flex gap-2 items-start shrink-0">
          <span className="text-xs text-zinc-400 pt-1.5">Speed:</span>
          <div className="flex gap-1 flex-wrap flex-1">
            {PLAYBACK_SPEEDS.map((speed, i) => (
              <ControlButton
                key={speed}
                label={`${speed.toFixed(2)}x`}
                shortcut={`Ctrl+${i + 1}`}
                active={playbackRate === speed}
                disabled={!videoPath}
                onClick={() => handlePlaybackRateChange(speed)}
              />
            ))}
          </div>
          <div className="flex gap-1">
            {jumpButtons.map((b) => (
              <ControlButton
                key={b.label}
                label={b.label}
                shortcut={b.shortcut}
                title={`${b.delta > 0 ? "Forward" : "Back"} ${Math.abs(b.delta)}s`}
                disabled={!videoPath}
                onClick={() => jumpBy(b.delta)}
              />
            ))}
          </div>
          <ControlButton
            label={isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
            shortcut="F11"
            title={isFullscreen ? "Exit full screen" : "Full screen"}
            active={isFullscreen}
            disabled={!videoPath}
            onClick={handleFullscreen}
            wide
          />
        </div>
      </div>
    );
  }
);

interface ControlButtonProps {
  label: React.ReactNode;
  shortcut: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  title?: string;
  wide?: boolean;
}

const ControlButton: React.FC<ControlButtonProps> = ({ label, shortcut, onClick, disabled, active, title, wide }) => (
  <div className="flex flex-col items-center">
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={`px-2 py-1 text-xs rounded transition-colors disabled:opacity-50 flex items-center justify-center ${
        wide ? "min-w-10" : "min-w-7"
      } ${
        active ? "bg-blue-600 text-white" : "bg-zinc-700 text-zinc-300 hover:bg-zinc-600"
      }`}
    >
      {label}
    </button>
    <span className="text-[9px] leading-tight text-zinc-500 mt-0.5">{shortcut}</span>
  </div>
);

VideoPlayer.displayName = "VideoPlayer";

export default VideoPlayer;
