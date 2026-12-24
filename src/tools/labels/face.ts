import { parsePasted, type Table } from '../../lib/table'
import { parseRoster } from '../../lib/roster'

// 줄에 쓴 {열 이름}을 채운다. 값이 비면 뒤에 붙은 단위까지 뺀다: 학년이 없을 때 "학년 반 3번"이 되지 않게
export const fillLine = (line: string, t: Table, row: string[]) =>
  line.replace(/\{([^}]+)\}(학년|반|번)?/g, (_m, key: string, unit = '') => { const v = row[t.headers.indexOf(key.trim())] ?? ''; return v ? v + unit : '' }).replace(/\s+/g, ' ').trim()

// 글자 너비 어림(한글 1, 숫자·영문 .6, 빈칸 .35)
export const ems = (s: string) => [...s].reduce((n, c) => n + (/[ᄀ-ᇿ가-힣一-鿿]/.test(c) ? 1 : c === ' ' ? .35 : .62), 0)
// 칸(mm)에 넘치지 않는 가장 큰 글자 크기(mm)
export const fitSize = (s: string, w: number, h: number) => Math.min(h, w / Math.max(1, ems(s)))

const isName = (c: string) => /^(이름|성명|학생명|학생)$/.test(c.trim())
// 붙여넣거나 파일에서 온 명단. 이름 열이 있으면 표 그대로, 이름만 있으면 번호를 붙인다
export function readList(text: string): Table {
  const t = parsePasted(text, true), all = [t.headers, ...t.rows]
  const h = all.slice(0, 20).findIndex(r => r.some(isName))
  if (h >= 0) {
    const n = all[h].findIndex(isName)
    return { headers: all[h].map((c, i) => (i === n ? '이름' : c)), rows: all.slice(h + 1).filter(r => r[n]?.trim()) }
  }
  // "1 김하늘"처럼 첫 줄부터 번호가 있으면 열 이름 없는 명단이다
  const people = /(^|\s)\d{1,3}[.\s]/.test(text.trim().split('\n')[0]) ? parseRoster(text) : []
  if (people.length) return { headers: ['번호', '이름'], rows: people.map(p => [String(p.no), p.name]) }
  if (t.headers.length > 1) return t // 물품 라벨 같은 다른 표: 첫 줄을 열 이름으로 본다
  return { headers: ['번호', '이름'], rows: parsePasted(text, false).rows.map((r, i) => [String(i + 1), r[0]]) }
}

// 빈칸에 이름을 쓰면 한 줄을 더한다. 번호는 다음 번호, 학년·반은 앞사람과 같게
export function addRow(t: Table, name: string): Table {
  const last = t.rows[t.rows.length - 1], at = Math.max(0, t.headers.indexOf('이름'))
  const next = Math.max(0, ...t.rows.map(r => Number(r[t.headers.indexOf('번호')]) || 0)) + 1
  return { ...t, rows: [...t.rows, t.headers.map((h, i) => (i === at ? name : h === '번호' ? String(next) : h === '학년' || h === '반' ? last?.[i] ?? '' : ''))] }
}
