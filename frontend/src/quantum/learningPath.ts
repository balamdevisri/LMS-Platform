import { CHALLENGES } from './challenges';
import { LESSONS } from './presets';
import type { LabProgress } from './progress';

export const STUDIO_PATH = '/quantum-lab/quantum/circuit-studio';

export const LEARNING_PATH = [
  { id: 'fundamentals', to: '/quantum-lab/quantum/fundamentals', title: 'Fundamentals', text: 'Superposition, phase, entanglement and measurement, each with a small experiment.' },
  { id: 'qubits', to: '/quantum-lab/quantum/qubits', title: 'Qubits and the Bloch sphere', text: 'Turn a qubit by hand and see how its angles set the odds.' },
  { id: 'gates', to: '/quantum-lab/quantum/gates', title: 'Gates', text: 'See what every gate does to any starting state.' },
  { id: 'studio', to: STUDIO_PATH, title: 'Circuit Studio', text: 'Build your own circuits with up to 5 qubits.' },
  { id: 'algorithms', to: '/quantum-lab/quantum/algorithms', title: 'Algorithms', text: 'Walk through Grover search, teleportation and more, one gate at a time.' },
  { id: 'measurement', to: '/quantum-lab/quantum/measurement', title: 'Measurement', text: 'Run thousands of shots and compare them with the prediction.' },
];

/** What the student has finished, and the first thing they have not. */
export function labSummary(progress: LabProgress) {
  const topic = LEARNING_PATH.find((t) => !progress.topics.includes(t.id));
  const lesson = LESSONS.find((l) => !progress.lessons.includes(l.id));
  const challenge = CHALLENGES.find((c) => !progress.challenges.includes(c.id));
  const groups = [
    { label: 'Topics', done: LEARNING_PATH.filter((t) => progress.topics.includes(t.id)).length, total: LEARNING_PATH.length },
    { label: 'Lessons', done: LESSONS.filter((l) => progress.lessons.includes(l.id)).length, total: LESSONS.length },
    { label: 'Challenges', done: CHALLENGES.filter((c) => progress.challenges.includes(c.id)).length, total: CHALLENGES.length },
  ];
  const next = topic
    ? { title: topic.title, kind: 'Topic', to: topic.to }
    : lesson
      ? { title: lesson.title.split(' (')[0], kind: 'Lesson', to: `${STUDIO_PATH}?lesson=${lesson.id}` }
      : challenge
        ? { title: challenge.title, kind: 'Challenge', to: `${STUDIO_PATH}?challenge=${challenge.id}` }
        : null;
  return {
    groups,
    next,
    done: groups.reduce((sum, g) => sum + g.done, 0),
    total: groups.reduce((sum, g) => sum + g.total, 0),
  };
}
