import { Icon } from "../../common/Icon";
import { useAppStore } from "@/store/useAppStore";
import type { RightPanelTab } from "@/types";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import style from "./style.module.less";

const TABS: { id: RightPanelTab; icon: string; title: string }[] = [
  { id: "outline", icon: "list", title: "大纲" },
  { id: "links", icon: "link", title: "链接" },
  { id: "graph", icon: "graph", title: "图谱" },
  { id: "info", icon: "file", title: "信息" },
];

export function RightPanel() {
  const rightTab = useAppStore((s) => s.rightTab);
  const setRightTab = useAppStore((s) => s.setRightTab);
  const rendered = useAppStore((s) => s.rendered);
  const backlinks = useAppStore((s) => s.backlinks);
  const note = useAppStore((s) => s.notes.find((n) => n.path === s.activePath));

  /** 滚动编辑区到对应标题，并兼容即时编辑和只读预览两种 DOM。 */
  const scrollToHeading = (anchor: string, index: number) => {
    const target = document.getElementById(anchor)
      ?? document.querySelectorAll<HTMLElement>(".doc-body h1, .doc-body h2, .doc-body h3, .doc-body h4, .doc-body h5, .doc-body h6, .live-editor h1, .live-editor h2, .live-editor h3, .live-editor h4, .live-editor h5, .live-editor h6")[index];
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <aside className={`${style.rightpanel}`} data-island-panel="rightpanel" aria-label="右侧面板">
      <Tabs value={rightTab} onValueChange={(value) => setRightTab(value as RightPanelTab)} className={`${style["right-tabs"]}`}>
        <TabsList variant="line" className={`${style["rp-tabs"]}`}>
          {TABS.map((t) => (
            <TabsTrigger key={t.id} value={t.id} className={`${style["rp-tab"]}`} title={t.title}>
              <Icon name={t.icon} size={15} />
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className={`${style["rp-body"]}`}>
        {rightTab === "outline" && (
          <>
            <div className={`${style["rp-title"]}`}>本页大纲</div>
            {(rendered?.headings ?? []).map((h, i) => (
              <div
                className={`${style["ol-item"]} ${i === 0 ? style.active : ""}`}
                style={{ paddingLeft: `${8 + Math.max(h.level - 1, 0) * 12}px` }}
                key={h.anchor}
                onClick={() => scrollToHeading(h.anchor, i)}
              >
                <span className={`${style["ol-dot"]}`} />{h.text}
              </div>
            ))}
            {!rendered?.headings.length && <div style={{ fontSize: 11.5, color: "var(--fg-3)" }}>暂无标题</div>}
          </>
        )}
        {rightTab === "links" && (
          <>
            <div className={`${style["rp-title"]}`}>反向链接 <span>{backlinks.length}</span></div>
            {backlinks.map((b) => (
              <div className={`${style.bl}`} key={b.path}>
                <div className={`${style["bl-t"]}`}><Icon name="arrow" size={14} />{b.title}</div>
                <div className={`${style["bl-s"]}`}>{b.preview}</div>
              </div>
            ))}
            {!backlinks.length && <div style={{ fontSize: 11.5, color: "var(--fg-3)" }}>暂无反向链接</div>}
          </>
        )}
        {rightTab === "graph" && (
          <>
            <div className={`${style["rp-title"]}`}>本地图谱</div>
            <div className={`${style.graph}`}>
              <svg viewBox="0 0 240 120" style={{ width: "100%", height: 118 }}>
                <g stroke="rgba(167,139,250,.28)" strokeWidth="1">
                  <line x1="120" y1="60" x2="55" y2="30" /><line x1="120" y1="60" x2="185" y2="35" />
                  <line x1="120" y1="60" x2="70" y2="96" /><line x1="120" y1="60" x2="170" y2="92" />
                  <line x1="55" y1="30" x2="185" y2="35" /><line x1="70" y1="96" x2="170" y2="92" />
                </g>
                <circle cx="120" cy="60" r="9" fill="var(--accent)" />
                <circle cx="55" cy="30" r="5" fill="var(--mint)" />
                <circle cx="185" cy="35" r="6" fill="var(--amber)" />
                <circle cx="70" cy="96" r="5" fill="var(--rose)" />
                <circle cx="170" cy="92" r="5" fill="var(--mint)" />
              </svg>
            </div>
            <p style={{ fontSize: 11, color: "var(--fg-3)", textAlign: "center" }}>基于 [[双链]] 自动生成</p>
          </>
        )}
        {rightTab === "info" && (
          <>
            <div className={`${style["rp-title"]}`}>文件信息</div>
            <div className={`${style.prop}`} style={{ margin: "10px 0" }}><span className={`${style.pk}`}>路径</span><span className={`${style.pv}`} style={{ fontSize: 11.5 }}>{note?.path ?? "-"}</span></div>
            <div className={`${style.prop}`} style={{ margin: "10px 0" }}><span className={`${style.pk}`}>字数</span><span className={`${style.pv}`} style={{ fontSize: 11.5 }}>{rendered?.wordCount ?? 0}</span></div>
            <div className={`${style.prop}`} style={{ margin: "10px 0" }}><span className={`${style.pk}`}>链接</span><span className={`${style.pv}`} style={{ fontSize: 11.5 }}>{rendered?.links.length ?? 0}</span></div>
            <div className={`${style.prop}`} style={{ margin: "10px 0" }}><span className={`${style.pk}`}>格式</span><span className={`${style.pv}`} style={{ fontSize: 11.5 }}>Markdown · UTF-8</span></div>
          </>
        )}
      </div>
    </aside>
  );
}
