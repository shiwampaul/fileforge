import {
  Code,
  Combine,
  FileCheck,
  FileText,
  FileType,
  Film,
  Hash,
  Image,
  Images,
  LayoutGrid,
  Lock,
  LockOpen,
  Minimize2,
  Presentation,
  Repeat,
  RotateCw,
  Scissors,
  Sheet,
  Stamp,
  Table,
  Trash2,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Code,
  Combine,
  FileCheck,
  FileText,
  FileType,
  Film,
  Hash,
  Image,
  Images,
  LayoutGrid,
  Lock,
  LockOpen,
  Minimize2,
  Presentation,
  Repeat,
  RotateCw,
  Scissors,
  Sheet,
  Stamp,
  Table,
  Trash2,
};

export function ToolIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? FileText;
  return <Icon className={className} strokeWidth={1.75} />;
}
