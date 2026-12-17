import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { LivePreview } from "./LivePreview";
import { useAppStore } from "@/store/useAppStore";
import type { EditorMode } from "@/types";

const MODES: { id: EditorMode; label: string; icon: string; hint: string }[] = [
  { id: "edit", label: "编辑", icon: "pen", hint: "即时渲染：直接编辑正文" },
  { id: "source", label: "源码", icon: "code", hint: "Markdown 源码" },
  { id: "preview", label: "展示", icon: "eye", hint: "只读渲染视图" },
];

/** 展示当前笔记，并按笔记路径分别调度自动保存。 */
export function Editor() {
  const activePath = useAppStore((s) => s.activePath);
  const notes = useAppStore((s) => s.notes);
  const rendered = useAppStore((s) => s.rendered);
  const editorMode = useAppStore((s) => s.editorMode);
  const setEditorMode = useAppStore((s) => s.setEditorMode);
  const updateContent = useAppStore((s) => s.updateContent);

  const note = notes.find((n) => n.path === activePath);
  const [drafts, setDrafts] = useState(() => new Map<string, string>());
  const pending = useRef(new Map<string, { value: string; timer: number }>());
  const writes = useRef(new Map<string, Promise<void>>());
  const draft = (activePath ? drafts.get(activePath) : undefined) ?? note?.content ?? "";

  /** 串行写入同一篇笔记，让较旧的写入永远先于较新的写入。 */
  const save = (path: string, value: string) => {
    pending.current.delete(path);
    const write = (writes.current.get(path) ?? Promise.resolve()).then(() => updateContent(path, value));
    writes.current.set(path, write);
    void write.then(() => {
      if (writes.current.get(path) !== write) return;
      writes.current.delete(path);
      if (pending.current.has(path) || useAppStore.getState().notes.find((item) => item.path === path)?.content !== value) return;
      setDrafts((current) => {
        if (current.get(path) !== value) return current;
        const next = new Map(current);
        next.delete(path);
        return next;
      });
    });
  };

  /** 缓存当前编辑内容，并仅重设这篇笔记的保存计时。 */
  const onChange = (value: string) => {
    if (!activePath) return;
    setDrafts((current) => new Map(current).set(activePath, value));
    const previous = pending.current.get(activePath);
    if (previous) window.clearTimeout(previous.timer);
    const timer = window.setTimeout(() => save(activePath, value), 400);
    pending.current.set(activePath, { value, timer });
  };

  useEffect(() => () => {
    for (const [path, entry] of pending.current) {
      window.clearTimeout(entry.timer);
      save(path, entry.value);
    }
  }, []);

  if (!activePath || !note) {
    return (
      <div className="editor-wrap">
        <div className="editor-scroll" style={{ display: "grid", placeItems: "center", color: "var(--fg-3)" }}>
          <div style={{ textAlign: "center" }}>
            <div className="doc-icon" style={{ margin: "0 auto 14px" }}><Icon name="spark" size={22} /></div>
            <p style={{ fontSize: 14 }}>打开一篇笔记开始写作</p>
            <p style={{ fontSize: 12, marginTop: 6 }}>或在左侧空白处右键新建笔记</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="editor-wrap">
      <div className="editor-mode-switch" role="tablist" aria-label="编辑模式">
        {MODES.map((m) => (
          <button
            key={m.id}
            role="tab"
            aria-selected={editorMode === m.id}
            className={`em-btn ${editorMode === m.id ? "active" : ""}`}
            title={m.hint}
            onClick={() => setEditorMode(m.id)}
          >
            <Icon name={m.icon} size={13} />
            {m.label}
          </button>
        ))}
      </div>

      <div className="editor-scroll">
        <article className="doc">
          <div className="doc-icon"><Icon name="spark" size={21} /></div>
          <div className="props">
            <div className="prop"><span className="pk">状态</span><span className="pv"><span className="pill">● 进行中</span></span></div>
            <div className="prop"><span className="pk">路径</span><span className="pv">{note.path}</span></div>
            <div className="prop"><span className="pk">创建</span><span className="pv">{new Date(note.created * 1000).toLocaleDateString()}</span></div>
            <div className="prop"><span className="pk">更新</span><span className="pv">{new Date(note.modified * 1000).toLocaleDateString()}</span></div>
          </div>
          <h1 className="doc-title">{note.title}</h1>

          {editorMode === "source" && (
            <textarea
              className="editor-textarea"
              value={draft}
              autoFocus
              spellCheck={false}
              onChange={(e) => onChange(e.target.value)}
            />
          )}

          {editorMode === "edit" && (
            <LivePreview key={activePath} value={draft} onChange={onChange} />
          )}

          {editorMode === "preview" && (
            <div
              className="doc-body"
              dangerouslySetInnerHTML={{ __html: rendered?.html ?? "" }}
            />
          )}
        </article>
      </div>
    </div>
  );
}
