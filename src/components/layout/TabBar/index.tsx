import { useEffect, useRef, useState } from "react";
import { Icon } from "../../common/Icon";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui/button";
import style from "./style.module.less";

/** 显示可横向滚动的笔记标签，并固定新建按钮。 */
export function TabBar() {
  const tabs = useAppStore((s) => s.tabs);
  const activePath = useAppStore((s) => s.activePath);
  const openNote = useAppStore((s) => s.openNote);
  const closeTab = useAppStore((s) => s.closeTab);
  const createNote = useAppStore((s) => s.createNote);
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrollRatio, setScrollRatio] = useState(1);

  /** 根据标签列表的滚动位置更新底部的细滚动指示器。 */
  const updateScrollIndicator = () => {
    const list = listRef.current;
    if (!list) return;
    const overflow = list.scrollWidth - list.clientWidth;
    setScrollProgress(overflow > 0 ? list.scrollLeft / overflow : 0);
    setScrollRatio(overflow > 0 ? list.clientWidth / list.scrollWidth : 1);
  };

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    updateScrollIndicator();

    /** 将普通鼠标滚轮转换成横向滚动，保留触控板横滑与缩放快捷键。 */
    const scrollTabs = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? list.clientWidth : 1;
      const previous = list.scrollLeft;
      list.scrollLeft += event.deltaY * scale;
      if (list.scrollLeft !== previous) event.preventDefault();
    };

    list.addEventListener("wheel", scrollTabs, { passive: false });
    list.addEventListener("scroll", updateScrollIndicator, { passive: true });
    window.addEventListener("resize", updateScrollIndicator);
    return () => {
      list.removeEventListener("wheel", scrollTabs);
      list.removeEventListener("scroll", updateScrollIndicator);
      window.removeEventListener("resize", updateScrollIndicator);
    };
  }, []);

  useEffect(() => { updateScrollIndicator(); }, [tabs.length]);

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
    <div className={`${style.tabs}`} data-island-panel="tabs">
      <div className={`${style["tab-list"]}`} ref={listRef}>
        {tabs.map((tab) => (
          <div
            key={tab.path}
            className={`${style.tab} ${activePath === tab.path ? style.active : ""} ${tab.unsaved ? style.unsaved : ""}`}
            title={tab.unsaved ? "有未保存的更改" : tab.path}
            onClick={() => openNote(tab.path)}
          >
            <Icon name="file" size={14} />
            <span className={`${style["tab-label"]}`}>{tab.title}</span>
            <span className={`${style.unsaved}`} />
            <Button
              variant="ghost"
              size="icon-sm"
              className={`${style["tab-x"]}`}
              title="关闭"
              onClick={(e) => { e.stopPropagation(); closeTab(tab.path); }}
            >
              <Icon name="x" size={11} />
            </Button>
          </div>
        ))}
        <Button
          variant="ghost"
          size="icon-sm"
          className={`${style["tab-add"]}`}
          title="新建笔记 (⌘N)"
          onClick={() => void createNote()}
        >
          <Icon name="plus" size={14} />
        </Button>
      </div>
      {scrollRatio < 1 && (
        <div className={`${style["scroll-indicator"]}`} aria-hidden="true">
          <span
            className={`${style["scroll-thumb"]}`}
            style={{ width: `${scrollRatio * 100}%`, left: `${scrollProgress * (1 - scrollRatio) * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}
