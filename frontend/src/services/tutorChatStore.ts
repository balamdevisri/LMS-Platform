import type { TutorMode } from './tutorSuggestions';
import type { TutorSource } from './aiTutorService';

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: TutorSource[];
  followups?: string[];
  /** A notice instead of an answer (limit reached, no connection). */
  error?: boolean;
  /** Set when no answer arrived; the question can be asked again. */
  failed?: boolean;
  mode?: TutorMode;
}

export interface TutorConversation {
  id: string;
  title: string;
  /** Page or lesson the chat was started on. */
  about: string;
  updatedAt: number;
  messages: TutorMessage[];
}

const MAX_CHATS = 20;
const MAX_MESSAGES = 60;
// Keyed by account: two students on one computer never see each other's chats.
const storageKey = (uid?: string | null) => `kq_tutor_chats_${uid || 'guest'}`;

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function chatTitle(question: string): string {
  const clean = question.replace(/\s+/g, ' ').trim();
  return clean.length > 52 ? `${clean.slice(0, 51).trimEnd()}…` : clean;
}

export function loadChats(uid?: string | null): TutorConversation[] {
  try {
    const list = JSON.parse(localStorage.getItem(storageKey(uid)) || '[]');
    return Array.isArray(list) ? list.filter((c) => c?.id && Array.isArray(c.messages)) : [];
  } catch {
    return [];
  }
}

/** Newest first, capped, so the browser storage never fills up. */
export function upsertChat(list: TutorConversation[], chat: TutorConversation): TutorConversation[] {
  const next = { ...chat, messages: chat.messages.slice(-MAX_MESSAGES) };
  return [next, ...list.filter((c) => c.id !== chat.id)]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_CHATS);
}

export function saveChats(uid: string | null | undefined, list: TutorConversation[]): void {
  try {
    localStorage.setItem(storageKey(uid), JSON.stringify(list));
  } catch {
    /* storage full or blocked: the chat still works for this visit */
  }
}
