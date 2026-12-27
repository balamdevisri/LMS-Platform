import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  Atom,
  Award,
  BarChart3,
  Binary,
  BookOpen,
  Bot,
  Boxes,
  Compass,
  Cpu,
  FileBarChart2,
  FolderKanban,
  Gauge,
  GitBranch,
  Home,
  Layers,
  Route,
  Sliders,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';

export interface LabNavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  badge?: string;
}

export interface LabNavSection {
  title: string;
  items: LabNavItem[];
}

export const LAB_NAV_SECTIONS: LabNavSection[] = [
  {
    title: 'Overview',
    items: [
      { label: 'Lab Dashboard', to: '/quantum-lab', icon: Home },
    ],
  },
  {
    title: 'Quantum Technology',
    items: [
      { label: 'Quantum Hub', to: '/quantum-lab/quantum', icon: Atom },
      { label: 'Fundamentals', to: '/quantum-lab/quantum/fundamentals', icon: BookOpen },
      { label: 'Qubits & Bloch', to: '/quantum-lab/quantum/qubits', icon: Compass },
      { label: 'Gate Explorer', to: '/quantum-lab/quantum/gates', icon: Sliders },
      { label: 'Circuit Studio', to: '/quantum-lab/quantum/circuit-studio', icon: Sparkles, badge: 'Live' },
      { label: 'Algorithms', to: '/quantum-lab/quantum/algorithms', icon: GitBranch },
      { label: 'Measurement', to: '/quantum-lab/quantum/measurement', icon: BarChart3 },
    ],
  },
  {
    title: 'Electronics Engineering',
    items: [
      { label: 'Electronics Hub', to: '/quantum-lab/electronics', icon: Cpu },
      { label: 'Components', to: '/quantum-lab/electronics/components', icon: Boxes },
      { label: 'Circuit Designer', to: '/quantum-lab/electronics/circuit-designer', icon: Zap },
      { label: 'Simulator', to: '/quantum-lab/electronics/simulator', icon: Gauge },
      { label: 'Digital Logic', to: '/quantum-lab/electronics/digital-logic', icon: Binary },
      { label: 'Analysis & Scope', to: '/quantum-lab/electronics/analysis', icon: Activity },
      { label: 'PCB Studio', to: '/quantum-lab/electronics/pcb-studio', icon: Layers },
    ],
  },
  {
    title: 'Workspace',
    items: [
      { label: 'My Projects', to: '/quantum-lab/my-projects', icon: FolderKanban },
      { label: 'AI Assistant', to: '/quantum-lab/ai-assistant', icon: Bot },
      { label: 'Learning Paths', to: '/quantum-lab/learning-paths', icon: Route },
      { label: 'Challenges', to: '/quantum-lab/challenges', icon: Target },
      { label: 'Lab Reports', to: '/quantum-lab/reports', icon: FileBarChart2 },
      { label: 'Achievements', to: '/quantum-lab/achievements', icon: Award },
    ],
  },
];

export const LAB_BREADCRUMB_LABELS: Record<string, string> = {
  'quantum-lab': 'Quantum & Electronics Lab',
  quantum: 'Quantum Technology',
  electronics: 'Electronics Engineering',
  fundamentals: 'Fundamentals',
  qubits: 'Qubits & Bloch Sphere',
  gates: 'Gate Explorer',
  'circuit-studio': 'Circuit Studio',
  algorithms: 'Algorithms',
  measurement: 'Measurement',
  components: 'Component Library',
  'circuit-designer': 'Circuit Designer',
  simulator: 'Simulator',
  'digital-logic': 'Digital Logic',
  analysis: 'Oscilloscope & Analysis',
  'pcb-studio': 'PCB Studio',
  'my-projects': 'My Projects',
  'ai-assistant': 'AI Lab Assistant',
  'learning-paths': 'Learning Paths',
  challenges: 'Challenges',
  reports: 'Lab Reports',
  achievements: 'Achievements',
  '3d': 'Full 3D Stage',
};
