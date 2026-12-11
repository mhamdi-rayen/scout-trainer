import { useEffect, useRef, useState } from "react";
import { Field } from "../FormFields/FormFields";
import Modal from "../Modal/Modal";
import { cleanCameraName } from "./cameraName";

interface Props {
  onClose: () => void;
  onConnect: (stream: MediaStream, label: string) => void;
}

const describeError = (error: unknown) => {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Camera access was denied. Allow camera access for Scout Trainer in Windows privacy settings.";
  if (name === "NotFoundError") return "No camera was found. Plug in a USB camera and try again.";
  if (name === "NotReadableError") return "The camera is in use by another application.";
  return `Could not open the camera: ${String(error)}`;
};

export default function UsbCameraDialog({ onClose, onConnect }: Props) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const streamRef = useRef<MediaStream | null>(null);
  const handedOver = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const stopPreview = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  // Labels are only exposed after a first permission grant, so ask once and then list the cameras.
  useEffect(() => {
    let active = true;
    setStatus("loading");
    setError("");
    (async () => {
      try {
        const probe = await navigator.mediaDevices.getUserMedia({ video: true });
        probe.getTracks().forEach((track) => track.stop());
        const cameras = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === "videoinput");
        if (!active) return;
        if (cameras.length === 0) throw new DOMException("No camera", "NotFoundError");
        setDevices(cameras);
        setDeviceId((current) => cameras.some((camera) => camera.deviceId === current) ? current : cameras[0].deviceId);
        setStatus("ready");
      } catch (failure) {
        if (!active) return;
        setError(describeError(failure));
        setStatus("error");
      }
    })();
    return () => { active = false; };
  }, [refresh]);

  useEffect(() => {
    if (status !== "ready" || !deviceId) return;
    let active = true;
    stopPreview();
    navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } } })
      .then((stream) => {
        if (!active) { stream.getTracks().forEach((track) => track.stop()); return; }
        streamRef.current = stream;
        setError("");
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch((failure) => { if (active) setError(describeError(failure)); });
    return () => { active = false; };
  }, [status, deviceId]);

  useEffect(() => () => { if (!handedOver.current) stopPreview(); }, []);

  const connect = () => {
    const stream = streamRef.current;
    if (!stream) return;
    handedOver.current = true;
    const label = devices.find((device) => device.deviceId === deviceId)?.label || "USB camera";
    onConnect(stream, cleanCameraName(label));
  };

  return <Modal title="Connect USB camera" onClose={onClose} className="command-dialog-new-game">
    <div className="command-dialog-body">
      {status === "loading" && <p role="status">Looking for cameras...</p>}
      {error && <p role="alert" className="text-red-300">{error}</p>}
      {status === "ready" && <>
        <Field label="Camera"><select value={deviceId} onChange={(event) => setDeviceId(event.target.value)}>
          {devices.map((device, index) => <option key={device.deviceId} value={device.deviceId} title={device.label}>{device.label ? cleanCameraName(device.label) : `Camera ${index + 1}`}</option>)}
        </select></Field>
        <video ref={videoRef} autoPlay muted playsInline aria-label="Camera preview" className="live-preview" />
      </>}
    </div>
    <footer className="command-dialog-footer">
      {status === "error" && <button type="button" className="command-button" onClick={() => setRefresh((count) => count + 1)}>Try again</button>}
      {status === "ready" && <button type="button" className="command-button" onClick={() => setRefresh((count) => count + 1)}>Refresh cameras</button>}
      <button type="button" className="command-button" onClick={onClose}>Cancel</button>
      <button type="button" className="command-button command-primary" disabled={status !== "ready" || !!error} onClick={connect}>Connect</button>
    </footer>
  </Modal>;
}
