import { KINDS, STREETS } from './config.js';

// 今夜の通り。日本時間の日付だけから決まるので、世界中の全員が同じ組み合わせになる
const DAY = 86400000, JST = 9 * 3600000;
export const dayNumber = (ms = Date.now()) => Math.floor((ms + JST) / DAY);
export const untilNext = (ms = Date.now()) => (dayNumber(ms) + 1) * DAY - JST - ms;

export function tonight(day = dayNumber()) {
  // 20通りを、毎日大蛇も通りも変わる順でひと回りする
  const n = KINDS.length * STREETS.length, i = (day * 7) % n;
  return { day, kind: i % KINDS.length, street: Math.floor(i / KINDS.length), seed: day };
}
// 日付（日本時間）を、選んだ言語の書き方で
export function dayLabel(day, lang) {
  try { return new Intl.DateTimeFormat(lang, { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(day * DAY)); }
  catch { return new Date(day * DAY).toISOString().slice(5, 10); }
}
