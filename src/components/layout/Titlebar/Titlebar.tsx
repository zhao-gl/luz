import { getCurrentWindow } from "@tauri-apps/api/window";
import { Icon } from "../../common/Icon/Icon";
import { isTauri } from "@/core/ipc";
import { useAppStore } from "@/store/useAppStore";

export function Titlebar() {
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const rightCollapsed = useAppStore((s) => s.rightCollapsed);
  const toggleRight = useAppStore((s) => s.toggleRight);

  const win = isTauri() ? getCurrentWindow() : null;

  return (
    <header className="titlebar" data-tauri-drag-region>
      <div className="app-mark" data-tauri-drag-region><Icon name="spark" size={13} /></div>
      <span className="app-name" data-tauri-drag-region>Luz</span>
      <div className="title-spacer" data-tauri-drag-region />
      <button
        className="tbtn"
        title={theme === "dark" ? "切换到浅色" : "切换到深色"}
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      >
        <Icon name={theme === "dark" ? "moon" : "sun"} />
      </button>
      <button className={`tbtn ${rightCollapsed ? "" : "on"}`} title="切换右侧面板" onClick={toggleRight}>
        <Icon name="panelRight" />
      </button>
      <div className="win-sep" data-tauri-drag-region />
      <button className="win-btn" title="最小化" onClick={() => win?.minimize()}><Icon name="min" size={14} /></button>
      <button className="win-btn" title="最大化" onClick={() => win?.toggleMaximize()}><Icon name="max" size={14} /></button>
      <button className="win-btn close" title="关闭" onClick={() => win?.close()}><Icon name="x" size={14} /></button>
    </header>
  );
}
