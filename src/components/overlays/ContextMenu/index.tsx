import { useEffect } from "react";
import { Icon } from "../../common/Icon";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui/button";
import style from "./style.module.less";

export function ContextMenu() {
  const menu = useAppStore((s) => s.ctxMenu);
  const close = useAppStore((s) => s.closeCtxMenu);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-context-menu]")) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("mousedown", onDown, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu, close]);

  if (!menu) return null;

  const estimatedHeight = menu.items.length * 30 + 16;
  const left = Math.min(menu.x, window.innerWidth - 196);
  const top = Math.min(menu.y, window.innerHeight - estimatedHeight - 8);

  return (
    <div
      className={`${style["ctx-menu"]}`}
      data-context-menu="true"
      role="menu"
      style={{ left, top }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {menu.items.map((item, i) =>
        item.divider ? (
          <div className={`${style["ctx-sep"]}`} key={`div-${i}`} />
        ) : (
          <Button
            variant={item.danger ? "destructive" : "ghost"}
            size="sm"
            key={item.label ?? i}
            className={`${style["ctx-item"]} justify-start ${item.danger ? style.danger : ""}`}
            role="menuitem"
            onClick={() => {
              close();
              item.onClick?.();
            }}
          >
            {item.icon ? <Icon name={item.icon} size={14} /> : <span style={{ width: 14 }} />}
            <span>{item.label}</span>
          </Button>
        )
      )}
    </div>
  );
}
