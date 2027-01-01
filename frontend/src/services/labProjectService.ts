import { db, firebaseAuth } from '@/lib/firebase';

export type LabProjectType = 'quantum' | 'schematic' | 'digital' | 'pcb';

export interface LabProjectRecord {
  id: string;
  userId: string;
  title: string;
  type: LabProjectType;
  version: number;
  isPublic: boolean;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

const LOCAL_PROJECTS_KEY = 'kq_lab_projects_v1';

function readLocal(): LabProjectRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROJECTS_KEY);
    return raw ? (JSON.parse(raw) as LabProjectRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocal(items: LabProjectRecord[]) {
  try {
    localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(items));
  } catch (e) { throw new Error('Could not save project locally. Browser storage may be full.'); }
}

/** True when a project is stored only in this browser, not in the account. */
export const isLocalProject = (id: string): boolean => readLocal().some((p) => p.id === id);

function collectionFor(type: LabProjectType): 'quantumLabProjects' | 'electronicsProjects' {
  return type === 'quantum' ? 'quantumLabProjects' : 'electronicsProjects';
}

export async function listLabProjects(): Promise<{ items: LabProjectRecord[]; source: 'firestore' | 'local' }> {
  const uid = firebaseAuth?.currentUser?.uid;
  if (db && uid) {
    try {
      const { collection, getDocs, limit, query, where } = await import('firebase/firestore');
      const [qSnap, eSnap] = await Promise.all([
        getDocs(query(collection(db, 'quantumLabProjects'), where('userId', '==', uid), limit(20))),
        getDocs(query(collection(db, 'electronicsProjects'), where('userId', '==', uid), limit(20))),
      ]);
      const cloud = [...qSnap.docs, ...eSnap.docs].map((d) => ({
        ...(d.data() as Omit<LabProjectRecord, 'id'>),
        id: d.id,
      }));
      // Projects that could only be saved in this browser must stay visible.
      const local = readLocal().filter(
        (p) => (p.userId === uid || p.userId === 'local-guest') && !cloud.some((c) => c.id === p.id)
      );
      const items = [...cloud, ...local]
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      return { items, source: 'firestore' };
    } catch {
      return { items: readLocal(), source: 'local' };
    }
  }
  return { items: readLocal(), source: 'local' };
}

export async function saveLabProject(input: {
  title: string;
  type: LabProjectType;
  data: Record<string, unknown>;
  isPublic?: boolean;
}): Promise<LabProjectRecord> {
  const now = new Date().toISOString();
  const uid = firebaseAuth?.currentUser?.uid || 'local-guest';
  const id = `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const record: LabProjectRecord = {
    id,
    userId: uid,
    title: input.title.trim().slice(0, 120) || 'Untitled Project',
    type: input.type,
    version: 1,
    isPublic: Boolean(input.isPublic),
    data: input.data,
    createdAt: now,
    updatedAt: now,
  };

  if (db && firebaseAuth?.currentUser?.uid) {
    try {
      const { doc, setDoc } = await import('firebase/firestore');
      await setDoc(doc(db, collectionFor(input.type), id), record);
      return record;
    } catch {
      // Keep the student's work: fall through to this browser (see isLocalProject).
    }
  }

  const local = [record, ...readLocal()];
  writeLocal(local);
  return record;
}

export async function updateLabProject(
  project: LabProjectRecord,
  patch: Partial<Pick<LabProjectRecord, 'title' | 'isPublic' | 'data'>>
): Promise<LabProjectRecord> {
  const updated: LabProjectRecord = {
    ...project,
    ...patch,
    version: (project.version || 1) + 1,
    updatedAt: new Date().toISOString(),
  };

  // Cloud errors reach the caller, so a failed change is never reported as saved.
  if (db && firebaseAuth?.currentUser?.uid === project.userId && !isLocalProject(project.id)) {
    const { doc, setDoc } = await import('firebase/firestore');
    await setDoc(doc(db, collectionFor(project.type), project.id), updated, { merge: true });
    return updated;
  }

  const local = readLocal().map((p) => (p.id === project.id ? updated : p));
  writeLocal(local);
  return updated;
}

export async function deleteLabProject(project: LabProjectRecord): Promise<void> {
  if (db && firebaseAuth?.currentUser?.uid === project.userId && !isLocalProject(project.id)) {
    const { doc, deleteDoc } = await import('firebase/firestore');
    await deleteDoc(doc(db, collectionFor(project.type), project.id));
    return;
  }
  writeLocal(readLocal().filter((p) => p.id !== project.id));
}
