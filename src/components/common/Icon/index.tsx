import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  Code,
  Eye,
  File,
  FilePlus,
  Files,
  Folder,
  FolderPlus,
  Layers,
  Link,
  List,
  ListTodo,
  Maximize,
  Minimize,
  Moon,
  Ellipsis,
  Network,
  PanelRight,
  Pencil,
  Plus,
  Puzzle,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash,
  X,
  type LucideIcon,
} from "lucide-react";
import type { SVGProps } from "react";
import style from "./style.module.less";

const ICONS: Record<string, LucideIcon> = {
  spark: Sparkles,
  files: Files,
  search: Search,
  graph: Network,
  calendar: CalendarDays,
  task: ListTodo,
  layers: Layers,
  settings: Settings,
  chevron: ChevronDown,
  filePlus: FilePlus,
  folderPlus: FolderPlus,
  trash: Trash,
  more: Ellipsis,
  panelRight: PanelRight,
  sun: Sun,
  moon: Moon,
  plus: Plus,
  x: X,
  link: Link,
  list: List,
  check: Check,
  arrow: ArrowUpRight,
  folder: Folder,
  file: File,
  book: BookOpen,
  min: Minimize,
  max: Maximize,
  puzzle: Puzzle,
  code: Code,
  eye: Eye,
  pen: Pencil,
  edit: Pencil,
};

/** 根据图标名称渲染 Lucide 图标，并保留项目原有的调用接口。 */
export function Icon({ name, size = 16, className, ...rest }: { name: string; size?: number } & SVGProps<SVGSVGElement>) {
  const IconComponent = ICONS[name] ?? File;

  return (
    <IconComponent
      className={[style.icon, className].filter(Boolean).join(" ")}
      size={size}
      strokeWidth={1.8}
      aria-hidden="true"
      {...rest}
    />
  );
}
