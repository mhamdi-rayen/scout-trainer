// Windows appends the USB id, e.g. "Camera (0735:0200)"
export const cleanCameraName = (name: string) => name.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, "").trim() || name;
