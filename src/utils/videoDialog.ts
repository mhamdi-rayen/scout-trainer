import { open } from "@tauri-apps/plugin-dialog";
import { convertFileSrc } from "@tauri-apps/api/core";

export const VIDEO_EXTENSIONS = ["mp4", "mkv", "avi", "mov", "flv", "wmv"];

/** Opens the native file picker and returns the selected video path, or null if cancelled. */
export const pickVideoFile = async (title?: string): Promise<string | null> => {
  const result = await open({
    title,
    multiple: false,
    directory: false,
    filters: [
      { name: "Video Files", extensions: VIDEO_EXTENSIONS },
      { name: "All Files", extensions: ["*"] },
    ],
  });
  const path = Array.isArray(result) ? result[0] : result;
  return path || null;
};

/** Opens the native file picker and returns every selected video path (empty if cancelled). */
export const pickVideoFiles = async (title?: string): Promise<string[]> => {
  const result = await open({
    title,
    multiple: true,
    directory: false,
    filters: [{ name: "Video Files", extensions: VIDEO_EXTENSIONS }, { name: "All Files", extensions: ["*"] }],
  });
  return Array.isArray(result) ? result : result ? [result] : [];
};

/** Reads a video's length in seconds using the webview's own decoder. */
export const probeVideoDuration = (path: string): Promise<number> =>
  new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const duration = video.duration;
      video.removeAttribute("src");
      Number.isFinite(duration) && duration > 0 ? resolve(duration) : reject(new Error(`Cannot read the length of ${path}`));
    };
    video.onerror = () => reject(new Error(`Cannot read ${path}`));
    video.src = convertFileSrc(path);
  });
