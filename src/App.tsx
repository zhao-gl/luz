import { useEffect } from "react";
import type { MouseEvent } from "react";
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
        <ActivityRail />
        <FileTree />
        <main className="main">
          <TabBar />
          <Editor />
          <StatusBar />
        </main>
        <RightPanel />
      </div>
      <CommandPalette />
      <Settings />
      <ContextMenu />
    </div>
  );
}
