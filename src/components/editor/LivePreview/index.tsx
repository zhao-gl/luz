import { useEffect, useRef, type MouseEvent } from "react";
import { createEditor, type EditorController } from "open-obs-editor";
import style from "../Editor/style.module.less";

interface Props {
  value: string;
  onChange: (value: string) => void;
}

/** 在 React 容器中挂载 Markdown 编辑器，并同步草稿与主题。 */
export function LivePreview({ value, onChange }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorController | null>(null);
  const change = useRef(onChange);
  const initial = useRef(value);
  useEffect(() => { change.current = onChange; }, [onChange]);

  useEffect(() => {
    if (!host.current) return;
    let lastPublished = initial.current;
    const instance = createEditor({
      parent: host.current,
      ariaLabel: "笔记 Markdown 编辑器",
      doc: initial.current,
      livePreview: true,
      onChange: (next) => {
        if (next === lastPublished) return;
        lastPublished = next;
        change.current(next);
      },
    });
    // 初始光标默认位于文档开头，会让首行标题一直保持 Markdown 源码态。
    instance.view.dispatch({ selection: { anchor: initial.current.length } });
    editor.current = instance;
    return () => {
      instance.destroy();
      if (editor.current === instance) editor.current = null;
    };
  }, []);

  useEffect(() => {
    if (!editor.current || editor.current.getValue() === value) return;
    editor.current.setValue(value);
  }, [value]);

  /** 将末行下方的编辑器留白点击映射到文档末尾。 */
  const handleBlankAreaMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element) || !event.target.closest(".cm-scroller")) return;
    const lines = host.current?.querySelectorAll<HTMLElement>(".cm-line");
    const lastLine = lines && lines.length > 0 ? lines.item(lines.length - 1) : null;
    if (lastLine && event.clientY < lastLine.getBoundingClientRect().bottom) return;

    event.preventDefault();
    const view = editor.current?.view;
    if (!view) return;
    view.dispatch({ selection: { anchor: view.state.doc.length } });
    view.focus();
  };

  return <div ref={host} className={style["live-editor-host"]} onMouseDown={handleBlankAreaMouseDown} />;
}
