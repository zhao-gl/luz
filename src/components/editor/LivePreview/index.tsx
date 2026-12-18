import { useEffect, useMemo, useRef, useState } from "react";
import type Vditor from "vditor";
import { useAppStore } from "@/store/useAppStore";
import "vditor/dist/index.css";
import style from "../Editor/style.module.less";

const assets = `${import.meta.env.BASE_URL}vditor`;
const themePath = `${assets}/dist/css/content-theme`;

interface Props {
  value: string;
  onChange: (value: string) => void;
}

interface SlashCommand {
  id: string;
  label: string;
  description: string;
  markdown: string;
}

interface SlashMenuState {
  query: string;
  top: number;
  left: number;
}

const SLASH_COMMANDS: SlashCommand[] = [
  { id: "heading-1", label: "一级标题", description: "插入一级标题", markdown: "# " },
  { id: "heading-2", label: "二级标题", description: "插入二级标题", markdown: "## " },
  { id: "heading-3", label: "三级标题", description: "插入三级标题", markdown: "### " },
  { id: "bullet", label: "无序列表", description: "插入项目符号列表", markdown: "- " },
  { id: "ordered", label: "有序列表", description: "插入数字列表", markdown: "1. " },
  { id: "todo", label: "待办事项", description: "插入待办事项", markdown: "- [ ] " },
  { id: "quote", label: "引用", description: "插入引用块", markdown: "> " },
  { id: "divider", label: "分隔线", description: "插入水平分隔线", markdown: "---" },
  { id: "code", label: "代码块", description: "插入代码块", markdown: "```\n\n```" },
];

/** 根据输入词筛选可用的斜杠指令。 */
function filterSlashCommands(query: string): SlashCommand[] {
  const normalized = query.toLowerCase();
  return SLASH_COMMANDS.filter((command) => command.label.toLowerCase().includes(normalized) || command.id.includes(normalized));
}

/** 将可编辑区域内的字符偏移转换成 DOM Range。 */
function createTextRange(root: HTMLElement, start: number, end: number): Range | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let offset = 0;
  let startPoint: { node: Node; offset: number } | null = null;
  let endPoint: { node: Node; offset: number } | null = null;
  let current: Node | null;
  while ((current = walker.nextNode())) {
    const length = current.textContent?.length ?? 0;
    if (!startPoint && start <= offset + length) startPoint = { node: current, offset: start - offset };
    if (!endPoint && end <= offset + length) {
      endPoint = { node: current, offset: end - offset };
      break;
    }
    offset += length;
  }
  if (!startPoint || !endPoint) return null;
  const range = document.createRange();
  range.setStart(startPoint.node, Math.max(0, startPoint.offset));
  range.setEnd(endPoint.node, Math.max(0, endPoint.offset));
  return range;
}

/** 挂载单篇笔记的即时编辑器，按 Markdown 原文向外提交修改。 */
export function LivePreview({ value, onChange }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Vditor | null>(null);
  const initial = useRef(value);
  const change = useRef(onChange);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [slashMenu, setSlashMenu] = useState<SlashMenuState | null>(null);
  const [slashSelected, setSlashSelected] = useState(0);
  const slashRange = useRef<Range | null>(null);
  const slashState = useRef({ query: "", selected: 0 });
  const slashMenuRef = useRef<SlashMenuState | null>(null);
  const theme = useAppStore((s) => s.theme);
  const slashCommands = useMemo(() => {
    return filterSlashCommands(slashMenu?.query ?? "");
  }, [slashMenu?.query]);

  /** 关闭当前斜杠指令菜单，并清除待替换的文本范围。 */
  const closeSlashMenu = () => {
    slashRange.current = null;
    slashState.current = { query: "", selected: 0 };
    slashMenuRef.current = null;
    setSlashMenu(null);
    setSlashSelected(0);
  };

  /** 根据当前光标位置识别行首斜杠指令，并记录待替换范围。 */
  const refreshSlashMenu = () => {
    const root = host.current?.querySelector<HTMLElement>(".vditor-reset");
    const selection = window.getSelection();
    if (!root) {
      closeSlashMenu();
      return;
    }
    if (!selection?.rangeCount || !selection.isCollapsed || !root.contains(selection.anchorNode)) {
      const text = root.textContent ?? "";
      const fallback = text.match(/(?:^|\s)\/([^\s]*)$/);
      if (!fallback) {
        closeSlashMenu();
        return;
      }
      const query = fallback[1];
      slashRange.current = createTextRange(root, text.length - query.length - 1, text.length);
      const rect = root.getBoundingClientRect();
      const next = { query, top: rect.top + 30, left: rect.left + 12 };
      slashState.current = { query, selected: 0 };
      slashMenuRef.current = next;
      setSlashSelected(0);
      setSlashMenu(next);
      return;
    }
    const beforeRange = document.createRange();
    beforeRange.selectNodeContents(root);
    beforeRange.setEnd(selection.anchorNode!, selection.anchorOffset);
    const before = beforeRange.toString();
    const line = before.slice(before.lastIndexOf("\n") + 1);
    const match = line.match(/(?:^|\s)\/([^\s]*)$/);
    if (!match) {
      closeSlashMenu();
      return;
    }
    const slashOffset = before.length - match[1].length - 1;
    slashRange.current = createTextRange(root, slashOffset, before.length);
    if (!slashRange.current) {
      closeSlashMenu();
      return;
    }
    const caretRect = selection.getRangeAt(0).getBoundingClientRect();
    const next = { query: match[1], top: caretRect.bottom + 6, left: caretRect.left };
    slashState.current = { query: next.query, selected: 0 };
    slashMenuRef.current = next;
    setSlashSelected(0);
    setSlashMenu(next);
  };

  /** 在光标附近立即展示斜杠菜单，作为 Vditor 光标转换前的触发兜底。 */
  const showSlashMenuAtCaret = () => {
    const root = host.current?.querySelector<HTMLElement>(".vditor-reset");
    const selection = window.getSelection();
    if (!root) return;
    const text = root.textContent ?? "";
    const slashIndex = text.lastIndexOf("/");
    const query = slashIndex >= 0 ? text.slice(slashIndex + 1).split(/\s/, 1)[0] : "";
    if (slashIndex >= 0 && !text.slice(slashIndex + 1).includes(" ")) {
      slashRange.current = createTextRange(root, slashIndex, text.length);
    }
    const rect = selection?.rangeCount ? selection.getRangeAt(0).getBoundingClientRect() : root.getBoundingClientRect();
    const next = { query, top: (rect.bottom || rect.top + 24) + 6, left: rect.left || root.getBoundingClientRect().left + 12 };
    slashState.current = { query, selected: 0 };
    slashMenuRef.current = next;
    setSlashSelected(0);
    setSlashMenu(next);
  };

  /** 用选中的斜杠指令替换触发文本，并通知 Vditor 保存内容。 */
  const applySlashCommand = (command: SlashCommand) => {
    const range = slashRange.current;
    const root = host.current?.querySelector<HTMLElement>(".vditor-reset");
    if (!range || !root) return;
    range.deleteContents();
    const inserted = document.createTextNode(command.markdown);
    range.insertNode(inserted);
    range.setStartAfter(inserted);
    range.collapse(true);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    root.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: command.markdown }));
    closeSlashMenu();
  };

  /** 处理 Vditor 键盘事件，提供斜杠菜单的筛选、选择和执行。 */
  const handleKeyDown = (event: KeyboardEvent) => {
    const menuOpen = slashMenuRef.current !== null;
    const availableCommands = filterSlashCommands(slashState.current.query);
    if (menuOpen) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const direction = event.key === "ArrowDown" ? 1 : -1;
        const next = Math.max(0, Math.min(availableCommands.length - 1, slashState.current.selected + direction));
        slashState.current.selected = next;
        setSlashSelected(next);
        return;
      }
      if (event.key === "Enter") {
        const command = availableCommands[slashState.current.selected];
        if (command) {
          event.preventDefault();
          applySlashCommand(command);
          return;
        }
      }
      if (event.key === "Escape") {
        event.preventDefault();
        closeSlashMenu();
        return;
      }
    }
    if (event.key === "/") {
      window.setTimeout(() => {
        refreshSlashMenu();
        if (!slashMenuRef.current) showSlashMenuAtCaret();
      }, 0);
      return;
    }
    window.setTimeout(refreshSlashMenu, 0);
  };

  /** 在 Vditor 内容更新后刷新斜杠菜单，兼容即时渲染产生的 DOM 变化。 */
  const handleInput = () => window.setTimeout(refreshSlashMenu, 0);

  useEffect(() => { change.current = onChange; }, [onChange]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let disposed = false;
    let instance: Vditor | undefined;
    let boundEditorElement: HTMLElement | null = null;
    let boundKeyDown: ((event: KeyboardEvent) => void) | null = null;
    let boundInput: (() => void) | null = null;
    let initialMarkdown: string | undefined;
    let lastPublished = initial.current;

    /** 跳过初始化产生的格式差异，避免仅打开笔记就写回文件。 */
    const publish = (markdown: string) => {
      if (initialMarkdown === undefined) return;
      const next = markdown === initialMarkdown ? initial.current : markdown;
      if (next === lastPublished) return;
      lastPublished = next;
      change.current(next);
    };

    const timeout = window.setTimeout(() => setStatus("failed"), 10000);
    void import("vditor").then(({ default: VditorEditor }) => {
      if (disposed) return;
      const dark = useAppStore.getState().theme === "dark";
      instance = new VditorEditor(element, {
        mode: "ir",
        cdn: assets,
        lang: "zh_CN",
        theme: dark ? "dark" : "classic",
        value: initial.current,
        placeholder: "开始写作…",
        cache: { enable: false },
        toolbar: [],
        toolbarConfig: { hide: true },
        undoDelay: 150,
        hint: { emojiPath: `${assets}/dist/images/emoji` },
        link: { isOpen: false },
        preview: {
          theme: { current: dark ? "dark" : "light", path: themePath },
          markdown: { autoSpace: false, fixTermTypo: false, sanitize: true, codeBlockPreview: false },
          hljs: { enable: false },
        },
        input: (markdown) => { if (!disposed) publish(markdown); },
        after: () => {
          window.clearTimeout(timeout);
          if (!instance) return;
          if (disposed) {
            // 等初始化链执行完，再释放已经卸载的实例。
            queueMicrotask(() => instance?.destroy());
            return;
          }
          initialMarkdown = instance.getValue();
          editor.current = instance;
          // 监听挂在稳定的 host 上，Vditor 重建 .vditor-reset 时仍可接收事件。
          boundEditorElement = element;
          boundKeyDown = (event) => handleKeyDown(event);
          boundInput = () => handleInput();
          boundEditorElement?.addEventListener("keydown", boundKeyDown, true);
          boundEditorElement?.addEventListener("input", boundInput, true);
          boundEditorElement?.style.setProperty("--editor-bottom", "50vh");
          const isDark = useAppStore.getState().theme === "dark";
          instance.setTheme(isDark ? "dark" : "classic", isDark ? "dark" : "light", undefined, themePath);
          setStatus("ready");
        },
      });
    }).catch((err: unknown) => {
      window.clearTimeout(timeout);
      if (disposed) return;
      console.error("Vditor initialization failed:", err);
      setStatus("failed");
    });

    return () => {
      disposed = true;
      window.clearTimeout(timeout);
      if (instance && editor.current === instance) {
        // Vditor 的输入回调有延迟，切页前补读最后一次输入。
        publish(instance.getValue());
        instance.destroy();
        editor.current = null;
      }
      if (boundEditorElement && boundKeyDown) boundEditorElement.removeEventListener("keydown", boundKeyDown, true);
      if (boundEditorElement && boundInput) boundEditorElement.removeEventListener("input", boundInput, true);
    };
  }, []);

  useEffect(() => {
    const dark = theme === "dark";
    editor.current?.setTheme(dark ? "dark" : "classic", dark ? "dark" : "light", undefined, themePath);
  }, [theme]);

  return (
    <div className={`${style["live-editor"]}`}>
      {status === "failed" && (
        <p className={`${style["live-editor-status"]}`} role="status">
          即时编辑器加载失败，请切换到「源码」继续编辑。
        </p>
      )}
      <div
        ref={host}
        className={`${style["live-editor-host"]}`}
      />
      {slashMenu && slashCommands.length > 0 && (
        <div className={`${style["slash-menu"]}`} style={{ top: slashMenu.top, left: slashMenu.left }} role="listbox">
          {slashCommands.map((command, index) => (
            <button
              key={command.id}
              className={`${style["slash-item"]} ${index === slashSelected ? style.active : ""}`}
              onMouseDown={(event) => { event.preventDefault(); applySlashCommand(command); }}
              role="option"
              aria-selected={index === slashSelected}
            >
              <span className={`${style["slash-label"]}`}>{command.label}</span>
              <span className={`${style["slash-description"]}`}>{command.description}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
