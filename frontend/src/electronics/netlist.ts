import { getComponentSpec } from './library.ts';
import type { Netlist, PlacedComponent, ValidationIssue, Wire } from './types.ts';

function endpointKey(componentId: string, pinId: string): string {
  return `${componentId}::${pinId}`;
}

export function validateAndBuildNetlist(
  components: PlacedComponent[],
  wires: Wire[]
): { netlist: Netlist; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  const parent = new Map<string, string>();

  const find = (x: string): string => {
    if (!parent.has(x)) parent.set(x, x);
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root)!;
    let curr = x;
    while (curr !== root) {
      const next = parent.get(curr)!;
      parent.set(curr, root);
      curr = next;
    }
    return root;
  };

  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };

  // Register every pin
  const connectedPins = new Set<string>();
  for (const comp of components) {
    const spec = getComponentSpec(comp.type);
    if (!spec) {
      issues.push({
        severity: 'error',
        code: 'UNKNOWN_COMPONENT',
        message: `Unknown component type "${comp.type}" (${comp.label}).`,
        componentId: comp.id,
      });
      continue;
    }
    for (const p of spec.pins) {
      find(endpointKey(comp.id, p.id));
    }
    if (!spec.simSupported) {
      issues.push({
        severity: 'warning',
        code: 'UNSUPPORTED_MODEL',
        message: `${comp.label} (${spec.name}) is visual/schematic-only in the current linear MNA solver.`,
        componentId: comp.id,
      });
    }
    if (
      (comp.type === 'R' || comp.type === 'C' || comp.type === 'L') &&
      (!Number.isFinite(comp.value) || comp.value <= 0)
    ) {
      issues.push({
        severity: 'error',
        code: 'INVALID_VALUE',
        message: `${comp.label} must have a positive value (> 0 ${comp.unit}).`,
        componentId: comp.id,
      });
    }
  }

  for (const w of wires) {
    const k1 = endpointKey(w.from.componentId, w.from.pinId);
    const k2 = endpointKey(w.to.componentId, w.to.pinId);
    union(k1, k2);
    connectedPins.add(k1);
    connectedPins.add(k2);
  }

  const gndComps = components.filter((c) => c.type === 'GND');
  const hasGround = gndComps.length > 0;
  if (!hasGround && components.length > 0) {
    issues.push({
      severity: 'error',
      code: 'MISSING_GROUND',
      message: 'Missing Ground (GND) reference node. Add a GND component to simulate.',
    });
  }

  // Merge all GND pins to node '0'
  const gndRoots = new Set<string>();
  for (const g of gndComps) {
    gndRoots.add(find(endpointKey(g.id, 'gnd')));
  }

  const rootToNode = new Map<string, string>();
  let nextNodeId = 1;
  const nodeNameFor = (key: string): string => {
    const r = find(key);
    if (gndRoots.has(r)) return '0';
    if (!rootToNode.has(r)) rootToNode.set(r, `N${nextNodeId++}`);
    return rootToNode.get(r)!;
  };

  // Detect floating / unconnected pins
  for (const comp of components) {
    const spec = getComponentSpec(comp.type);
    if (!spec) continue;
    for (const p of spec.pins) {
      const k = endpointKey(comp.id, p.id);
      if (!connectedPins.has(k)) {
        issues.push({
          severity: 'warning',
          code: 'FLOATING_PIN',
          message: `Unconnected pin "${p.label}" on ${comp.label}.`,
          componentId: comp.id,
        });
      }
    }
  }

  const elements = components
    .filter((c) => c.type !== 'GND')
    .map((comp) => {
      const spec = getComponentSpec(comp.type);
      const nodes = (spec?.pins || []).map((p) => nodeNameFor(endpointKey(comp.id, p.id)));
      return {
        id: comp.id,
        label: comp.label,
        type: comp.type,
        nodes,
        value: comp.value,
        unit: comp.unit,
      };
    });

  const nodesSet = new Set<string>();
  if (hasGround) nodesSet.add('0');
  for (const el of elements) {
    el.nodes.forEach((n) => nodesSet.add(n));
  }

  return {
    netlist: {
      nodes: [...nodesSet].sort(),
      elements,
      hasGround,
    },
    issues,
  };
}
