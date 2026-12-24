import { parseRequest, type Request } from './schedule'

// 희망 시간은 한 줄에 한 가정씩 글로 저장한다. 화면에서 한 가정을 고치면 그 줄만 바꾼다
export interface Wish { name: string; wish: string; line: number; req: Request }

export function readWishes(text: string, dates: string[]): Wish[] {
  const out: Wish[] = []
  text.split('\n').forEach((l, line) => {
    const req = l.trim() ? parseRequest(l.trim(), dates) : null
    if (!req) return
    // 배정은 이름으로 구분하므로, 같은 이름이 또 나오면 "김하늘(2)"로 바꿔 한 가정이 사라지지 않게 한다
    const n = out.filter(x => x.req.raw && x.name.replace(/\(\d+\)$/, '') === req.name).length
    const name = n ? `${req.name}(${n + 1})` : req.name
    const wish = l.trim().slice(l.trim().indexOf(req.name) + req.name.length).replace(/^\s*(어머니|아버지|어머님|아버님|학부모|보호자|엄마|아빠)님?/, '').replace(/[\t|]+/g, ' ').replace(/\s+/g, ' ').trim()
    out.push({ name, wish, line, req: { ...req, name } })
  })
  return out
}
export const setWish = (text: string, w: Wish, wish: string) => text.split('\n').map((l, i) => (i === w.line ? `${w.name.replace(/\(\d+\)$/, '')}\t${wish}` : l)).join('\n')
export const dropWish = (text: string, w: Wish) => text.split('\n').filter((_, i) => i !== w.line).join('\n')
