export type ComponentCategory =
  | 'passive'
  | 'active'
  | 'sources'
  | 'digital'
  | 'instruments'
  | 'microcontrollers';

export type PinDef = {
  id: string;
  label: string;
  dx: number;
  dy: number;
};

export type ComponentSpec = {
  type: string;
  name: string;
  prefix: string;
  category: ComponentCategory;
  defaultValue: number;
  unit: string;
  description: string;
  pins: PinDef[];
  simSupported: boolean;
};

export type PlacedComponent = {
  id: string;
  type: string;
  label: string;
  x: number;
  y: number;
  rotation: 0 | 90 | 180 | 270;
  value: number;
  unit: string;
};

export type WireEndpoint = {
  componentId: string;
  pinId: string;
};

export type Wire = {
  id: string;
  from: WireEndpoint;
  to: WireEndpoint;
};

export type ValidationIssue = {
  severity: 'error' | 'warning';
  code: string;
  message: string;
  componentId?: string;
};

export type NetlistElement = {
  id: string;
  label: string;
  type: string;
  nodes: string[];
  value: number;
  unit: string;
};

export type Netlist = {
  nodes: string[];
  elements: NetlistElement[];
  hasGround: boolean;
};
