import { Icon } from "./Icon";
import { useAppStore } from "@/store/useAppStore";

/** 显示可横向滚动的笔记标签，并固定新建按钮。 */
export function TabBar() {
  const tabs = useAppStore((s) => s.tabs);
  const activePath = useAppStore((s) => s.activePath);
  const openNote = useAppStore((s) => s.openNote);
  const closeTab = useAppStore((s) => s.closeTab);
  const createNote = useAppStore((s) => s.createNote);

  return (
    <div className="tabs">
      <div className="tab-list">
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
