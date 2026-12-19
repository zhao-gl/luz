import { useEffect, useMemo, useState } from "react";
import { Icon } from "../../common/Icon";
import { useAppStore } from "@/store/useAppStore";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import style from "./style.module.less";

interface Command { id: string; title: string; icon: string; hint?: string; run: () => void }

export function CommandPalette() {
  const open = useAppStore((s) => s.paletteOpen);
  const setPalette = useAppStore((s) => s.setPalette);
  const setSettings = useAppStore((s) => s.setSettings);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const notes = useAppStore((s) => s.notes);
  const openNote = useAppStore((s) => s.openNote);
  const createNote = useAppStore((s) => s.createNote);
  const toggleRight = useAppStore((s) => s.toggleRight);
  const runSearch = useAppStore((s) => s.runSearch);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);

  const commands = useMemo<Command[]>(() => [
    { id: "theme", title: theme === "dark" ? "切换到浅色主题" : "切换到深色主题", icon: theme === "dark" ? "sun" : "moon", hint: "⌘⇧T", run: () => setTheme(theme === "dark" ? "light" : "dark") },
    { id: "settings", title: "打开设置", icon: "settings", hint: "⌘,", run: () => setSettings(true) },
    { id: "right", title: "显示 / 隐藏右侧面板", icon: "panelRight", hint: "⌘\\", run: toggleRight },
    { id: "new", title: "新建笔记", icon: "filePlus", hint: "⌘N", run: createNote },
    ...notes.slice(0, 12).map((n) => ({ id: `note-${n.path}`, title: n.title, icon: "file", hint: "笔记", run: () => void openNote(n.path) })),
  ], [theme, notes, setTheme, setSettings, toggleRight, createNote, openNote]);

  const filtered = q ? commands.filter((c) => c.title.toLowerCase().includes(q.toLowerCase())) : commands;

  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => { if (open) { setQ(""); setSel(0); } }, [open]);

  if (!open) return null;

  const execute = (c?: Command) => {
    if (!c) return;
    c.run();
    if (q) void runSearch(q);
    setPalette(false);
  };

  return (
    <Dialog open={open} onOpenChange={setPalette}>
      <DialogContent showCloseButton={false} className={`${style.palette} !max-w-[570px] p-0`}>
        <div className={`${style["pal-input"]}`}>
          <Icon name="search" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, filtered.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
              if (e.key === "Enter") { e.preventDefault(); execute(filtered[sel]); }
              if (e.key === "Escape") setPalette(false);
            }}
            placeholder="输入命令或搜索笔记…"
          />
          <kbd>ESC</kbd>
        </div>
        <div className={`${style["pal-list"]}`}>
          <div className={`${style["pal-label"]}`}>命令与笔记</div>
          {filtered.map((c, i) => (
            <div
              key={c.id}
              className={`${style["pal-item"]} ${i === sel ? style.sel : ""}`}
              onMouseEnter={() => setSel(i)}
              onClick={() => execute(c)}
            >
              <span className={`${style.pi}`}><Icon name={c.icon} size={14} /></span>
              {c.title}
              {c.hint && <span className={`${style.ph}`}>{c.hint}</span>}
            </div>
          ))}
          {!filtered.length && <div className={`${style["pal-item"]}`} style={{ color: "var(--fg-3)" }}>没有匹配的命令</div>}
        </div>
        <div className={`${style["pal-foot"]}`}>
          <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span><span><kbd>↵</kbd> 执行</span><span><kbd>esc</kbd> 关闭</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
