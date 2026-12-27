export type C = {
  re: number;
  im: number;
};

export type GateDef = {
  name: string;
  m: C[][];
  eq: string;
  desc: string;
  axis?: [number, number, number];
};

export type Step = {
  label: string;
  gate: string;
  q?: number;
  a?: number;
  b?: number;
  c?: number;
  deg?: number;
};

export type ReducedQubitState = {
  r00: number;
  r11: number;
  r01: C;
  vec: [number, number, number];
  len: number;
  purity: number;
  entropy: number;
  theta: number;
  phi: number;
};

export type NoiseKind = 'bit-flip' | 'phase-flip' | 'depolarizing';

export type NoiseConfig = {
  enabled: boolean;
  kind: NoiseKind;
  probability: number;
};

export type MissionDef = {
  id: string;
  title: string;
  pts: number;
  hint: string;
};

export type PresetConfig = {
  id: string;
  label: string;
  bs: number[];
  seq: Step[];
  note: string;
};

export type LessonStep = {
  title: string;
  explanation: string;
  step?: Step;
};

export type LessonDef = {
  id: string;
  title: string;
  subtitle: string;
  qubits: number;
  initialBits: number[];
  steps: LessonStep[];
};
