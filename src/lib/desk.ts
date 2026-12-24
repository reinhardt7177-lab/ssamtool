// 책상에 펼친 쪽들의 차례. 쪽(pages)의 차례가 곧 결과이고, 파일(files)은 쪽이 놓인 차례를 따라간다
export interface DeskFile { id: number; name: string }
export interface DeskPage { id: number; fid: number; w: number; h: number; rot: number }
export interface Desk<P extends DeskPage = DeskPage> { files: DeskFile[]; pages: P[] }

export const side = (p: DeskPage) => p.rot % 180 !== 0
export const ratio = (p: DeskPage) => (side(p) ? p.h / p.w : p.w / p.h)
export const used = (d: Desk) => d.files.filter(f => d.pages.some(p => p.fid === f.id))

// 같은 파일의 쪽끼리 모으고, 파일은 첫 쪽이 나온 차례로 세운다
function tidy<P extends DeskPage>(files: DeskFile[], pages: P[]): Desk<P> {
  const seen = [...new Set(pages.map(p => p.fid))]
  return { files: [...seen.map(i => files.find(f => f.id === i)!), ...files.filter(f => !seen.includes(f.id))], pages: seen.flatMap(i => pages.filter(p => p.fid === i)) }
}

// 쪽을 다른 쪽의 앞이나 뒤로. 다른 파일 옆에 놓으면 그 파일의 쪽이 된다
export function placePage<P extends DeskPage>(d: Desk<P>, id: number, target: number, after: boolean): Desk<P> {
  const p = d.pages.find(x => x.id === id), t = d.pages.find(x => x.id === target)
  if (!p || !t || p === t) return d
  const rest = d.pages.filter(x => x !== p)
  rest.splice(rest.indexOf(t) + (after ? 1 : 0), 0, { ...p, fid: t.fid })
  return tidy(d.files, rest)
}

// 한 칸 앞(-1)이나 뒤(1)로. 파일의 끝에서는 먼저 옆 파일로 들어간다 (모아찍기에서는 파일이 안 보이니 바로 자리를 바꾼다)
export function shiftPage<P extends DeskPage>(d: Desk<P>, id: number, by: -1 | 1, flat = false): Desk<P> {
  const i = d.pages.findIndex(p => p.id === id), p = d.pages[i], t = d.pages[i + by]
  if (!p || !t) return d
  if (p.fid !== t.fid && !flat) return tidy(d.files, d.pages.map(x => (x === p ? { ...p, fid: t.fid } : x)))
  return placePage(d, id, t.id, by > 0)
}

export function moveFile<P extends DeskPage>(d: Desk<P>, fid: number, to: number): Desk<P> {
  const f = d.files.find(x => x.id === fid)
  if (!f) return d
  const files = used(d).filter(x => x !== f)
  files.splice(Math.max(0, to), 0, f)
  return { files, pages: files.flatMap(x => d.pages.filter(p => p.fid === x.id)) }
}

export const edit = <P extends DeskPage>(d: Desk<P>, id: number, patch: Partial<P>): Desk<P> => ({ ...d, pages: d.pages.map(p => (p.id === id ? { ...p, ...patch } : p)) })
export const dropPage = <P extends DeskPage>(d: Desk<P>, id: number): Desk<P> => ({ ...d, pages: d.pages.filter(p => p.id !== id) })
export const dropFile = <P extends DeskPage>(d: Desk<P>, fid: number): Desk<P> => ({ ...d, pages: d.pages.filter(p => p.fid !== fid) })
export const rename = <P extends DeskPage>(d: Desk<P>, fid: number, name: string): Desk<P> => ({ ...d, files: d.files.map(f => (f.id === fid ? { ...f, name } : f)) })
