/** Messages exchanged with the in-browser code runners. */
export interface RunnerRequest {
  id: number;
  code: string;
  stdin: string;
}

export type RunnerMessage =
  | { id: number; type: 'started' }
  | { id: number; type: 'stdout'; text: string }
  | { id: number; type: 'done'; error: string | null; timeMs: number }
  | { id: number; type: 'unavailable'; reason: string };
