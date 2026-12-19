import { Icon } from "../../common/Icon";
import { useAppStore } from "@/store/useAppStore";
import { isTauri } from "@/core/ipc";
import type { LayoutMode } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import style from "./style.module.less";

const SECTIONS = [
  { id: "appearance", name: "外观", icon: "spark" },
  { id: "editor", name: "编辑器", icon: "file" },
  { id: "plugins", name: "插件", icon: "puzzle" },
  { id: "about", name: "关于", icon: "book" },
] as const;

/** 展示布局预览，并标记当前选中的布局。 */
function LayoutCard({ mode, title, desc }: { mode: LayoutMode; title: string; desc: string }) {
  const layout = useAppStore((s) => s.layout);
  const setLayout = useAppStore((s) => s.setLayout);
  return (
    <Button variant="ghost" className={`${style["layout-card"]} !h-auto items-stretch ${layout === mode ? style.active : ""}`} data-layout={mode} aria-pressed={layout === mode} onClick={() => setLayout(mode)}>
      <div className={`${style["layout-thumb"]}`}><span className={`${style["lt-rail"]}`} /><span className={`${style["lt-side"]}`} /><span className={`${style["lt-main"]}`}><i /><i /><i /></span></div>
      <div className={`${style["layout-name"]}`}>{title}<span className={`${style["layout-check"]}`}>{layout === mode && <Icon name="check" size={13} />}</span></div>
      <div className={`${style["layout-desc"]}`}>{desc}</div>
    </Button>
  );
}

/** 显示应用设置，并保留当前选中的设置分类。 */
export function Settings() {
  const open = useAppStore((s) => s.settingsOpen);
  const setSettings = useAppStore((s) => s.setSettings);
  const section = useAppStore((s) => s.settingsSection);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const plugins = useAppStore((s) => s.plugins);
  const togglePlugin = useAppStore((s) => s.togglePlugin);
  const loadPlugins = useAppStore((s) => s.loadPlugins);
  const vaultRoot = useAppStore((s) => s.vaultRoot);
  const setVaultRoot = useAppStore((s) => s.setVaultRoot);

  /** 选择新的笔记目录，并保存存储路径。 */
  const pickVault = async () => {
    try {
      if (isTauri()) {
        const { open } = await import("@tauri-apps/plugin-dialog");
        const dir = await open({ directory: true, multiple: false, title: "选择笔记存储位置" });
        if (typeof dir === "string") await setVaultRoot(dir);
      } else {
        const dir = window.prompt("输入新的笔记存储目录", vaultRoot);
        if (dir && dir.trim()) await setVaultRoot(dir.trim());
      }
    } catch (err) {
      console.error("pick vault failed:", err);
    }
  };

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={setSettings}>
      <DialogContent showCloseButton={false} className={`${style["settings-win"]} !max-w-[780px] p-0`}>
        <header className={`${style["settings-top"]}`}>
          <div className={`${style["settings-heading"]}`}><span className={`${style["settings-icon"]}`}><Icon name="settings" size={17} /></span><h2 id="settings-title">设置</h2></div>
          <div className={`${style["settings-actions"]}`}>
            <kbd>Esc</kbd>
            <Button variant="ghost" size="icon" className={`${style["settings-close"]}`} title="关闭设置 (Esc)" aria-label="关闭设置" autoFocus onClick={() => setSettings(false)}><Icon name="x" size={18} /></Button>
          </div>
        </header>
        <nav className={`${style["settings-nav"]}`} aria-label="设置分类">
          {SECTIONS.map((s) => (
            <Button variant="ghost" size="sm" key={s.id} className={`${style["set-nav-item"]} ${section === s.id ? style.active : ""}`} aria-current={section === s.id ? "true" : undefined} onClick={() => setSettings(true, s.id)}>
              <Icon name={s.icon} size={15} />{s.name}
            </Button>
          ))}
        </nav>
        <div className={`${style["settings-content"]}`}>
          <div className={`${style["settings-body"]}`} key={section}>
            <h3 className={`${style["settings-section-heading"]}`}>{SECTIONS.find((s) => s.id === section)?.name}</h3>
            {section === "appearance" && (
              <>
                <div className={`${style["set-section"]}`}>
                  <p className={`${style["set-section-title"]}`}>布局模式</p>
                  <p className={`${style["set-section-desc"]}`}>选择工作区内各面板的排列样式。</p>
                  <div className={`${style["layout-grid"]}`}>
                    <LayoutCard mode="island" title="浮岛布局" desc="圆角面板之间留出间距" />
                    <LayoutCard mode="classic" title="经典布局" desc="相邻面板通过细线分隔" />
                  </div>
                </div>
                <div className={`${style["set-section"]}`}>
                  <p className={`${style["set-section-title"]}`}>主题</p>
                  <div className={`${style.seg}`}>
                    <Button variant="ghost" size="sm" className={theme === "dark" ? "active" : ""} aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}><Icon name="moon" size={14} />深色</Button>
                    <Button variant="ghost" size="sm" className={theme === "light" ? "active" : ""} aria-pressed={theme === "light"} onClick={() => setTheme("light")}><Icon name="sun" size={14} />浅色</Button>
                  </div>
                </div>
                <div className={`${style["set-section"]}`}>
                  <p className={`${style["set-section-title"]}`}>笔记本存储位置</p>
                  <p className={`${style["set-section-desc"]}`}>所有笔记以纯 .md 文件保存在该目录，可随时更换到其他位置。</p>
                  <div className={`${style["set-path"]}`}>
                    <Icon name="folder" size={15} />
                    <span className={`${style["set-path-val"]}`} title={vaultRoot}>{vaultRoot || "—"}</span>
                    <Button variant="outline" size="sm" className={`${style["btn-ghost"]}`} onClick={() => void pickVault()}>
                      <Icon name="folder" size={13} />更改位置
                    </Button>
                  </div>
                </div>
              </>
            )}
            {section === "editor" && (
              <div className={`${style["set-section"]}`}>
                <p className={`${style["set-section-title"]}`}>编辑体验</p>
                <div className={`${style["set-row"]}`}><div><div className={`${style["set-row-label"]}`}>Rust 解析内核</div><div className={`${style["set-row-desc"]}`}>Markdown 解析与渲染在 Rust 侧完成</div></div><Badge className={`${style.pill} ${style.green}`}>已启用</Badge></div>
                <div className={`${style["set-row"]}`}><div><div className={`${style["set-row-label"]}`}>自动保存</div><div className={`${style["set-row-desc"]}`}>停止输入 400ms 后写入磁盘</div></div><Badge className={`${style.pill} ${style.green}`}>已启用</Badge></div>
                <div className={`${style["set-row"]}`}><div><div className={`${style["set-row-label"]}`}>字体</div><div className={`${style["set-row-desc"]}`}>正文与代码区分</div></div><span style={{ fontSize: 11.5, color: "var(--fg-2)" }}>Inter / JetBrains Mono</span></div>
              </div>
            )}
            {section === "plugins" && (
              <div className={`${style["set-section"]}`}>
                <p className={`${style["set-section-title"]}`}>插件</p>
                <p className={`${style["set-section-desc"]}`}>插件位于 Vault/.lumen/plugins/，通过 manifest.json 声明扩展点。</p>
                <Button variant="outline" size="sm" className={`${style["btn-ghost"]} ${style["set-rescan"]}`} onClick={loadPlugins}>重新扫描插件</Button>
                {plugins.map((p) => (
                  <div className={`${style["plugin-item"]}`} key={p.id}>
                    <Icon name="puzzle" size={18} />
                    <div className={`${style["plugin-meta"]}`}>
                      <div className={`${style["plugin-name"]}`}>{p.name} <span style={{ color: "var(--fg-3)", fontWeight: 400 }}>v{p.version}</span></div>
                      <div className={`${style["plugin-desc"]}`}>{p.description || p.id}</div>
                    </div>
                    <Switch checked={p.enabled} aria-label={p.name} onCheckedChange={(checked) => togglePlugin(p.id, checked)} />
                  </div>
                ))}
                {!plugins.length && <div style={{ fontSize: 12, color: "var(--fg-3)" }}>未发现插件</div>}
              </div>
            )}
            {section === "about" && (
              <div className={`${style["set-section"]}`} style={{ textAlign: "center", padding: "30px 0" }}>
                <div className={`${style["app-mark"]}`} style={{ width: 44, height: 44, margin: "0 auto 14px", borderRadius: 13 }}><Icon name="spark" size={22} /></div>
                <p className={`${style["set-section-title"]}`} style={{ fontSize: 16 }}>Luz</p>
                <p className={`${style["set-section-desc"]}`}>本地优先的 Markdown 笔记工具 · v0.1.0</p>
                <p className={`${style["set-section-desc"]}`}>Tauri 2 · React · Tailwind · Rust core</p>
              </div>
            )}
          </div>
          <div className={`${style["set-foot"]}`}><span>更改自动保存</span><span>Luz v0.1.0</span></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
