import type { LucideIcon } from 'lucide-react';
import {
  Atom,
  BarChart3,
  Binary,
  BookOpen,
  Bot,
  Boxes,
  Compass,
  FolderKanban,
  Gauge,
  GitBranch,
  Layers,
  Sliders,
  Target,
  Zap,
} from 'lucide-react';

export type LabDomain = 'quantum' | 'electronics';

export interface LabNavItem {
  label: string;
  to: string;
  icon: LucideIcon;
}

export interface LabNavSection {
  title: 'Learn' | 'Build' | 'Projects';
  items: LabNavItem[];
}

/** Every page a student should find, grouped under Learn, Build, Projects. */
export const LAB_NAV_BY_DOMAIN: Record<LabDomain, LabNavSection[]> = {
  quantum: [
    {
      title: 'Learn',
      items: [
        { label: 'Fundamentals', to: '/quantum-lab/quantum/fundamentals', icon: BookOpen },
        { label: 'Qubits & Bloch', to: '/quantum-lab/quantum/qubits', icon: Compass },
        { label: 'Gates', to: '/quantum-lab/quantum/gates', icon: Sliders },
      ],
    },
    {
      title: 'Build',
      items: [
        { label: 'Circuit Studio', to: '/quantum-lab/quantum/circuit-studio', icon: Atom },
        { label: 'Algorithms', to: '/quantum-lab/quantum/algorithms', icon: GitBranch },
        { label: 'Measurement', to: '/quantum-lab/quantum/measurement', icon: BarChart3 },
        { label: 'Challenges', to: '/quantum-lab/challenges', icon: Target },
      ],
    },
    {
      title: 'Projects',
      items: [
        { label: 'My Projects', to: '/quantum-lab/my-projects', icon: FolderKanban },
        { label: 'AI Assistant', to: '/quantum-lab/ai-assistant', icon: Bot },
      ],
    },
  ],
  electronics: [
    {
      title: 'Learn',
      items: [
        { label: 'Components', to: '/quantum-lab/electronics/components', icon: Boxes },
      ],
    },
    {
      title: 'Build',
      items: [
        { label: 'Circuit Designer', to: '/quantum-lab/electronics/circuit-designer', icon: Zap },
        { label: 'Simulator', to: '/quantum-lab/electronics/simulator', icon: Gauge },
        { label: 'Digital Logic', to: '/quantum-lab/electronics/digital-logic', icon: Binary },
        { label: 'PCB Studio', to: '/quantum-lab/electronics/pcb-studio', icon: Layers },
      ],
    },
    {
      title: 'Projects',
      items: [
        { label: 'My Projects', to: '/quantum-lab/my-projects', icon: FolderKanban },
      ],
    },
  ],
};

export const EDITOR_ROUTE_SEGMENTS = [
  'circuit-studio',
  'circuit-designer',
  'simulator',
  'digital-logic',
  'pcb-studio',
  'analysis',
];
