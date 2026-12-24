import { parseRoster, type Student } from '../../lib/roster'

export type Answers = Record<number, number> // 번호 → 고른 선택지 번호. 없으면 안 냄
const NEG = /않|아니|불참|미참|안\s?함|반대|거부/

// 이 줄이 누구 것인지. 칸이 이름과 똑같은 학생을 먼저 찾고, 없으면 가장 긴 이름으로 본다("이도윤"이 "이도"로 잡히지 않게).
// 이름이 같은 학생이 둘이면 줄에 있는 번호로 가리고, 번호로도 모르면 맞추지 않는다
function whose(line: string, roster: Student[]): Student | undefined {
  const cells = line.split(/[\t,\s]+/), inLine = roster.filter(x => line.includes(x.name))
  const exact = inLine.filter(x => cells.includes(x.name)), pool = exact.length ? exact : inLine
  const best = [...pool].sort((a, b) => b.name.length - a.name.length)[0], same = roster.filter(x => x.name === best?.name)
  if (same.length < 2) return best
  const byNo = same.filter(x => cells.some(c => c.replace(/번$|\.$/, '') === String(x.no)))
  return byNo.length === 1 ? byNo[0] : undefined
}

// 선택지를 고쳐도 표시가 뜻을 잃지 않게 옮긴다: 글자가 같은 선택지를 따라가고, 개수가 그대로면 글자만 고친 자리는 남긴다
export function moveAnswers(answers: Answers, was: string[], now: string[]): Answers {
  const to = was.map((o, i) => (now.includes(o) ? now.indexOf(o) : was.length === now.length && !was.includes(now[i]) ? i : -1))
  return Object.fromEntries(Object.entries(answers).map(([no, k]) => [no, to[k] ?? -1] as const).filter(([, k]) => k >= 0))
}

// 설문 응답 한 줄마다 우리 반 이름과 선택지를 찾는다
export function readReplies(text: string, roster: Student[], options: string[]) {
  const got: Answers = {}, lost: string[] = []
  text.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
    const st = whose(line, roster)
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
