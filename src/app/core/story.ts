export type Language = 'bg' | 'en';
export const themes = ['iris', 'mint', 'peach'] as const;
export type Theme = (typeof themes)[number];
export const motifs = ['bag', 'cart', 'box', 'done', 'star'] as const;
export type Motif = (typeof motifs)[number];
export type Layout = '16x9' | '9x16';
export interface Copy {
  heading: string;
  text: string;
}
export interface Scene {
  seconds: number;
  motif: Motif;
  bg: Copy;
  en: Copy;
}
export interface Draft {
  title: string;
  theme: Theme;
  layout: Layout;
  scenes: Scene[];
}
export interface Snapshot {
  id: string;
  version: number;
  savedAt: string;
  draft: Draft;
}
export const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export function blank(): Scene {
  return { seconds: 5, motif: 'star', bg: { heading: '', text: '' }, en: { heading: '', text: '' } };
}
export function duration(d: Draft): number {
  return d.scenes.reduce((n, s) => n + s.seconds, 0);
}
export function stamp(seconds: number): string {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}
export function atTime(scenes: Scene[], t: number): number {
  let end = 0;
  const i = scenes.findIndex((s) => (end += s.seconds) > t);
  return i === -1 ? scenes.length - 1 : i;
}
export function startOf(scenes: Scene[], index: number): number {
  return scenes.slice(0, index).reduce((n, s) => n + s.seconds, 0);
}
export function reorder<T>(items: T[], from: number, to: number): T[] {
  const copy = items.slice();
  if (from >= 0 && to >= 0 && Math.max(from, to) < items.length)
    copy.splice(to, 0, ...copy.splice(from, 1));
  return copy;
}

const plain = (s: string, limit: number) =>
  typeof s === 'string' &&
  s.trim().length &&
  s.length <= limit &&
  !/[\p{Cc}<>{}\u2028\u2029]|-->/u.test(s);
function readable(s: string): boolean {
  const t = s.trim();
  return t.length <= 42 || t.slice(t.length - 43, 43).includes(' ');
}
export function problem(d: Draft): string {
  if (!plain(d.title, 80)) return 'Въведете име на проекта до 80 знака.';
  if (!themes.includes(d.theme) || !['16x9', '9x16'].includes(d.layout))
    return 'Изберете тема и формат.';
  if (!Array.isArray(d.scenes) || !d.scenes.length || d.scenes.length > 8)
    return 'Изберете от 1 до 8 сцени.';
  for (const [i, s] of d.scenes.entries()) {
    if (!motifs.includes(s?.motif) || !Number.isInteger(s.seconds) || s.seconds < 2 || s.seconds > 20)
      return 'Сцена ' + (i + 1) + ' изисква илюстрация и време от 2 до 20 секунди.';
    for (const lang of ['bg', 'en'] as const) {
      const c = s[lang],
        name = 'Сцена ' + (i + 1) + ' (' + lang.toUpperCase() + ')';
      if (!plain(c?.heading, 48) || !plain(c?.text, 82))
        return name + ' изисква заглавие и текст без маркиране или нови редове.';
      if (!readable(c.text)) return name + ' се нуждае от по-кратък текст за два реда субтитри.';
    }
  }
  return duration(d) > 90 ? 'Намалете общата продължителност до 90 секунди.' : '';
}
export function isSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<Snapshot>;
  return (
    typeof s.id === 'string' &&
    uuid.test(s.id) &&
    typeof s.version === 'number' &&
    Number.isInteger(s.version) &&
    s.version > 0 &&
    typeof s.savedAt === 'string' &&
    Number.isFinite(Date.parse(s.savedAt)) &&
    !!s.draft &&
    !problem(s.draft)
  );
}
