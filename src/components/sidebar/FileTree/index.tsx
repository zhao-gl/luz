import { useState } from "react";
import type { MouseEvent } from "react";
import { Icon } from "../../common/Icon";
import { useAppStore } from "@/store/useAppStore";
import type { CtxItem, VaultNode } from "@/types";
import { getParentPath } from "@/utils/path";
import style from "./style.module.less";

interface TreeNodeProps {
  node: VaultNode;
  depth?: number;
  filter: string;
  onContextMenu: (event: MouseEvent, node: VaultNode) => void;
}

/** 展示一个文件树节点，并处理展开与右键操作。 */
function TreeNode({ node, depth = 0, filter, onContextMenu }: TreeNodeProps) {
  const [open, setOpen] = useState(true);
  const activePath = useAppStore((s) => s.activePath);
  const openNote = useAppStore((s) => s.openNote);
  const matches = !filter || node.name.toLowerCase().includes(filter.toLowerCase());
  const hasVisibleChild = node.kind === "folder" && node.children?.some((child) => nodeContains(child, filter));
  if (filter && !matches && !hasVisibleChild) return null;
  const expanded = filter ? true : open;

  if (node.kind === "folder") {
    return (
      <>
        <div
          className={`${style["tree-row"]} ${style.folder}`}
          data-folder={node.path}
          style={{ paddingLeft: 8 + depth * 12 }}
          onClick={() => setOpen((value) => !value)}
          onContextMenu={(event) => onContextMenu(event, node)}
        >
          <Icon name="chevron" size={13} className={`${style.chev} ${expanded ? "" : style.collapsed}`} />
          <Icon name="folder" size={14} />
          <span className={`${style.label}`}>{node.name}</span>
          {node.children && <span className={`${style.num}`}>{node.children.length}</span>}
        </div>
        <div style={{ display: expanded ? undefined : "none" }}>
          {node.children?.map((child) => <TreeNode key={child.id} node={child} depth={depth + 1} filter={filter} onContextMenu={onContextMenu} />)}
        </div>
      </>
    );
  }

  return (
    <div
      className={`${style["tree-row"]} ${activePath === node.path ? style.active : ""}`}
      data-path={node.path}
      style={{ paddingLeft: 8 + depth * 12 }}
      onClick={() => openNote(node.path)}
      onContextMenu={(event) => onContextMenu(event, node)}
      title={node.path}
    >
      <Icon name="file" size={14} />
      <span className={`${style.label}`}>{node.name}</span>
    </div>
  );
}

/** 判断节点本身或任意后代是否匹配文件树搜索词。 */
function nodeContains(node: VaultNode, filter: string): boolean {
  if (!filter || node.name.toLowerCase().includes(filter.toLowerCase())) return true;
  return node.children?.some((child) => nodeContains(child, filter)) ?? false;
}

/** 返回文件所在的父目录，用于在文件菜单中创建同级项目。 */
export function FileTree() {
  const tree = useAppStore((s) => s.tree);
  const notes = useAppStore((s) => s.notes);
  const createNote = useAppStore((s) => s.createNote);
  const createFolder = useAppStore((s) => s.createFolder);
  const trashEntry = useAppStore((s) => s.trashEntry);
  const renameEntry = useAppStore((s) => s.renameEntry);
  const openCtxMenu = useAppStore((s) => s.openCtxMenu);
  const [filter, setFilter] = useState("");
  const [renameTarget, setRenameTarget] = useState<{ path: string; kind: VaultNode["kind"]; name: string } | null>(null);
  const [renameError, setRenameError] = useState("");

  const filtered = tree.filter((node) => nodeContains(node, filter));

  /** 打开节点菜单，并保留空白区域的新建入口。 */
  const handleContextMenu = (e: MouseEvent, node?: VaultNode) => {
    const target = e.target as HTMLElement;
    if (target.closest("input, textarea")) return;
    e.preventDefault();
    e.stopPropagation();
    const row = target.closest(".tree-row") as HTMLElement | null;
    const folder = node?.kind === "folder" ? node.path : node ? getParentPath(node.path) : row?.dataset.folder ?? "";
    const selectedPath = node?.path ?? row?.dataset.path ?? folder;
    const selectedKind = node?.kind ?? (row?.dataset.path ? "file" : row?.dataset.folder ? "folder" : undefined);
    const deleteItem: CtxItem[] = selectedKind ? [
      { label: "重命名", icon: "edit", onClick: () => {
        const initial = node?.name ?? selectedPath.split("/").pop() ?? "";
        setRenameTarget({ path: selectedPath, kind: selectedKind, name: selectedKind === "file" ? initial.replace(/\.md$/i, "") : initial });
        setRenameError("");
      } },
      { divider: true },
      { label: selectedKind === "folder" ? "删除文件夹" : "删除文件", icon: "trash", danger: true, onClick: () => {
        const label = selectedKind === "folder" ? "文件夹" : "文件";
        if (window.confirm(`将${label}“${node?.name ?? selectedPath}”移入回收站？`)) void trashEntry(selectedPath, selectedKind);
      } },
    ] : [];
    openCtxMenu(e.clientX, e.clientY, [
      { label: "新建笔记", icon: "filePlus", onClick: () => void createNote(folder) },
      { label: "新建文件夹", icon: "folderPlus", onClick: () => void createFolder(folder) },
      ...deleteItem,
    ]);
  };

  return (
    <aside className={`${style.sidebar}`} aria-label="文件树" onContextMenu={handleContextMenu}>
      <div className={`${style["side-head"]}`}>
        <span className={`${style["side-title"]}`}>My Vault</span>
        <button className={`${style.tbtn}`} title="新建笔记" onClick={() => void createNote()}><Icon name="filePlus" size={14} /></button>
        <button className={`${style.tbtn}`} title="更多"><Icon name="more" size={14} /></button>
      </div>
      <div className={`${style["side-search"]}`}>
        <Icon name="search" size={14} />
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="查找笔记…" />
      </div>
      <div className={`${style.tree}`}>
        <div className={`${style["tree-sec"]} ${style.first}`}>文件管理器 <span className={`${style.num}`}>{notes.length}</span></div>
        {filtered.map((node) => <TreeNode key={node.id} node={node} filter={filter} onContextMenu={handleContextMenu} />)}
        {filtered.length === 0 && <div style={{ padding: 16, color: "var(--fg-3)", fontSize: 12 }}>没有匹配的笔记</div>}
      </div>
      <div className={`${style["side-foot"]}`}><span>{notes.length} 篇笔记</span><span>本地存储</span></div>
      {renameTarget && (
        <div className={`${style["rename-overlay"]}`} onMouseDown={(event) => { if (event.target === event.currentTarget) setRenameTarget(null); }}>
          <form
            className={`${style["rename-dialog"]}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="rename-title"
            onSubmit={async (event) => {
              event.preventDefault();
              const name = renameTarget.name.trim();
              if (!name) { setRenameError("请输入名称"); return; }
              try {
                await renameEntry(renameTarget.path, renameTarget.kind, name);
                setRenameTarget(null);
              } catch {
                setRenameError("名称无效或已有同名项目");
              }
            }}
          >
            <h2 id="rename-title">重命名{renameTarget.kind === "folder" ? "文件夹" : "文件"}</h2>
            <label className={`${style["rename-label"]}`} htmlFor="rename-name">名称</label>
            <div className={`${style["rename-input-wrap"]}`}>
              <input
                id="rename-name"
                autoFocus
                value={renameTarget.name}
                onFocus={(event) => event.currentTarget.select()}
                onKeyDown={(event) => { if (event.key === "Escape") setRenameTarget(null); }}
                onChange={(event) => { setRenameTarget({ ...renameTarget, name: event.target.value }); setRenameError(""); }}
                aria-describedby={renameError ? "rename-error" : undefined}
              />
              {renameTarget.kind === "file" && <span className={`${style["rename-extension"]}`}>.md</span>}
            </div>
            {renameError && <p className={`${style["rename-error"]}`} id="rename-error" role="alert">{renameError}</p>}
            <div className={`${style["rename-actions"]}`}>
              <button type="button" className={`${style["rename-cancel"]}`} onClick={() => setRenameTarget(null)}>取消</button>
              <button type="submit" className={`${style["rename-confirm"]}`}>保存</button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
}
