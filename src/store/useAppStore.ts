import { create } from "zustand";
import { ipc } from "@/core/ipc";
import { sanitizeMarkdownHtml } from "@/utils/markdown";
import { joinVaultPath } from "@/utils/path";
import type {
  Note, VaultNode, RenderedNote, SearchResult, PluginInfo,
  LayoutMode, Theme, RightPanelTab, EditorMode, CtxItem, CtxMenuState,
} from "@/types";

interface Tab {
  path: string;
  title: string;
  unsaved: boolean;
}

interface AppState {
  // data
  tree: VaultNode[];
  notes: Note[];
  activePath: string | null;
  tabs: Tab[];
  rendered: RenderedNote | null;
  backlinks: { path: string; title: string; preview: string }[];
  plugins: PluginInfo[];
  searchResult: SearchResult | null;
  vaultRoot: string;

  // ui state
  theme: Theme;
  layout: LayoutMode;
  rightTab: RightPanelTab;
  editorMode: EditorMode;
  sidebarCollapsed: boolean;
  rightCollapsed: boolean;
  paletteOpen: boolean;
  settingsOpen: boolean;
  settingsSection: "appearance" | "editor" | "plugins" | "about";
  activeRail: string;
  ctxMenu: CtxMenuState | null;

  // actions
  bootstrap: () => Promise<void>;
  openNote: (path: string) => Promise<void>;
  closeTab: (path: string) => void;
  updateContent: (path: string, content: string) => Promise<void>;
  createNote: (folder?: string) => Promise<void>;
  createFolder: (folder?: string) => Promise<void>;
  trashEntry: (path: string, kind: VaultNode["kind"]) => Promise<void>;
  renameEntry: (path: string, kind: VaultNode["kind"], name: string) => Promise<void>;
  runSearch: (q: string) => Promise<void>;
  setTheme: (t: Theme) => void;
  setLayout: (l: LayoutMode) => void;
  setRightTab: (t: RightPanelTab) => void;
  setEditorMode: (m: EditorMode) => void;
  toggleSidebar: () => void;
  toggleRight: () => void;
  setSidebarCollapsed: (v: boolean) => void;
  setRightCollapsed: (v: boolean) => void;
  setPalette: (v: boolean) => void;
  setSettings: (v: boolean, section?: AppState["settingsSection"]) => void;
  setActiveRail: (id: string) => void;
  openCtxMenu: (x: number, y: number, items: CtxItem[]) => void;
  closeCtxMenu: () => void;
  setVaultRoot: (path: string) => Promise<void>;
  loadPlugins: () => Promise<void>;
  togglePlugin: (id: string, enabled: boolean) => Promise<void>;
  applyThemeToDom: () => void;
}

const THEME_KEY = "lumen.theme";
const LAYOUT_KEY = "lumen.layout";

export const useAppStore = create<AppState>((set, get) => ({
  tree: [], notes: [], activePath: null, tabs: [], rendered: null,
  backlinks: [], plugins: [], searchResult: null, vaultRoot: "",
  theme: (localStorage.getItem(THEME_KEY) as Theme) || "dark",
  layout: (localStorage.getItem(LAYOUT_KEY) as LayoutMode) || "island",
  rightTab: "outline",
  editorMode: "edit",
  sidebarCollapsed: false, rightCollapsed: false,
  paletteOpen: false, settingsOpen: false, settingsSection: "appearance",
  activeRail: "files", ctxMenu: null,

  applyThemeToDom: () => {
    const { theme, layout, sidebarCollapsed, rightCollapsed } = get();
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.layout = layout;
    root.classList.toggle("sidebar-collapsed", sidebarCollapsed);
    root.classList.toggle("right-collapsed", rightCollapsed);
  },

  bootstrap: async () => {
    try {
      const [tree, notes, plugins, vaultRoot] = await Promise.all([
        ipc.listTree(), ipc.listNotes(), ipc.listPlugins(), ipc.vaultRoot(),
      ]);
      set({ tree, notes, plugins, vaultRoot });
      const first = notes[0];
      if (first) await get().openNote(first.path);
      get().applyThemeToDom();
    } catch (err) {
      console.error("bootstrap failed:", err);
      get().applyThemeToDom();
    }
  },

  openNote: async (path) => {
    try {
      const note = await ipc.readNote(path);
      const rendered = await ipc.parseMarkdown(note.content);
      const backlinks = await ipc.backlinks(note.title);
      set((s) => {
        const exists = s.tabs.some((t) => t.path === path);
        const tabs = exists ? s.tabs : [...s.tabs, { path, title: note.title, unsaved: false }];
        return {
          activePath: path, tabs,
          rendered: { ...rendered, html: sanitizeMarkdownHtml(rendered.html) },
          backlinks,
          notes: s.notes.some((n) => n.path === path) ? s.notes : [note, ...s.notes],
        };
      });
    } catch (err) { console.error("openNote failed:", err); }
  },

  closeTab: (path) => set((s) => {
    const idx = s.tabs.findIndex((t) => t.path === path);
    const tabs = s.tabs.filter((t) => t.path !== path);
    let activePath = s.activePath;
    if (activePath === path) activePath = tabs[Math.min(idx, tabs.length - 1)]?.path ?? null;
    return { tabs, activePath };
  }),

  updateContent: async (path, content) => {
    if (!get().notes.some((note) => note.path === path)) return;
    set((s) => ({ tabs: s.tabs.map((t) => t.path === path ? { ...t, unsaved: true } : t) }));
    try {
      const note = await ipc.writeNote(path, content);
      const rendered = await ipc.parseMarkdown(content);
      const nextPath = note.path;
      set((s) => ({
        tabs: s.tabs.map((t) => t.path === path ? { ...t, path: nextPath, unsaved: false, title: note.title } : t),
        notes: s.notes.map((n) => n.path === path ? note : n),
          ...(s.activePath === path ? { activePath: nextPath, rendered: { ...rendered, html: sanitizeMarkdownHtml(rendered.html) } } : {}),
      }));
      if (nextPath !== path) set({ tree: await ipc.listTree() });
    } catch (err) { console.error("save failed:", err); }
  },

  createNote: async (folder) => {
    const title = `未命名笔记 - ${Date.now()}`;
    const path = joinVaultPath(folder, `${title}.md`);
    try {
      const note = await ipc.createNote(path, `# ${title}\n\n开始写作…\n`);
      const tree = await ipc.listTree();
      set((s) => ({ tree, notes: [note, ...s.notes] }));
      // 桌面端会根据 Markdown 标题将临时文件名改成正式路径，使用返回结果打开笔记。
      await get().openNote(note.path);
    } catch (err) { console.error("create failed:", err); }
  },

  createFolder: async (folder) => {
    const path = joinVaultPath(folder, `新建文件夹 ${Date.now().toString().slice(-4)}`);
    try {
      await ipc.createFolder(path);
      const tree = await ipc.listTree();
      set({ tree });
    } catch (err) { console.error("create folder failed:", err); }
  },

  /** 回收条目后同步文件树、打开的标签和右侧面板。 */
  trashEntry: async (path, kind) => {
    const inside = (candidate: string) => candidate === path || (kind === "folder" && candidate.startsWith(`${path}/`));
    await ipc.trashEntry(path, kind);
    const current = get();
    const tabs = current.tabs.filter((tab) => !inside(tab.path));
    const removedActive = current.activePath !== null && inside(current.activePath);
    set({
      tabs,
      notes: current.notes.filter((note) => !inside(note.path)),
      backlinks: removedActive ? [] : current.backlinks.filter((link) => !inside(link.path)),
      searchResult: null,
      ...(removedActive ? { activePath: null, rendered: null } : {}),
    });
    const tree = await ipc.listTree();
    set({ tree });
    const next = tabs.at(-1)?.path;
    if (removedActive && next && get().activePath === null) await get().openNote(next);
  },

  renameEntry: async (path, kind, name) => {
    const nextPath = await ipc.renameEntry(path, kind, name.trim());
    const remap = (candidate: string) => candidate === path || (kind === "folder" && candidate.startsWith(`${path}/`))
      ? `${nextPath}${candidate.slice(path.length)}` : candidate;
    const [tree, notes] = await Promise.all([ipc.listTree(), ipc.listNotes()]);
    const current = get();
    const renamedActive = current.activePath ? remap(current.activePath) : null;
    set({
      tree,
      notes,
      tabs: current.tabs.map((tab) => ({ ...tab, path: remap(tab.path), title: notes.find((note) => note.path === remap(tab.path))?.title ?? tab.title })),
      activePath: renamedActive,
    });
    if (renamedActive && renamedActive !== current.activePath) await get().openNote(renamedActive);
  },

  runSearch: async (q) => {
    if (!q.trim()) { set({ searchResult: null }); return; }
    try { set({ searchResult: await ipc.search(q, 20) }); }
    catch (err) { console.error("search failed:", err); }
  },

  setTheme: (theme) => {
    localStorage.setItem(THEME_KEY, theme);
    set({ theme }); get().applyThemeToDom();
  },
  setLayout: (layout) => {
    localStorage.setItem(LAYOUT_KEY, layout);
    set({ layout }); get().applyThemeToDom();
  },
  setRightTab: (rightTab) => set({ rightTab }),
  setEditorMode: (editorMode) => set({ editorMode }),
  toggleSidebar: () => get().setSidebarCollapsed(!get().sidebarCollapsed),
  toggleRight: () => get().setRightCollapsed(!get().rightCollapsed),
  /** 直接指定侧栏的折叠状态，并同步根节点上的样式类。 */
  setSidebarCollapsed: (sidebarCollapsed) => { set({ sidebarCollapsed }); get().applyThemeToDom(); },
  /** 直接指定右侧面板的折叠状态，并同步根节点上的样式类。 */
  setRightCollapsed: (rightCollapsed) => { set({ rightCollapsed }); get().applyThemeToDom(); },
  setPalette: (paletteOpen) => set({ paletteOpen }),
  setSettings: (settingsOpen, section) => set((s) => ({ settingsOpen, settingsSection: section ?? s.settingsSection })),
  setActiveRail: (activeRail) => set({ activeRail }),
  openCtxMenu: (x, y, items) => set({ ctxMenu: { x, y, items } }),
  closeCtxMenu: () => set({ ctxMenu: null }),

  setVaultRoot: async (path) => {
    try {
      const root = await ipc.setVaultRoot(path);
      const [tree, notes, plugins] = await Promise.all([
        ipc.listTree(), ipc.listNotes(), ipc.listPlugins(),
      ]);
      set({ vaultRoot: root, tree, notes, plugins, tabs: [], activePath: null, rendered: null, backlinks: [] });
      const first = notes[0];
      if (first) await get().openNote(first.path);
    } catch (err) { console.error("set vault root failed:", err); }
  },

  loadPlugins: async () => {
    try {
      const plugins = await ipc.listPlugins();
      set({ plugins });
    } catch (err) { console.error("load plugins failed:", err); }
  },
  togglePlugin: async (id, enabled) => {
    await ipc.setPluginEnabled(id, enabled);
    const plugins = await ipc.listPlugins();
    set({ plugins });
  },
}));
