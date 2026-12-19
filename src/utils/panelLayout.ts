const SIDEBAR_MIN = 190;
const SIDEBAR_MAX = 360;
const RIGHT_PANEL_MIN = 220;
const RIGHT_PANEL_MAX = 560;

/** 读取面板布局，并兼容旧版本保存的像素宽度。 */
export function readPanelLayout(): Record<string, number> {
  try {
    const saved = localStorage.getItem("lumen.workspace.layout");
    if (saved) {
      const layout = JSON.parse(saved) as Record<string, number>;
      if (isPanelLayout(layout)) return layout;
    }
    const width = Math.max(window.innerWidth, 900);
    const sidebar = clamp(Number(localStorage.getItem("lumen.sidebar.width")) || 248, SIDEBAR_MIN, SIDEBAR_MAX);
    const right = clamp(Number(localStorage.getItem("lumen.rightpanel.width")) || 520, RIGHT_PANEL_MIN, RIGHT_PANEL_MAX);
    const available = Math.max(width - 52, 1);
    const main = Math.max(available - sidebar - right, 240);
    const total = 52 + sidebar + main + right;
    return { rail: 52 / total * 100, sidebar: sidebar / total * 100, main: main / total * 100, right: right / total * 100 };
  } catch {
    return { rail: 5, sidebar: 20, main: 55, right: 20 };
  }
}

/** 验证保存的布局包含当前面板，并且百分比总和有效。 */
function isPanelLayout(layout: Record<string, number>): boolean {
  const values = ["rail", "sidebar", "main", "right"].map((id) => layout[id]);
  return values.every((value) => Number.isFinite(value) && value >= 0)
    && Math.abs(values.reduce((sum, value) => sum + value, 0) - 100) < 0.5;
}

/** 将面板宽度限制在当前面板允许的范围内。 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
