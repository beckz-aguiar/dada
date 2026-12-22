import * as L from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/** Só os ícones usados pelo conteúdo e pela personalização entram aqui. */
const ICONS: Record<string, LucideIcon> = {
  Shapes: L.Shapes, Database: L.Database, Workflow: L.Workflow, ChartColumn: L.ChartColumn, Gauge: L.Gauge,
  GitBranch: L.GitBranch, Code: L.Code, Sigma: L.Sigma, FlaskConical: L.FlaskConical, BrainCircuit: L.BrainCircuit,
  Rocket: L.Rocket, Flame: L.Flame, CalendarCheck: L.CalendarCheck, Trophy: L.Trophy, Sparkles: L.Sparkles,
  Flag: L.Flag, Zap: L.Zap, Brain: L.Brain, Layers: L.Layers, Network: L.Network,
  Store: L.Store, Clapperboard: L.Clapperboard, Hospital: L.Hospital,
  Star: L.Star, Lightbulb: L.Lightbulb, Bookmark: L.Bookmark, Key: L.Key, Cloud: L.Cloud, Bug: L.Bug, Table: L.Table2, Coffee: L.Coffee,
};
export const CARD_ICONS = ['Lightbulb', 'Star', 'Bookmark', 'Key', 'Database', 'Table', 'Code', 'Sigma', 'ChartColumn', 'GitBranch', 'Cloud', 'Bug', 'Coffee', 'Brain', 'Rocket', 'Flame'];
export const hasIcon = (name: string) => name in ICONS;

export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const C = ICONS[name] ?? L.Shapes;
  return <C size={size} aria-hidden />;
}
