import { useEffect, useRef, useState } from "react";
import type Vditor from "vditor";
import { useAppStore } from "@/store/useAppStore";
import "vditor/dist/index.css";

const assets = `${import.meta.env.BASE_URL}vditor`;
const themePath = `${assets}/dist/css/content-theme`;

interface Props {
  value: string;
  onChange: (value: string) => void;
}

/** 挂载单篇笔记的即时编辑器，按 Markdown 原文向外提交修改。 */
export function LivePreview({ value, onChange }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Vditor | null>(null);
  const initial = useRef(value);
  const change = useRef(onChange);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const theme = useAppStore((s) => s.theme);

  useEffect(() => { change.current = onChange; }, [onChange]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let disposed = false;
    let instance: Vditor | undefined;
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
    };
  }, []);

  useEffect(() => {
    const dark = theme === "dark";
    editor.current?.setTheme(dark ? "dark" : "classic", dark ? "dark" : "light", undefined, themePath);
  }, [theme]);

  return (
    <div className="live-editor">
      {status !== "ready" && (
        <p className="live-editor-status" role="status">
          {status === "loading" ? "正在加载编辑器…" : "即时编辑器加载失败，请切换到「源码」继续编辑。"}
        </p>
      )}
      <div ref={host} />
    </div>
  );
}
