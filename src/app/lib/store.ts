export function read<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(key); return value === null ? fallback : JSON.parse(value) as T; } catch { return fallback; }
}
export function write(key: string, value: unknown) { localStorage.setItem(key, JSON.stringify(value)); }
export function keys(prefix: string) { return Object.keys(localStorage).filter(k => k.startsWith(prefix)); }
export type Activity = { time: number; kind: string; xp: number; minutes?: number; score?: number; subject?: string };
export function logActivity(kind: string, _xp: number, extra: Partial<Activity> = {}) {
  try { write('study-os-activity', [...read<Activity[]>('study-os-activity', []), {time: Date.now(), kind, ...extra, xp: 0}].slice(-5000)); } catch { /* activity must not block studying */ }
}
export type Note = { id: string; title: string; content: string; subject?: string };
export type Task = { name: string; done: boolean; due?: string; priority?: string; subject?: string };
export const deckPrefix = 'study-os-flashcards:';
export const revisionPrefix = 'study-os-revision:';
export const schedulePrefix = 'study-os-schedule:';
export const activeDeck = 'study-os-active-flashcard-deck';
export function saveFile(name: string, content: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([content], {type})); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function requestJSON<T>(url: string, body: unknown): Promise<T> {
  const payload=JSON.stringify(body);
  if(new TextEncoder().encode(payload).length>4_000_000)throw new Error('Upload too large for cloud hosting. Use a shorter audio clip, fewer images, or a smaller PDF.');
  const response = await fetch(url, {method:'POST', headers:{'Content-Type':'application/json'}, body:payload});
  const data = await response.json(); if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`); return data as T;
}
