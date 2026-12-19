import { useEffect, useMemo, useRef } from "react";
import type { MouseEvent } from "react";
import { Group, Panel, useGroupRef, usePanelRef } from "react-resizable-panels";
import { Titlebar } from "./components/layout/Titlebar";
import { ActivityRail } from "./components/layout/ActivityRail";
import { FileTree } from "./components/sidebar/FileTree";
import { TabBar } from "./components/layout/TabBar";
import { Editor } from "./components/editor/Editor";
import { RightPanel } from "./components/panels/RightPanel";
import { StatusBar } from "./components/layout/StatusBar";
import { CommandPalette } from "./components/overlays/CommandPalette";
import { Settings } from "./components/overlays/Settings";
import { ContextMenu } from "./components/overlays/ContextMenu";
import { useAppStore } from "./store/useAppStore";
import { useGlobalShortcuts } from "./hooks/useGlobalShortcuts";
import { readPanelLayout } from "./utils/panelLayout";
import { Separator } from "@/components/ui/separator";
import style from "./style.module.less";

/** 侧栏与右侧面板的最小宽度，拖拽收窄到这里就停住。 */
const SIDEBAR_MIN = "190px";
const RIGHT_MIN = "220px";

export default function App() {
  const bootstrap = useAppStore((s) => s.bootstrap);
  const setPalette = useAppStore((s) => s.setPalette);
  const setSettings = useAppStore((s) => s.setSettings);
  const createNote = useAppStore((s) => s.createNote);
  const createFolder = useAppStore((s) => s.createFolder);
  const openCtxMenu = useAppStore((s) => s.openCtxMenu);
  const setSidebarCollapsed = useAppStore((s) => s.setSidebarCollapsed);
  const setRightCollapsed = useAppStore((s) => s.setRightCollapsed);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const rightCollapsed = useAppStore((s) => s.rightCollapsed);
  const sidebarPanel = usePanelRef();
  const rightPanel = usePanelRef();
  const workspaceGroup = useGroupRef();
  const groupElement = useRef<HTMLDivElement>(null);
  /** 正在把被拖没的面板拉回最小宽度，用来阻止同一轮布局变更里重复触发。 */
  const reverting = useRef(false);

  /** 读取持久化的面板布局，并兼容旧版本保存的像素宽度。 */
  const defaultLayout = useMemo(() => readPanelLayout(), []);

  useGlobalShortcuts();

  useEffect(() => {
    if (sidebarCollapsed) sidebarPanel.current?.collapse();
    else sidebarPanel.current?.expand();
  }, [sidebarCollapsed, sidebarPanel]);

  useEffect(() => {
    if (rightCollapsed) rightPanel.current?.collapse();
    else rightPanel.current?.expand();
  }, [rightCollapsed, rightPanel]);

  useEffect(() => { void bootstrap(); }, [bootstrap]);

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
    <div className={`${style["app-shell"]}`} onContextMenu={onContextMenu}>
      <Titlebar />
      <div className={`${style.workspace}`}>
        <Group
          className={`${style["workspace-panels"]}`}
          id="workspace-panels"
          orientation="horizontal"
          groupRef={workspaceGroup}
          elementRef={groupElement}
          resizeTargetMinimumSize={{ coarse: 20, fine: 6 }}
          defaultLayout={defaultLayout}
          onLayoutChange={(layout) => {
            // 拖拽越过最小宽度时，库会把可折叠面板收成 0。这里在同一次指针事件里把它拉回最小宽度，
            // 所以拖到最小后面板只会停住，不会消失；折叠仍然只由按钮控制。
            if (reverting.current || !groupElement.current?.hasAttribute("data-resizing")) return;
            const sidebarGone = layout.sidebar === 0 && !sidebarCollapsed;
            const rightGone = layout.right === 0 && !rightCollapsed;
            if (!sidebarGone && !rightGone) return;
            reverting.current = true;
            try {
              if (sidebarGone) sidebarPanel.current?.resize(SIDEBAR_MIN);
              if (rightGone) rightPanel.current?.resize(RIGHT_MIN);
            } finally {
              reverting.current = false;
            }
          }}
          onLayoutChanged={(layout, meta) => {
            if (meta.isUserInteraction) {
              // 键盘等非指针操作把面板收成 0 时恢复展开；指针拖拽已由 onLayoutChange 拦住。
              const sidebarWasCollapsed = layout.sidebar === 0 && !sidebarCollapsed;
              const rightWasCollapsed = layout.right === 0 && !rightCollapsed;
              if (sidebarWasCollapsed) sidebarPanel.current?.expand();
              if (rightWasCollapsed) rightPanel.current?.expand();
              // 把折叠的面板拖开后，同步按钮状态。
              if (sidebarCollapsed && layout.sidebar > 0) setSidebarCollapsed(false);
              if (rightCollapsed && layout.right > 0) setRightCollapsed(false);
            }
            // 折叠后的布局不写入存储，避免下次启动时面板停在 0 宽度。
            if (layout.sidebar === 0 || layout.right === 0) return;
            try { localStorage.setItem("lumen.workspace.layout", JSON.stringify(layout)); } catch { /* storage may be unavailable */ }
          }}
        >
          <Panel id="rail" className={`${style["workspace-panel"]}`} defaultSize="52px" minSize="52px" maxSize="52px" disabled>
            <ActivityRail />
          </Panel>
          <PanelResizeSeparator />
          <Panel id="sidebar" className={`${style["workspace-panel"]}`} defaultSize="248px" minSize={SIDEBAR_MIN} maxSize="360px" collapsible panelRef={sidebarPanel}>
            <FileTree />
          </Panel>
          <PanelResizeSeparator />
          <Panel id="main" className={`${style["workspace-panel"]}`} minSize="240px">
            <main className={`${style.main}`}>
              <TabBar />
              <Editor />
              <StatusBar />
            </main>
          </Panel>
          <PanelResizeSeparator />
          <Panel id="right" className={`${style["workspace-panel"]}`} defaultSize="280px" minSize={RIGHT_MIN} maxSize="380px" collapsible panelRef={rightPanel}>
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

/** 将 shadcn/ui 分隔线封装为可拖拽面板之间的布局分隔点。 */
function PanelResizeSeparator() {
  return <Separator orientation="vertical" className={style["panel-resize-separator"]} />;
}
