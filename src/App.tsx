import { useEffect, useMemo } from "react";
import type { MouseEvent } from "react";
import { Group, Panel, Separator, useGroupRef, usePanelRef } from "react-resizable-panels";
import { Titlebar } from "./components/Titlebar";
import { ActivityRail } from "./components/ActivityRail";
import { FileTree } from "./components/FileTree";
import { TabBar } from "./components/TabBar";
import { Editor } from "./components/Editor";
import { RightPanel } from "./components/RightPanel";
import { StatusBar } from "./components/StatusBar";
import { CommandPalette } from "./components/CommandPalette";
import { Settings } from "./components/Settings";
import { ContextMenu } from "./components/ContextMenu";
import { useAppStore } from "./store/useAppStore";

export default function App() {
  const bootstrap = useAppStore((s) => s.bootstrap);
  const setPalette = useAppStore((s) => s.setPalette);
  const setSettings = useAppStore((s) => s.setSettings);
  const setTheme = useAppStore((s) => s.setTheme);
  const createNote = useAppStore((s) => s.createNote);
  const createFolder = useAppStore((s) => s.createFolder);
  const openCtxMenu = useAppStore((s) => s.openCtxMenu);
  const closeCtxMenu = useAppStore((s) => s.closeCtxMenu);
  const toggleRight = useAppStore((s) => s.toggleRight);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const rightCollapsed = useAppStore((s) => s.rightCollapsed);
  const sidebarPanel = usePanelRef();
  const rightPanel = usePanelRef();
  const workspaceGroup = useGroupRef();

  /** 读取持久化的面板布局，并兼容旧版本保存的像素宽度。 */
  const defaultLayout = useMemo(() => readPanelLayout(), []);

  useEffect(() => {
    if (sidebarCollapsed) sidebarPanel.current?.collapse();
    else sidebarPanel.current?.expand();
  }, [sidebarCollapsed, sidebarPanel]);

  useEffect(() => {
    if (rightCollapsed) rightPanel.current?.collapse();
    else rightPanel.current?.expand();
  }, [rightCollapsed, rightPanel]);

  useEffect(() => { void bootstrap(); }, [bootstrap]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette(true); }
      if (mod && e.key === ",") { e.preventDefault(); setSettings(true); }
      if (mod && e.key.toLowerCase() === "n") { e.preventDefault(); void createNote(); }
      if (mod && e.key === "\\") { e.preventDefault(); toggleRight(); }
      if (mod && e.shiftKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        const cur = useAppStore.getState().theme;
        setTheme(cur === "dark" ? "light" : "dark");
      }
      if (e.key === "Escape") { setPalette(false); setSettings(false); closeCtxMenu(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setPalette, setSettings, setTheme, createNote, toggleRight, closeCtxMenu]);

  useEffect(() => { document.body.style.overflow = "hidden"; }, []);

  // Custom in-app right-click menu. Left tree handles its own (adds folder
  // context); everything else falls back to this general menu.
  const onContextMenu = (e: MouseEvent) => {
    if (e.defaultPrevented) return;
    const target = e.target as HTMLElement;
    if (target.closest("input, textarea, .ctx-menu")) return;
    e.preventDefault();
    openCtxMenu(e.clientX, e.clientY, [
      { label: "新建笔记", icon: "filePlus", onClick: () => void createNote() },
      { label: "新建文件夹", icon: "folderPlus", onClick: () => void createFolder() },
      { divider: true },
      { label: "命令面板", icon: "search", onClick: () => setPalette(true) },
      { label: "设置", icon: "settings", onClick: () => setSettings(true) },
    ]);
  };

  return (
    <div className="app-shell" onContextMenu={onContextMenu}>
      <Titlebar />
      <div className="workspace">
        <Group
          className="workspace-panels"
          id="workspace-panels"
          orientation="horizontal"
          groupRef={workspaceGroup}
          resizeTargetMinimumSize={{ coarse: 20, fine: 10 }}
          defaultLayout={defaultLayout}
          onLayoutChanged={(layout, meta) => {
            // 可折叠面板拖到最小值以下时，库会将其视为折叠；用户拖拽保持最小宽度，显式折叠仍由按钮控制。
            if (meta.isUserInteraction) {
              const sidebarWasCollapsed = layout.sidebar === 0 && !sidebarCollapsed;
              const rightWasCollapsed = layout.right === 0 && !rightCollapsed;
              if (sidebarWasCollapsed) sidebarPanel.current?.expand();
              if (rightWasCollapsed) rightPanel.current?.expand();
              if (sidebarWasCollapsed || rightWasCollapsed) return;
            }
            try { localStorage.setItem("lumen.workspace.layout", JSON.stringify(layout)); } catch { /* storage may be unavailable */ }
          }}
        >
          <Panel id="rail" className="workspace-panel" defaultSize="52px" minSize="52px" maxSize="52px" disabled>
            <ActivityRail />
          </Panel>
          <Separator className="panel-resize-separator" />
          <Panel id="sidebar" className="workspace-panel" defaultSize="248px" minSize="190px" maxSize="360px" collapsible panelRef={sidebarPanel}>
            <FileTree />
          </Panel>
          <Separator className="panel-resize-separator" />
          <Panel id="main" className="workspace-panel" minSize="240px">
            <main className="main">
              <TabBar />
              <Editor />
              <StatusBar />
            </main>
          </Panel>
          <Separator className="panel-resize-separator" />
          <Panel id="right" className="workspace-panel" defaultSize="280px" minSize="220px" maxSize="380px" collapsible panelRef={rightPanel}>
            <RightPanel />
          </Panel>
        </Group>
      </div>
      <CommandPalette />
      <Settings />
      <ContextMenu />
    </div>
  );
}

/** 根据旧版宽度偏好生成新的面板百分比布局。 */
function readPanelLayout(): Record<string, number> {
  try {
    const saved = localStorage.getItem("lumen.workspace.layout");
    if (saved) {
      const layout = JSON.parse(saved) as Record<string, number>;
      if (isPanelLayout(layout)) return layout;
    }
    const width = Math.max(window.innerWidth, 900);
    const sidebar = clamp(Number(localStorage.getItem("lumen.sidebar.width")) || 248, 190, 360);
    const right = clamp(Number(localStorage.getItem("lumen.rightpanel.width")) || 280, 220, 380);
    const available = Math.max(width - 52, 1);
    const main = Math.max(available - sidebar - right, 240);
    const total = 52 + sidebar + main + right;
    return { rail: 52 / total * 100, sidebar: sidebar / total * 100, main: main / total * 100, right: right / total * 100 };
  } catch {
    return { rail: 5, sidebar: 20, main: 55, right: 20 };
  }
}

/** 验证保存的布局只包含当前面板，并且百分比总和有效。 */
function isPanelLayout(layout: Record<string, number>): boolean {
  const ids = ["rail", "sidebar", "main", "right"];
  const values = ids.map((id) => layout[id]);
  return values.every((value) => Number.isFinite(value) && value >= 0) && Math.abs(values.reduce((sum, value) => sum + value, 0) - 100) < 0.5;
}

/** 将旧版保存的面板宽度限制在当前面板允许的范围内。 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
