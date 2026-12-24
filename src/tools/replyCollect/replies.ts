import { parseRoster, type Student } from '../../lib/roster'

export type Answers = Record<number, number> // 번호 → 고른 선택지 번호. 없으면 안 냄
const NEG = /않|아니|불참|미참|안\s?함|반대|거부/

// 설문 응답 한 줄마다 우리 반 이름과 선택지를 찾는다
export function readReplies(text: string, roster: Student[], options: string[]) {
  const got: Answers = {}, lost: string[] = []
  text.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
    const st = roster.find(x => line.includes(x.name))
    // 긴 선택지부터 맞춰 봐야 '동의하지 않음'이 '동의'로 잡히지 않는다
    let k = options.map((o, i) => ({ o, i })).sort((a, b) => b.o.length - a.o.length).find(({ o }) => line.includes(o))?.i
    // "동의하지 않습니다"처럼 선택지와 글자가 조금 다른 부정 답은 부정 선택지로, 없으면 맞추지 않는다
    if (NEG.test(st ? line.replace(st.name, '') : line) && !(k !== undefined && NEG.test(options[k]))) {
      const neg = options.findIndex(o => NEG.test(o))
      k = neg >= 0 ? neg : undefined
    }
    if (st && k !== undefined) got[st.no] = k
    else if (!/이름|성명|응답|타임스탬프/.test(line)) lost.push(line.slice(0, 20))
  })
  return { got, lost }
}

// 붙여넣은 것이 응답인지 새 명단인지: 우리 반 이름과 선택지가 함께 나오면 응답이다
export function readPaste(text: string, roster: Student[], options: string[]) {
  const r = readReplies(text, roster, options)
  if (Object.keys(r.got).length) return { kind: 'replies' as const, ...r }
  const list = parseRoster(text)
  return list.length ? { kind: 'roster' as const, list } : null
}
