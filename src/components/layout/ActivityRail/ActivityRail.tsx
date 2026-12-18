import { Icon } from "../../common/Icon/Icon";
import { useAppStore } from "@/store/useAppStore";

const ITEMS = [
  { id: "files", icon: "files", title: "文件" },
  { id: "search", icon: "search", title: "搜索" },
  { id: "graph", icon: "graph", title: "关系图谱" },
  { id: "calendar", icon: "calendar", title: "日记" },
  { id: "tasks", icon: "task", title: "任务" },
  { id: "canvas", icon: "layers", title: "画布" },
];

export function ActivityRail() {
  const active = useAppStore((s) => s.activeRail);
  const setActiveRail = useAppStore((s) => s.setActiveRail);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const setPalette = useAppStore((s) => s.setPalette);
  const setSettings = useAppStore((s) => s.setSettings);
  const setRightTab = useAppStore((s) => s.setRightTab);
  const toggleRight = useAppStore((s) => s.toggleRight);

  const handle = (id: string) => {
    setActiveRail(id);
    if (id === "files") toggleSidebar();
    if (id === "search") setPalette(true);
    if (id === "graph") {
      setRightTab("graph");
      if (useAppStore.getState().rightCollapsed) toggleRight();
    }
  };

  return (
    <nav className="rail" aria-label="活动栏">
      {ITEMS.map((item) => (
        <button
          key={item.id}
          className={`rail-btn ${active === item.id ? "active" : ""}`}
          title={item.title}
          onClick={() => handle(item.id)}
        >
          <Icon name={item.icon} />
        </button>
      ))}
      <div className="rail-bottom">
        <button className="rail-btn" title="设置" onClick={() => setSettings(true)}>
          <Icon name="settings" />
        </button>
        <div className="rail-avatar" title="账户">B</div>
      </div>
    </nav>
  );
}
