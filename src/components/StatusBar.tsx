import { useAppStore } from "@/store/useAppStore";

/** 展示保存状态和笔记统计，窄编辑区优先显示关键信息。 */
export function StatusBar() {
  const rendered = useAppStore((s) => s.rendered);
  const notes = useAppStore((s) => s.notes);
  const activePath = useAppStore((s) => s.activePath);
  const tabs = useAppStore((s) => s.tabs);
  const activeTab = tabs.find((t) => t.path === activePath);

  return (
    <footer className="statusbar">
      <div className="sb-l">
        <span className="sb-item"><IconDot /> {activeTab?.unsaved ? "未保存" : "已保存"}</span>
        <span className="sb-sep" />
        <span className="sb-item">{rendered?.links.length ?? 0} 条链接</span>
      </div>
      <div className="sb-r">
        <span className="sb-item">{rendered?.wordCount ?? 0} 字</span>
        <span className="sb-sep sb-detail" />
        <span className="sb-item sb-detail">UTF-8</span>
        <span className="sb-item sb-detail">Markdown</span>
        <span className="sb-sep sb-detail" />
        <span className="sb-item sb-detail">{notes.length} 篇笔记</span>
      </div>
    </footer>
  );
}

/** 绘制保存状态旁的圆点标记。 */
function IconDot() {
  return <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--mint)", display: "inline-block" }} />;
}
