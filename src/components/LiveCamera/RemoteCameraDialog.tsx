import { useState } from "react";
import { Field } from "../FormFields/FormFields";
import Modal from "../Modal/Modal";

const PROTOCOLS = [
  { id: "rtsp", label: "RTSP", placeholder: "rtsp://192.168.1.20:554/stream1" },
  { id: "rtmp", label: "RTMP", placeholder: "rtmp://192.168.1.20:1935/live/stream" },
  { id: "srt", label: "SRT", placeholder: "srt://192.168.1.20:9000" },
  { id: "http", label: "HTTP / HLS", placeholder: "http://192.168.1.20:8080/stream.m3u8" },
] as const;

export default function RemoteCameraDialog({ onClose }: { onClose: () => void }) {
  const [protocol, setProtocol] = useState<(typeof PROTOCOLS)[number]["id"]>("rtsp");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [latency, setLatency] = useState("200");
  const current = PROTOCOLS.find((item) => item.id === protocol) ?? PROTOCOLS[0];

  return <Modal title="Connect remote camera" onClose={onClose} className="command-dialog-new-game">
    <form onSubmit={(event) => event.preventDefault()}>
      <div className="command-dialog-body">
        <p className="command-notice" role="status">Remote streams need the GStreamer media engine, which is not bundled yet. You can prepare the connection details, but connecting is not available.</p>
        <div className="command-stack">
          <span id="remote-protocol" className="command-muted">Protocol</span>
          <div role="radiogroup" aria-labelledby="remote-protocol" className="command-segmented">
            {PROTOCOLS.map((item) => <button key={item.id} type="button" role="radio" aria-checked={protocol === item.id}
              onClick={() => setProtocol(item.id)}>{item.label}</button>)}
          </div>
        </div>
        <Field label="Camera name"><input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g., Court side camera" /></Field>
        <Field label="Stream URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder={current.placeholder} /></Field>
        <div className="command-grid">
          <Field label="Username (optional)"><input value={username} autoComplete="off" onChange={(event) => setUsername(event.target.value)} /></Field>
          <Field label="Password (optional)"><input type="password" value={password} autoComplete="off" onChange={(event) => setPassword(event.target.value)} /></Field>
        </div>
        <Field label="Latency (ms)"><input type="number" min={0} step={50} value={latency} onChange={(event) => setLatency(event.target.value)} /></Field>
      </div>
      <footer className="command-dialog-footer">
        <button type="button" className="command-button" onClick={onClose}>Cancel</button>
        <button type="submit" className="command-button command-primary" disabled title="Requires GStreamer">Connect</button>
      </footer>
    </form>
  </Modal>;
}
