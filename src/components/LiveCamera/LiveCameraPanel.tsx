import { ReactNode, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Camera, Film, Globe, Usb } from "lucide-react";
import UsbCameraDialog from "./UsbCameraDialog";
import RemoteCameraDialog from "./RemoteCameraDialog";
import VideoPlayer from "../VideoPlayer/VideoPlayer";
import { useGameStore } from "../../stores/gameStore";
import type { Game } from "../../types/game";

const RECORDING_TYPES = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
// MP4 is preferred because it plays and seeks everywhere; WebM is the fallback when the webview cannot record it
const pickMimeType = () => RECORDING_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";

export default function LiveCameraPanel({ gamePath, videos = [], durations, children }: { gamePath: string; videos?: string[]; durations?: number[]; children?: ReactNode }) {
  const [stored, setStored] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [label, setLabel] = useState("");
  const [dialog, setDialog] = useState<"usb" | "remote" | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [recordError, setRecordError] = useState("");
  const [saving, setSaving] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    if (!recording) return;
    setElapsed(0);
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  const formatElapsed = (total: number) => `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

  const startRecording = async () => {
    if (!streamRef.current || recorderRef.current) return;
    setRecordError("");
    try {
      const mimeType = pickMimeType();
      const file = await invoke<string>("start_game_recording", { gamePath, extension: mimeType.startsWith("video/mp4") ? "mp4" : "webm" });
      const recorder = new MediaRecorder(streamRef.current, mimeType ? { mimeType } : undefined);
      const startedAt = performance.now();
      let writes: Promise<unknown> = Promise.resolve();
      recorder.ondataavailable = (event) => {
        if (event.data.size === 0) return;
        // Chunks are appended in order so a crash keeps everything recorded so far
        writes = writes.then(async () => invoke("append_game_recording", new Uint8Array(await event.data.arrayBuffer()), { headers: { "x-recording-path": encodeURIComponent(file) } }));
      };
      recorder.onstop = async () => {
        recorderRef.current = null;
        setRecording(false);
        setSaving(true);
        try {
          await writes;
          const updated = await invoke<Game>("finish_game_recording", { gamePath, recordingPath: file, duration: (performance.now() - startedAt) / 1000 });
          const store = useGameStore.getState();
          const patch = { videos: updated.videos, video_durations: updated.video_durations };
          store.setGames(store.games.map((item) => item.id === updated.id ? { ...item, ...patch } : item));
          if (store.currentGame?.id === updated.id) store.setCurrentGame({ ...store.currentGame, ...patch });
        } catch (failure) {
          setRecordError(String(failure));
        } finally {
          setSaving(false);
        }
      };
      recorder.onerror = () => setRecordError("Recording failed");
      recorderRef.current = recorder;
      recorder.start(1000);
      setRecording(true);
    } catch (failure) {
      recorderRef.current = null;
      setRecordError(String(failure));
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  };

  const showStored = () => {
    stopRecording();
    setStored(true);
  };

  const disconnect = () => {
    stopRecording();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
  };

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream, stored]);
  useEffect(() => () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const connectUsb = (next: MediaStream, name: string) => {
    stopRecording();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = next;
    next.getVideoTracks()[0]?.addEventListener("ended", () => { if (streamRef.current === next) disconnect(); });
    setStream(next);
    setLabel(name);
    setDialog(null);
  };

  return <div className="relative h-full bg-zinc-900 border-b border-zinc-700 p-3">
    {stored ? <div className="relative w-full h-full">
      <VideoPlayer videoPath={videos[0]} videos={videos} durations={durations} overlay={children} />
      <button type="button" className="absolute top-2 right-2 z-10 text-xs text-zinc-200 bg-black/60 hover:text-white rounded px-2 py-1" onClick={() => setStored(false)}>
        {stream ? "Back to live feed" : "Back to camera options"}
      </button>
    </div> : <div className="relative w-full h-full bg-black rounded flex items-center justify-center overflow-hidden">
      {stream ? <>
        <video ref={videoRef} autoPlay muted playsInline aria-label={`Live feed from ${label}`} className="w-full h-full object-contain" />
        <div className="absolute top-2 right-2 flex items-center gap-2 text-xs text-zinc-200 bg-black/60 rounded px-2 py-1">
          <button type="button" className={`live-record-button${recording ? " is-recording" : ""}`} onClick={() => (recording ? stopRecording() : void startRecording())} disabled={saving}
            aria-pressed={recording} title={recording ? "Stop recording" : "Start recording"}>
            <span className="live-record-dot" aria-hidden="true" />
            {recording ? formatElapsed(elapsed) : "REC"}
          </button>
          <span className="truncate max-w-48" title={label}>{label}</span>
          {videos.length > 0 && <button type="button" className="hover:text-white underline" onClick={showStored}>Stored videos</button>}
          <button type="button" className="hover:text-white underline" onClick={disconnect}>Disconnect</button>
        </div>
        {recordError && <div role="alert" className="absolute bottom-2 left-2 right-2 text-xs text-red-200 bg-red-950/80 rounded px-2 py-1">{recordError}</div>}
      </> : <div className="flex flex-col items-center gap-4 text-center">
        <Camera size={32} className="text-zinc-500" aria-hidden="true" />
        <p className="text-zinc-300 text-sm font-medium">Connect a camera feed</p>
        <div className="flex gap-3">
          <button type="button" className="live-connect-button" onClick={() => setDialog("usb")}><Usb size={14} aria-hidden="true" />Connect USB camera</button>
          <button type="button" className="live-connect-button" onClick={() => setDialog("remote")}><Globe size={14} aria-hidden="true" />Connect remote camera</button>
        </div>
        {videos.length > 0 && <div className="flex flex-col items-center gap-2 pt-4 border-t border-zinc-800 w-full max-w-sm">
          <p className="text-zinc-400 text-xs uppercase tracking-wide">Or review recorded video</p>
          <button type="button" className="live-connect-button" onClick={showStored}><Film size={14} aria-hidden="true" />Use stored videos ({videos.length})</button>
        </div>}
        <p className="text-zinc-500 text-xs">Optional: you can also scout without a camera. Codes are added in the order you type them.</p>
      </div>}
      {children}
    </div>}
    {saving && <div role="status" className="live-saving">
      <span>Saving video, preparing it for playback…</span>
      <div className="live-saving-bar" aria-hidden="true"><div /></div>
    </div>}
    {dialog === "usb" && <UsbCameraDialog onClose={() => setDialog(null)} onConnect={connectUsb} />}
    {dialog === "remote" && <RemoteCameraDialog onClose={() => setDialog(null)} />}
  </div>;
}
