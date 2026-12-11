import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info, MoreHorizontal, Pencil, Trash2 } from "lucide-react";

interface Props {
  gameName: string;
  disabled?: boolean;
  onInfo: () => void;
  onRename: () => void;
  onDelete: () => void;
}

const MENU_WIDTH = 176;

export default function GameActionsMenu({ gameName, disabled, onInfo, onRename, onDelete }: Props) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const open = position !== null;

  const close = (restoreFocus = false) => {
    setPosition(null);
    if (restoreFocus) buttonRef.current?.focus();
  };

  const toggle = () => {
    if (open) { close(); return; }
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    // Fixed positioning keeps the menu from being clipped by the scrolling table.
    setPosition({ top: rect.bottom + 4, left: Math.max(8, rect.right - MENU_WIDTH) });
  };

  useLayoutEffect(() => {
    if (!open) return;
    const rect = menuRef.current?.getBoundingClientRect();
    if (rect && rect.bottom > window.innerHeight - 8 && buttonRef.current) {
      const anchor = buttonRef.current.getBoundingClientRect();
      setPosition((current) => current && { ...current, top: Math.max(8, anchor.top - rect.height - 4) });
    }
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) close();
    };
    const dismiss = () => close();
    document.addEventListener("mousedown", outside);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      document.removeEventListener("mousedown", outside);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [open]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); }
      close(event.key === "Escape");
    } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
        : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }
  };

  const choose = (action: () => void) => () => { close(); action(); };

  return <>
    <button ref={buttonRef} type="button" className="delete-icon-button game-menu-trigger" disabled={disabled}
      aria-haspopup="menu" aria-expanded={open} aria-label={`Actions for ${gameName}`} title="Game actions" onClick={toggle}>
      <MoreHorizontal size={16} aria-hidden="true" />
    </button>
    {open && createPortal(<div ref={menuRef} role="menu" aria-label={`Actions for ${gameName}`} className="game-menu" onKeyDown={onKeyDown}
      style={{ top: position.top, left: position.left, width: MENU_WIDTH }}>
      <button type="button" role="menuitem" className="game-menu-item game-menu-info" onClick={choose(onInfo)}><Info size={15} aria-hidden="true" />Game infos</button>
      <button type="button" role="menuitem" className="game-menu-item game-menu-rename" onClick={choose(onRename)}><Pencil size={15} aria-hidden="true" />Rename game</button>
      <button type="button" role="menuitem" className="game-menu-item game-menu-delete" onClick={choose(onDelete)}><Trash2 size={15} aria-hidden="true" />Delete game</button>
    </div>, document.body)}
  </>;
}
