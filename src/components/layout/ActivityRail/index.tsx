import { Icon } from "../../common/Icon";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui/button";
import style from "./style.module.less";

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
    if (id === "search") {
      setPalette(true);
      return;
    }
    setActiveRail(id);
    if (id === "files") toggleSidebar();
    if (id === "graph") {
      setRightTab("graph");
      if (useAppStore.getState().rightCollapsed) toggleRight();
    }
  };

  return (
    <nav className={`${style.rail}`} data-island-panel="rail" aria-label="活动栏">
      {ITEMS.map((item) => (
        <Button
          variant="ghost"
          size="icon"
          key={item.id}
          className={`${style["rail-btn"]} ${item.id !== "search" && active === item.id ? style.active : ""}`}
          title={item.title}
          onClick={() => handle(item.id)}
        >
          <Icon name={item.icon} />
        </Button>
      ))}
      <div className={`${style["rail-bottom"]}`}>
        <Button variant="ghost" size="icon" className={`${style["rail-btn"]}`} title="设置" onClick={() => setSettings(true)}>
          <Icon name="settings" />
        </Button>
        <div className={`${style["rail-avatar"]}`} title="账户">B</div>
      </div>
    </nav>
  );
}
