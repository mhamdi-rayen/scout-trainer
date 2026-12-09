import { open } from "@tauri-apps/plugin-dialog";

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
