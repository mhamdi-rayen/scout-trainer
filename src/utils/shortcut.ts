/** Builds a shortcut string such as "ctrl+l" from a key event; null for a lone modifier key. */
export const comboFromEvent = (e: KeyboardEvent | React.KeyboardEvent): string | null => {
  if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return null;
  const parts = [e.ctrlKey && "ctrl", e.altKey && "alt", e.shiftKey && "shift", e.key.toLowerCase()];
  return parts.filter(Boolean).join("+");
};

export const comboLabel = (combo: string): string =>
  combo
    .split("+")
    .map((part) => (part.length === 1 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1)))
    .join("+");
