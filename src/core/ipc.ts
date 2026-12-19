import { invoke } from "@tauri-apps/api/core";
import type {
  Note, RenderedNote, SearchResult, VaultNode, PluginInfo,
} from "@/types";
import { renderMarkdownClient } from "./render";

/** True when running inside Tauri; otherwise use the browser mock. */
export const isTauri = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

// ---------------------------------------------------------------------------
// Browser mock: lets you run `pnpm dev` and iterate on the UI without Tauri.
// All signatures mirror the Rust commands exactly.
// ---------------------------------------------------------------------------
const MOCK_NOTES: Note[] = [
  {
    id: "n1", title: "欢迎使用 Luz", path: "00 Inbox/欢迎使用 Luz.md",
    content: "# 欢迎使用 Luz\n\n本地优先的 Markdown 笔记工具，融合写作专注与知识连接。\n\n## 快速开始\n\n- 点击正文进入编辑\n- `⌘ K` 打开命令面板\n- 设置中切换布局与主题\n\n> 所有内容都是纯 `.md` 文件。\n",
    created: 1734355200, modified: 1734355200,
  },
  {
    id: "n2", title: "产品设计规范", path: "01 Projects/产品设计规范.md",
    content: "# 产品设计规范\n\n记录时足够轻，整理时足够强。\n\n## 核心原则\n\n1. 本地优先，数据属于你\n2. 键盘可达一切\n3. 计算密集型任务交给 Rust\n\n## 下一步\n\n接入 [[欢迎使用 Luz]] 中的双链与图谱。\n",
    created: 1734268800, modified: 1734270000,
  },
];

const MOCK_EXTRA_FOLDERS: string[] = [];
let MOCK_VAULT_ROOT = "~/Luz (browser mock)";
const MOCK_PLUGINS: PluginInfo[] = [{
  id: "luz.example.hello", name: "Hello Luz (示例)", version: "0.1.0",
  description: "演示插件结构：向命令面板贡献一个命令。", author: "Luz",
  enabled: false, status: "disabled", contributions: [{ type: "command", id: "hello.world", title: "Hello World" }],
  path: ".lumen/plugins/luz.example.hello",
}];

function mockTree(): VaultNode[] {
  const folders = new Map<string, VaultNode>();
  const rootFiles: VaultNode[] = [];

  const ensureFolder = (path: string): VaultNode => {
    let node = folders.get(path);
    if (!node) {
      node = {
        id: path,
        name: path.split("/").pop() ?? path,
        path,
        kind: "folder",
        children: [],
        modified: 0,
      };
      folders.set(path, node);
    }
    return node;
  };

  for (const extra of MOCK_EXTRA_FOLDERS) ensureFolder(extra);

  for (const n of MOCK_NOTES) {
    const parts = n.path.split("/");
    if (parts.length > 1) {
      const dir = parts.slice(0, -1).join("/");
      // ensure nested folders exist
      const segs = parts.slice(0, -1);
      let acc = "";
      for (const seg of segs) {
        acc = acc ? `${acc}/${seg}` : seg;
        ensureFolder(acc);
      }
      const parent = ensureFolder(dir);
      parent.children!.push({ id: n.id, name: n.title, path: n.path, kind: "file", modified: n.modified });
    } else {
      rootFiles.push({ id: n.id, name: n.title, path: n.path, kind: "file", modified: n.modified });
    }
  }

  // attach nested folders to their parents
  for (const [path, folder] of [...folders.entries()]) {
    const slash = path.lastIndexOf("/");
    if (slash > -1) {
      const parent = folders.get(path.slice(0, slash));
      if (parent && !parent.children!.includes(folder)) parent.children!.push(folder);
    }
  }

  const roots = [...folders.values()].filter((f) => !f.path.includes("/"));
  return [...roots, ...rootFiles];
}

function mockRender(content: string): RenderedNote {
  const headings = [...content.matchAll(/^(#{1,3}) (.*)$/gm)].map((m, i) => ({
    level: m[1].length, text: m[2], anchor: `h${i}`,
  }));
  const links = [...content.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]);
  return {
    html: renderMarkdownClient(content),
    headings,
    links,
    wordCount: content.replace(/\s/g, "").length,
  };
}

const mock = {
  listTree: async () => mockTree(),
  listNotes: async () => [...MOCK_NOTES],
  /** 按路径读取预览笔记，已删除条目返回错误。 */
  readNote: async (path: string) => {
    const note = MOCK_NOTES.find((n) => n.path === path);
    if (!note) throw new Error("笔记不存在");
    return note;
  },
  /** 更新已存在的预览笔记，防止延迟保存重新创建删除项。 */
  writeNote: async (path: string, content: string) => {
    const n = MOCK_NOTES.find((x) => x.path === path);
    if (!n) throw new Error("笔记不存在");
    n.content = content;
    n.modified = Date.now() / 1000;
    n.title = content.match(/^# (.*)$/m)?.[1] ?? n.title;
    const slash = path.lastIndexOf("/");
    const nextPath = `${path.slice(0, slash + 1)}${n.title}.md`;
    if (nextPath !== path && !MOCK_NOTES.some((item) => item.path === nextPath)) n.path = nextPath;
    return n;
  },
  /** 新建一篇浏览器预览笔记。 */
  createNote: async (path: string, content = "# 未命名笔记\n") => {
    const created: Note = {
      id: String(Date.now()), title: content.match(/^# (.*)$/m)?.[1] ?? "未命名笔记",
      path, content, created: Date.now() / 1000, modified: Date.now() / 1000,
    };
    MOCK_NOTES.unshift(created);
    return created;
  },
  createFolder: async (path: string) => {
    if (!MOCK_EXTRA_FOLDERS.includes(path)) MOCK_EXTRA_FOLDERS.push(path);
  },
  /** 在浏览器预览中直接删除指定文件或整个文件夹的预览数据。 */
  deleteEntry: async (path: string, kind: VaultNode["kind"]) => {
    const inside = (candidate: string) => candidate === path || (kind === "folder" && candidate.startsWith(`${path}/`));
    MOCK_NOTES.splice(0, MOCK_NOTES.length, ...MOCK_NOTES.filter((note) => !inside(note.path)));
    MOCK_EXTRA_FOLDERS.splice(0, MOCK_EXTRA_FOLDERS.length, ...MOCK_EXTRA_FOLDERS.filter((folder) => !inside(folder)));
  },
  renameEntry: async (path: string, kind: VaultNode["kind"], name: string) => {
    const baseName = kind === "file" ? name.replace(/\.md$/i, "") : name;
    const nextPath = kind === "file"
      ? `${path.slice(0, path.lastIndexOf("/") + 1)}${baseName}.md`
      : `${path.slice(0, path.lastIndexOf("/") + 1)}${baseName}`;
    if (kind === "file") {
      const note = MOCK_NOTES.find((item) => item.path === path);
      if (note) {
        note.path = nextPath;
        note.content = note.content.replace(/^(# ).*$/m, `$1${baseName}`);
        note.title = baseName;
      }
    } else {
      for (const note of MOCK_NOTES) if (note.path.startsWith(`${path}/`)) note.path = `${nextPath}${note.path.slice(path.length)}`;
      for (let i = 0; i < MOCK_EXTRA_FOLDERS.length; i++) if (MOCK_EXTRA_FOLDERS[i] === path || MOCK_EXTRA_FOLDERS[i].startsWith(`${path}/`)) MOCK_EXTRA_FOLDERS[i] = `${nextPath}${MOCK_EXTRA_FOLDERS[i].slice(path.length)}`;
    }
    return nextPath;
  },
  vaultRoot: async () => MOCK_VAULT_ROOT,
  setVaultRoot: async (path: string) => {
    MOCK_VAULT_ROOT = path;
    return path;
  },
  parseMarkdown: async (content: string) => mockRender(content),
  search: async (query: string): Promise<SearchResult> => ({
    query, total: 0,
    hits: MOCK_NOTES.filter((n) => n.content.includes(query) || n.title.includes(query))
      .map((n) => ({ path: n.path, title: n.title, snippet: n.content.slice(0, 80), score: 1 })),
  }),
  backlinks: async (title: string) => MOCK_NOTES.filter((n) => n.content.includes(`[[${title}]]`))
    .map((n) => ({ path: n.path, title: n.title, preview: n.content.slice(0, 100) })),
  listPlugins: async (): Promise<PluginInfo[]> => MOCK_PLUGINS.map((plugin) => ({ ...plugin, contributions: [...plugin.contributions] })),
  setPluginEnabled: async (id: string, enabled: boolean) => {
    const plugin = MOCK_PLUGINS.find((item) => item.id === id);
    if (plugin) { plugin.enabled = enabled; plugin.status = enabled ? "loaded" : "disabled"; }
    return plugin ? { ...plugin, contributions: [...plugin.contributions] } : null;
  },
  pluginContributions: async () => [],
  rescanPlugins: async () => mock.listPlugins(),
};

const tauriIpc = {
  listTree: () => invoke<VaultNode[]>("list_tree"),
  listNotes: () => invoke<Note[]>("list_notes"),
  readNote: (path: string) => invoke<Note>("read_note", { path }),
  writeNote: (path: string, content: string) => invoke<Note>("write_note", { path, content }),
  createNote: (path: string, content?: string) => invoke<Note>("create_note", { path, content }),
  createFolder: (path: string) => invoke<void>("create_folder", { path }),
  /** 请求桌面端直接删除库内的文件或文件夹。 */
  deleteEntry: (path: string, kind: VaultNode["kind"]) => invoke<void>("delete_entry", { path, kind }),
  renameEntry: (path: string, kind: VaultNode["kind"], name: string) => invoke<string>("rename_entry", { path, kind, name }),
  vaultRoot: () => invoke<string>("vault_root"),
  setVaultRoot: (path: string) => invoke<string>("set_vault_root", { path }),
  parseMarkdown: (content: string) => invoke<RenderedNote>("parse_markdown", { content }),
  search: (query: string, limit?: number) => invoke<SearchResult>("search", { query, limit }),
  backlinks: (title: string) => invoke<{ path: string; title: string; preview: string }[]>("backlinks", { title }),
  listPlugins: () => invoke<PluginInfo[]>("list_plugins"),
  setPluginEnabled: (id: string, enabled: boolean) => invoke<PluginInfo | null>("set_plugin_enabled", { id, enabled }),
  pluginContributions: (kind: string) => invoke<unknown[]>("plugin_contributions", { kind }),
  rescanPlugins: () => invoke<PluginInfo[]>("rescan_plugins"),
};

/** Typed bridge: Rust commands in Tauri, mocks in a plain browser. */
export const ipc = isTauri() ? tauriIpc : mock;
