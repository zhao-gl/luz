import { useEffect, useRef } from "react";
import { Icon } from "../../common/Icon/Icon";
import { useAppStore } from "@/store/useAppStore";

/** 显示可横向滚动的笔记标签，并固定新建按钮。 */
export function TabBar() {
  const tabs = useAppStore((s) => s.tabs);
  const activePath = useAppStore((s) => s.activePath);
  const openNote = useAppStore((s) => s.openNote);
  const closeTab = useAppStore((s) => s.closeTab);
  const createNote = useAppStore((s) => s.createNote);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    /** 将普通鼠标滚轮转换成横向滚动，保留触控板横滑与缩放快捷键。 */
    const scrollTabs = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? list.clientWidth : 1;
      const previous = list.scrollLeft;
      list.scrollLeft += event.deltaY * scale;
      if (list.scrollLeft !== previous) event.preventDefault();
    };

    list.addEventListener("wheel", scrollTabs, { passive: false });
    return () => list.removeEventListener("wheel", scrollTabs);
  }, []);

  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector(".tab.active");
    if (!list || !active) return;
    const viewport = list.getBoundingClientRect();
    const tab = active.getBoundingClientRect();
    if (tab.left < viewport.left) list.scrollLeft += tab.left - viewport.left;
    else if (tab.right > viewport.right) list.scrollLeft += tab.right - viewport.right;
  }, [activePath]);

  return (
    <div className="tabs">
      <div className="tab-list" ref={listRef}>
        {tabs.map((tab) => (
          <div
            key={tab.path}
            className={`tab ${activePath === tab.path ? "active" : ""} ${tab.unsaved ? "unsaved" : ""}`}
            title={tab.unsaved ? "有未保存的更改" : tab.path}
            onClick={() => openNote(tab.path)}
          >
            <Icon name="file" size={14} />
            <span className="tab-label">{tab.title}</span>
            <span className="unsaved" />
            <button
              className="tab-x"
              title="关闭"
              onClick={(e) => { e.stopPropagation(); closeTab(tab.path); }}
            >
              <Icon name="x" size={11} />
            </button>
          </div>
        ))}
      </div>
      <button
        className="tab-add"
        title="新建笔记 (⌘N)"
        onClick={() => void createNote()}
      >
        <Icon name="plus" size={14} />
      </button>
    </div>
  );
}
