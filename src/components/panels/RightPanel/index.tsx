import { Icon } from "../../common/Icon";
import { useAppStore } from "@/store/useAppStore";
import type { RightPanelTab } from "@/types";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import style from "./style.module.less";

const TABS: { id: RightPanelTab; icon: string; title: string }[] = [
  { id: "outline", icon: "list", title: "大纲" },
  { id: "links", icon: "link", title: "链接" },
];

export function RightPanel() {
  const rightTab = useAppStore((s) => s.rightTab);
  const setRightTab = useAppStore((s) => s.setRightTab);
  const rendered = useAppStore((s) => s.rendered);
  const backlinks = useAppStore((s) => s.backlinks);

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
            {backlinks.map((b) => (
              <div className={`${style.bl}`} key={b.path}>
                <div className={`${style["bl-t"]}`}><Icon name="arrow" size={14} />{b.title}</div>
                <div className={`${style["bl-s"]}`}>{b.preview}</div>
              </div>
            ))}
            {!backlinks.length && <div style={{ fontSize: 11.5, color: "var(--fg-3)" }}>暂无反向链接</div>}
          </>
        )}
      </div>
    </aside>
  );
}
