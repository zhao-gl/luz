import { getCurrentWindow } from "@tauri-apps/api/window";
import { Icon } from "../../common/Icon";
import { isTauri } from "@/core/ipc";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui/button";
import style from "../../../style.module.less";

export function Titlebar() {
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const rightCollapsed = useAppStore((s) => s.rightCollapsed);
  const toggleRight = useAppStore((s) => s.toggleRight);

  const win = isTauri() ? getCurrentWindow() : null;

  return (
    <header className={`${style.titlebar}`} data-tauri-drag-region>
      <div className={`${style["app-mark"]}`} data-tauri-drag-region><Icon name="spark" size={13} /></div>
      <span className={`${style["app-name"]}`} data-tauri-drag-region>Luz</span>
      <div className={`${style["title-spacer"]}`} data-tauri-drag-region />
      <Button
        variant="ghost"
        size="icon-sm"
        className={`${style.tbtn}`}
        title={theme === "dark" ? "切换到浅色" : "切换到深色"}
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      >
        <Icon name={theme === "dark" ? "moon" : "sun"} />
      </Button>
      <Button variant="ghost" size="icon-sm" className={`${style.tbtn} ${rightCollapsed ? "" : style.on}`} title="切换右侧面板" onClick={toggleRight}>
        <Icon name="panelRight" />
      </Button>
      <div className={`${style["win-sep"]}`} data-tauri-drag-region />
      <Button variant="ghost" size="icon" className={`${style["win-btn"]}`} title="最小化" onClick={() => win?.minimize()}><Icon name="min" size={14} /></Button>
      <Button variant="ghost" size="icon" className={`${style["win-btn"]}`} title="最大化" onClick={() => win?.toggleMaximize()}><Icon name="max" size={14} /></Button>
      <Button variant="ghost" size="icon" className={`${style["win-btn"]} ${style.close}`} title="关闭" onClick={() => win?.close()}><Icon name="x" size={14} /></Button>
    </header>
  );
}
