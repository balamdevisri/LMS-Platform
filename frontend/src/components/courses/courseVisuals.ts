import {
  Atom, BarChart3, Blocks, BookOpen, Bot, Boxes, Brain, BriefcaseBusiness, Bug, Building2, Car,
  CircuitBoard, Cloud, CodeXml, Coffee, Container, Cpu, Database, Dna, FileCode2, FlaskConical,
  GitBranch, Glasses, Globe, HeartPulse, Infinity as InfinityIcon, Landmark, Layers, Megaphone,
  Microscope, Network, Palette, PenTool, Plane, Radio, Scale, Server, ShieldCheck, Smartphone,
  Sparkles, Table2, Terminal, TrendingUp, Truck, Users, Wrench,
  type LucideIcon,
} from 'lucide-react';

interface CourseLike {
  title?: string;
  category?: string;
  thumbnail?: string;
  thumbnailUrl?: string;
  coverImage?: string;
  coverImageUrl?: string;
  banner?: string;
}

/** One colour per subject area, so colour tells learners what a course is about. */
const SUBJECT_GRADIENTS: [RegExp, string][] = [
  [/\bai\b|artificial|machine learning|emerging/, 'from-violet-600 to-fuchsia-700'],
  [/devops|cloud|systems/, 'from-sky-600 to-blue-800'],
  [/front|full stack|web/, 'from-indigo-500 to-violet-700'],
  [/data|programming|backend|computer science|development tools/, 'from-blue-600 to-indigo-800'],
  [/security|network/, 'from-slate-600 to-slate-900'],
  [/design|creative/, 'from-pink-600 to-rose-800'],
  [/business|management|finance/, 'from-amber-600 to-orange-800'],
  [/life|health/, 'from-emerald-600 to-teal-800'],
  [/engineering|core tech/, 'from-cyan-700 to-slate-800'],
  [/software|tools|platforms/, 'from-teal-600 to-cyan-800'],
];

/** First match wins, so specific names sit above general ones. */
const TITLE_ICONS: [RegExp, LucideIcon][] = [
  [/generative|agentic/, Sparkles],
  [/ar\/vr|metaverse/, Glasses],
  [/quantum|nano/, Atom],
  [/blockchain|web3/, Blocks],
  [/\bgit\b|github/, GitBranch],
  [/linux/, Terminal],
  [/docker/, Container],
  [/kubernetes/, Boxes],
  [/devops/, InfinityIcon],
  [/aws|azure|cloud/, Cloud],
  [/cyber/, ShieldCheck],
  [/ccna|network/, Network],
  [/internet of things|\biot\b/, Radio],
  [/selenium|testing/, Bug],
  [/power bi|analytics|data science/, BarChart3],
  [/dbms|database|\bsql\b/, Database],
  [/excel/, Table2],
  [/robot/, Bot],
  [/machine learning|artificial|\bai\b|ai\/ml/, Brain],
  [/android/, Smartphone],
  [/react|javascript|typescript|next\.js/, CodeXml],
  [/node/, Server],
  [/python|\bc programming/, FileCode2],
  [/java\b/, Coffee],
  [/algorithm|full stack/, Layers],
  [/web/, Globe],
  [/drone/, Plane],
  [/\bcar\b|vehicle|ic engine/, Car],
  [/construction|autocad/, Building2],
  [/embedded/, Cpu],
  [/vlsi/, CircuitBoard],
  [/ui\/ux/, PenTool],
  [/graphic/, Palette],
  [/marketing/, Megaphone],
  [/supply chain/, Truck],
  [/stock/, TrendingUp],
  [/bank|finance|fico/, Landmark],
  [/human resource|successfactors|salesforce/, Users],
  [/law/, Scale],
  [/genetic|bioinformatics|molecular/, Dna],
  [/microbiology/, Microscope],
  [/food|sensory|petroleum|aspen/, FlaskConical],
  [/health|medical|clinical|pharma/, HeartPulse],
  [/catia|matlab|servicenow/, Wrench],
  [/product|business|entrepreneur|career/, BriefcaseBusiness],
];

export function getCourseVisual(course: CourseLike): { gradient: string; Icon: LucideIcon } {
  const title = (course.title || '').toLowerCase();
  const category = (course.category || '').toLowerCase();
  return {
    gradient:
      SUBJECT_GRADIENTS.find(([re]) => re.test(category))?.[1] ?? 'from-indigo-600 to-slate-800',
    Icon: TITLE_ICONS.find(([re]) => re.test(title))?.[1] ?? BookOpen,
  };
}

/**
 * A cover someone uploaded for this course, if there is one. The bundled
 * catalogue only has generic stock photos, which the drawn cover replaces.
 */
export function getUploadedCover(course: CourseLike): string | null {
  const candidates = [
    course.thumbnail, course.thumbnailUrl, course.coverImage, course.coverImageUrl, course.banner,
  ];
  return (
    candidates.find(
      (url) =>
        typeof url === 'string' &&
        /^https?:\/\//.test(url) &&
        !url.includes('images.unsplash.com') &&
        !url.includes('placeholder')
    ) ?? null
  );
}
