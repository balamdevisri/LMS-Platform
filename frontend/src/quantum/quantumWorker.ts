import { probabilities, replaySteps, reducedDensity, sampleShots } from './engine.ts';
import {
  applyNoiseChannel,
  densityFromStateVector,
  probabilitiesFromDensity,
  reducedFromDensity,
} from './noise.ts';
import type { C, NoiseConfig, ReducedQubitState, Step } from './types.ts';

export type QuantumWorkerRequest =
  | {
      id: number;
      type: 'simulate';
      bits: number[];
      steps: Step[];
      cursor: number;
      noise?: NoiseConfig;
    }
  | {
      id: number;
      type: 'sample';
      probs: number[];
      n: number;
      count: number;
    };

export type QuantumWorkerResponse =
  | {
      id: number;
      type: 'simulate-result';
      state: C[];
      probs: number[];
      reds: ReducedQubitState[];
    }
  | {
      id: number;
      type: 'sample-result';
      counts: Record<string, number>;
      last: string;
    };

self.onmessage = (event: MessageEvent<QuantumWorkerRequest>) => {
  const msg = event.data;
  if (msg.type === 'simulate') {
    const n = msg.bits.length;
    const state = replaySteps(msg.bits, msg.steps, msg.cursor);
    if (msg.noise?.enabled) {
      let rho = densityFromStateVector(state);
      for (let q = 0; q < n; q++) {
        rho = applyNoiseChannel(rho, q, n, msg.noise);
      }
      const response: QuantumWorkerResponse = {
        id: msg.id,
        type: 'simulate-result',
        state,
        probs: probabilitiesFromDensity(rho),
        reds: msg.bits.map((_, i) => reducedFromDensity(rho, i, n)),
      };
      self.postMessage(response);
      return;
    }
    const response: QuantumWorkerResponse = {
      id: msg.id,
      type: 'simulate-result',
      state,
      probs: probabilities(state),
      reds: msg.bits.map((_, i) => reducedDensity(state, i, n)),
    };
    self.postMessage(response);
  } else if (msg.type === 'sample') {
    const sampled = sampleShots(msg.probs, msg.n, msg.count);
    const response: QuantumWorkerResponse = {
      id: msg.id,
      type: 'sample-result',
      counts: sampled.counts,
      last: sampled.last,
    };
    self.postMessage(response);
  }
};
