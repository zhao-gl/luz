export type NodeKind = "file" | "folder";

export interface VaultNode {
  id: string;
  name: string;
  path: string;
  kind: NodeKind;
  children?: VaultNode[];
  modified: number;
}

export interface Note {
  id: string;
  title: string;
  path: string;
  content: string;
  modified: number;
  created: number;
}

export interface Heading {
  level: number;
  text: string;
  anchor: string;
}

export interface RenderedNote {
  html: string;
  headings: Heading[];
  links: string[];
  wordCount: number;
}

export interface SearchHit {
  path: string;
  title: string;
  snippet: string;
  score: number;
}

export interface SearchResult {
  query: string;
  total: number;
  hits: SearchHit[];
}

export type Contribution =
  | { type: "command"; id: string; title: string; shortcut?: string }
  | { type: "panelView"; id: string; title: string; icon: string }
  | { type: "markdownProcessor"; id: string; entry: string }
  | { type: "theme"; id: string; name: string; entry: string }
  | { type: "slashCommand"; id: string; trigger: string; title: string };

export interface PluginInfo {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  enabled: boolean;
  status: "loaded" | "disabled" | "error";
  contributions: Contribution[];
  path: string;
}

export type LayoutMode = "island" | "classic";
export type Theme = "dark" | "light";
export type RightPanelTab = "outline" | "links" | "graph" | "info";
export type EditorMode = "edit" | "source" | "preview";

export interface CtxItem {
  label?: string;
  icon?: string;
  divider?: boolean;
  danger?: boolean;
  onClick?: () => void;
}

export interface CtxMenuState {
  x: number;
  y: number;
  items: CtxItem[];
}
