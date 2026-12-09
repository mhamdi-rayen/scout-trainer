import { HighlightClip } from "../types/highlights";

const MONO = "Consolas, 'Cascadia Mono', monospace";
const SANS = "'Segoe UI', system-ui, sans-serif";
const LEFT_COLOR = "#3b82f6";
const RIGHT_COLOR = "#ef4444";
const CODE_COLOR = "#4ade80";
const TEXT_COLOR = "#e4e4e7";
const MUTED_COLOR = "#a1a1aa";

interface Segment {
  text: string;
  color: string;
  font: string;
}

const hasContent = (clip: HighlightClip) => {
  const o = clip.overlay;
  return (
    o.enabled &&
    ((o.showCode && clip.code.trim() !== "") || o.showScore || o.showGame || o.customText.trim() !== "")
  );
};

const ellipsize = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number) => {
  if (maxWidth <= 0) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  let end = text.length;
  while (end > 0 && ctx.measureText(`${text.slice(0, end)}…`).width > maxWidth) end -= 1;
  return end > 0 ? `${text.slice(0, end)}…` : "";
};

/** Draws the lower-third bar (code on the left, game / set / score on the right) on a transparent canvas. */
export const renderOverlay = (clip: HighlightClip, width: number, height: number): HTMLCanvasElement | null => {
  if (!hasContent(clip)) return null;
  const { overlay } = clip;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const s = height / 1080;
  const barX = 48 * s;
  const barW = width - 96 * s;
  const barH = 72 * s;
  const barY = height - 48 * s - barH;
  const padX = 28 * s;
  const midY = barY + barH / 2;

  ctx.fillStyle = "rgba(9, 9, 11, 0.8)";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 10 * s);
  ctx.fill();

  ctx.fillStyle = clip.point === "left" ? LEFT_COLOR : RIGHT_COLOR;
  ctx.beginPath();
  ctx.roundRect(barX, barY, 10 * s, barH, [10 * s, 0, 0, 10 * s]);
  ctx.fill();

  ctx.textBaseline = "middle";

  // Right side, drawn right to left: game · Set n  left-right
  const right: Segment[] = [];
  const contextFont = `500 ${26 * s}px ${SANS}`;
  const scoreFont = `700 ${30 * s}px ${SANS}`;
  if (overlay.showGame) right.push({ text: clip.gameName, color: MUTED_COLOR, font: contextFont });
  if (overlay.showScore) {
    if (right.length) right.push({ text: "  ·  ", color: MUTED_COLOR, font: contextFont });
    right.push({ text: `Set ${clip.set}   `, color: TEXT_COLOR, font: contextFont });
    right.push({ text: String(clip.leftScore), color: clip.point === "left" ? LEFT_COLOR : TEXT_COLOR, font: scoreFont });
    right.push({ text: "-", color: MUTED_COLOR, font: scoreFont });
    right.push({ text: String(clip.rightScore), color: clip.point === "right" ? RIGHT_COLOR : TEXT_COLOR, font: scoreFont });
  }

  let x = barX + barW - padX;
  const rightEnd = x;
  for (const seg of [...right].reverse()) {
    ctx.font = seg.font;
    ctx.fillStyle = seg.color;
    ctx.textAlign = "right";
    ctx.fillText(seg.text, x, midY);
    x -= ctx.measureText(seg.text).width;
  }
  const rightWidth = rightEnd - x;

  // Left side: code, then custom text, truncated so they never run into the right side
  ctx.textAlign = "left";
  let leftX = barX + 10 * s + padX;
  const leftLimit = barX + barW - padX - rightWidth - (rightWidth > 0 ? 40 * s : 0);
  if (overlay.showCode && clip.code.trim()) {
    ctx.font = `700 ${34 * s}px ${MONO}`;
    ctx.fillStyle = CODE_COLOR;
    const text = ellipsize(ctx, clip.code, leftLimit - leftX);
    ctx.fillText(text, leftX, midY);
    leftX += ctx.measureText(text).width + 28 * s;
  }
  if (overlay.customText.trim()) {
    ctx.font = `600 ${28 * s}px ${SANS}`;
    ctx.fillStyle = TEXT_COLOR;
    ctx.fillText(ellipsize(ctx, overlay.customText.trim(), leftLimit - leftX), leftX, midY);
  }

  return canvas;
};

export const overlayDataUrl = (clip: HighlightClip, width = 1920, height = 1080): string | null =>
  renderOverlay(clip, width, height)?.toDataURL("image/png") ?? null;

export const overlayPngBytes = async (clip: HighlightClip, width: number, height: number): Promise<number[] | null> => {
  const canvas = renderOverlay(clip, width, height);
  if (!canvas) return null;
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return null;
  return Array.from(new Uint8Array(await blob.arrayBuffer()));
};
