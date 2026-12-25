// 업무 한 건: 서류 여러 장이 같이 쓰는 값. 한 곳에서 고치면 모든 서류가 따라 바뀐다. 이 브라우저에만 저장한다.
import type { Entry } from '../lib/sign'
import { calcAll, type Tax } from '../tools/allowance/calc'

export type KindId = 'trip' | 'training' | 'purchase' | 'event'
export interface JobItem { name: string; spec: string; unit: string; qty: string; price: string; check: boolean } // check: 검수조서에 넣는 물품
export interface Job {
  id: string; kind: KindId; at: number
  v: Record<string, string>
  own: Record<string, Record<string, string>> // 서류 하나에서만 다르게 쓰는 값
  items: JobItem[]
  names: string[]
  skip: string[] // 이 업무에서 뺀 서류
  sign: { id: string; key: string } | null
  signs: Entry[]
}

// 칸 이름과 숫자 칸 여부. from·to는 비워도 되는 칸이다
export const FIELDS: Record<string, { label: string; num?: boolean; free?: boolean }> = {
  school: { label: '학교 이름' }, principal: { label: '발행 명의' },
  name: { label: '행사 이름' }, grade: { label: '학년' }, date: { label: '날짜' }, from: { label: '시작 시간', free: true }, to: { label: '끝 시간', free: true },
  place: { label: '장소' }, students: { label: '학생 수', num: true }, teachers: { label: '인솔 교사 수', num: true }, due: { label: '회신 기한' }, ride: { label: '교통편' },
  target: { label: '대상' }, count: { label: '참석 인원', num: true }, lecturer: { label: '강사 이름' }, hours: { label: '강의 시간', num: true }, rate: { label: '시간당 수당', num: true }, tax: { label: '세금' },
  reason: { label: '쓰는 까닭' }, vendor: { label: '납품 업체' }, got: { label: '검수일' },
  did: { label: '운영 내용' }, good: { label: '성과' }, next: { label: '개선할 점' },
  aim: { label: '목적' }, rule: { label: '방침' }, safe: { label: '안전 관리' }, effect: { label: '기대 효과' }, course: { label: '일정', free: true }, // 일정은 한 줄에 '시간|활동|장소'
}

const DAYS = '일월화수목금토'
export const dayText = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  if (!y || !m || !d) return ''
  return `${y}. ${m}. ${d}.(${DAYS[new Date(y, m - 1, d).getDay()]})`
}
export const whenText = (date: string, from: string, to: string) => {
  const time = from && to ? `${from}~${to}` : from ? `${from}부터` : to ? `${to}까지` : ''
  return [dayText(date), time].filter(Boolean).join(' ')
}
// 학년도: 1·2월은 앞 해 학년도다
export const schoolYear = (date: string, now = new Date()) => {
  const [y, m] = date ? date.split('-').map(Number) : [now.getFullYear(), now.getMonth() + 1]
  return String(m < 3 ? y - 1 : y)
}

// 받침에 맞는 조사. 끝의 괄호는 빼고 본다: "국립중앙과학관(대전)" → 관
export function josa(word: string, withBatchim: string, without: string) {
  const w = word.trim().replace(/\([^)]*\)$/, '').trim()
  const ch = w.slice(-1), code = ch.charCodeAt(0) - 0xac00
  const batchim = code >= 0 && code < 11172 ? code % 28 > 0 : /[013678LMNRlmnr]/.test(ch)
  return batchim ? withBatchim : without
}

export const num = (s: string | undefined) => { const n = Number((s ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : 0 }
export const cleanNum = (s: string) => { const [a, ...b] = s.replace(/[^\d.]/g, '').split('.'); return a.replace(/^0+(?=\d)/, '') + (b.length ? '.' + b.join('') : '') }
export const showNum = (s: string) => { if (!s) return ''; const [a, b] = s.split('.'); return Number(a || 0).toLocaleString('ko-KR') + (b !== undefined ? '.' + b : '') }
export const amount = (i: JobItem) => Math.round(num(i.qty) * num(i.price))
export const sumOf = (items: JobItem[]) => items.reduce((s, i) => s + amount(i), 0)
export const itemDone = (i: JobItem) => !!(i.name.trim() && num(i.qty) && num(i.price))
export const BLANK: JobItem = { name: '', spec: '', unit: '개', qty: '', price: '', check: true }

export const fee = (get: (k: string) => string) =>
  calcAll([{ kind: '강사 수당', who: get('lecturer'), qty: num(get('hours')), unit: '시간', price: num(get('rate')), tax: (get('tax') || 'other') as Tax }])[0]

// ── 저장 ── 업무마다 열쇠를 따로 둬, 두 탭에서 다른 업무를 고쳐도 서로 덮지 않는다
const PREFIX = 'ssamtool.job.'
export function loadJob(id: string): Job | null {
  try {
    const j = JSON.parse(localStorage.getItem(PREFIX + id) ?? 'null') as Job | null
    return j && j.v ? { ...j, own: j.own ?? {}, items: j.items ?? [], names: j.names ?? [], skip: j.skip ?? [], sign: j.sign ?? null, signs: j.signs ?? [] } : null
  } catch { return null }
}
export function loadJobs(): Job[] {
  try {
    return Object.keys(localStorage).filter(k => k.startsWith(PREFIX)).map(k => loadJob(k.slice(PREFIX.length))).filter((j): j is Job => !!j).sort((a, b) => b.at - a.at)
  } catch { return [] }
}
export const saveJob = (j: Job) => localStorage.setItem(PREFIX + j.id, JSON.stringify(j)) // 못 저장하면 던진다: 부르는 쪽이 알려야 한다
export const deleteJob = (id: string) => localStorage.removeItem(PREFIX + id)
