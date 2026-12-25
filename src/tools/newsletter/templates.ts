// 가정통신문의 틀. 내용은 예시이며 선생님이 바꿔 쓴다.
import { DAY_KO, HOLIDAYS, fmt, iso } from '../fieldTrip/days'

// 예시 날짜: 오늘에서 몇 주 뒤의 그 요일(1=월). 쉬는 날이면 다음 수업일로 민다
export function soon(weeks: number, weekday: number) {
  const d = new Date()
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + weeks * 7 + weekday - 1)
  while (HOLIDAYS[iso(d)] || d.getDay() % 6 === 0) d.setDate(d.getDate() + 1)
  return d
}
export const day = (weeks: number, weekday: number) => fmt(iso(soon(weeks, weekday)))
const span = (a: Date, b: Date) => `${fmt(iso(a))}~${a.getFullYear() === b.getFullYear() ? '' : `${b.getFullYear()}. `}${b.getMonth() + 1}. ${b.getDate()}.(${DAY_KO[b.getDay()]})`

export interface Row { label: string; value: string }
export interface Plan { time: string; what: string; where: string }
export interface Reply {
  enabled: boolean
  title: string
  question: string
  options: string[]
  fields: string[]     // 보호자가 적을 칸
  due: string          // 회신 기한 (예: 2026. 11. 14.(금))
}
export interface Letter {
  title: string
  body: string
  rows: Row[]
  closing: string
  no?: string          // 문서 번호 (예: 제2027-045호)
  heads?: { rows?: string; plan?: string; tips?: string } // 작은 제목
  plan?: Plan[]        // 일정표
  tips?: string        // 부탁할 말 (한 줄에 하나)
  greet?: string       // 계절 인사를 고쳐 썼을 때만
  reply: Reply
}

export const SEASON_GREETING: Record<number, string> = {
  1: '새해 복 많이 받으시고, 가정에 건강과 웃음이 가득하시기를 바랍니다.',
  2: '한 학년을 잘 마무리하도록 늘 함께해 주셔서 감사합니다.',
  3: '새 학년을 맞아 설렘으로 학교에 오는 아이들을 반갑게 맞이합니다.',
  4: '봄꽃이 피어나는 계절, 가정에 따뜻한 기운이 가득하시기를 바랍니다.',
  5: '싱그러운 오월, 가정의 달을 맞아 가정마다 웃음이 함께하시기를 바랍니다.',
  6: '초여름 햇살이 짙어지는 때, 늘 건강하시기를 바랍니다.',
  7: '무더위가 이어지는 요즘, 가정에 건강과 평안이 함께하시기를 바랍니다.',
  8: '방학 동안 한 뼘 더 자란 아이들을 다시 만날 날을 기다리고 있습니다.',
  9: '선선한 바람이 부는 가을, 가정에 기쁨이 가득하시기를 바랍니다.',
  10: '높고 푸른 가을 하늘처럼 가정에 맑은 일만 가득하시기를 바랍니다.',
  11: '깊어 가는 가을, 학부모님 가정에 건강과 행복이 함께하시기를 바랍니다.',
  12: '한 해를 마무리하는 12월, 한 해 동안 보내 주신 관심과 사랑에 감사드립니다.',
}

export const HEADS = { rows: '안내', plan: '일정', tips: '가정에서 도와주세요' }

const NO_REPLY: Reply = { enabled: false, title: '', question: '', options: [], fields: [], due: '' }

export const TEMPLATES: { id: string; name: string; letter: Letter }[] = [
  {
    id: 'event',
    name: '행사 안내',
    letter: {
      title: '학예 발표회 안내',
      body: '우리 학교에서는 한 해 동안 아이들이 갈고닦은 솜씨를 나누는 학예 발표회를 아래와 같이 엽니다. 아이들의 무대를 함께 보시고 큰 박수로 격려해 주시기 바랍니다.',
      rows: [
        { label: '일시', value: `${day(3, 5)} 10:00~12:00` },
        { label: '장소', value: '본교 강당' },
        { label: '대상', value: '전교생 및 학부모' },
        { label: '안내', value: '주차 공간이 좁으니 대중교통을 이용해 주세요.' },
      ],
      heads: { rows: '행사 개요', plan: '발표 순서', tips: '함께 지켜 주세요' },
      plan: [
        { time: '10:00~10:10', what: '여는 말씀', where: '강당' },
        { time: '10:10~11:00', what: '1~3학년 무대', where: '강당' },
        { time: '11:10~12:00', what: '4~6학년 무대', where: '강당' },
      ],
      tips: '발표하는 동안에는 휴대 전화를 무음으로 바꿔 주세요.\n사진은 자리에 앉아서 찍어 주세요.',
      closing: '바쁘시더라도 많이 오셔서 자리를 빛내 주시기 바랍니다.',
      reply: NO_REPLY,
    },
  },
  {
    id: 'consent',
    name: '참가 동의서',
    letter: {
      title: '방과후 독서 교실 참가 안내',
      body: '책 읽는 즐거움을 함께 나누는 방과후 독서 교실을 아래와 같이 운영합니다. 참가를 원하는 학생은 아래 회신서를 작성하여 담임 선생님께 제출해 주시기 바랍니다.',
      rows: [
        { label: '기간', value: `${span(soon(2, 1), soon(5, 5))}, 매주 월·수` },
        { label: '시간', value: '14:40~15:40' },
        { label: '장소', value: '도서관' },
        { label: '인원', value: '학년별 15명 (신청 순)' },
        { label: '비용', value: '없음' },
      ],
      closing: '아이들이 즐겁게 참여할 수 있도록 관심을 부탁드립니다.',
      reply: { enabled: true, title: '방과후 독서 교실 참가 회신서', question: '방과후 독서 교실에', options: ['참가합니다', '참가하지 않습니다'], fields: [], due: day(1, 3) },
    },
  },
  {
    id: 'field-trip',
    name: '현장체험학습',
    letter: {
      title: '현장체험학습 안내 및 동의서',
      body: '교과 학습과 연계한 현장체험학습을 아래와 같이 실시합니다. 안전한 체험학습이 되도록 가정에서도 지도해 주시고, 회신서를 기한까지 보내 주시기 바랍니다.',
      rows: [
        { label: '일시', value: `${day(3, 5)} 09:00~15:00` },
        { label: '장소', value: '국립중앙과학관 (대전)' },
        { label: '대상', value: '4학년 전체' },
        { label: '이동', value: '전세 버스' },
        { label: '비용', value: '없음 (교육청 지원)' },
        { label: '준비물', value: '도시락, 물, 필기도구' },
      ],
      heads: { rows: '체험학습 개요', plan: '하루 일정', tips: '가정에서 도와주세요' },
      plan: [
        { time: '08:40~09:00', what: '인원 확인, 버스 안전교육', where: '교실' },
        { time: '09:00~10:00', what: '과학관으로 이동', where: '전세 버스' },
        { time: '10:00~12:00', what: '모둠별 전시 관람', where: '상설 전시관' },
        { time: '12:00~14:00', what: '점심 식사, 천체관 관람', where: '야외 쉼터, 천체관' },
        { time: '14:00~15:00', what: '학교로 이동, 인원 확인 뒤 귀가', where: '학교 운동장' },
      ],
      tips: '활동하기 편한 옷과 운동화를 준비해 주세요.\n멀미약은 출발 30분 전에 먹도록 도와주세요.',
      closing: '아이들에게 뜻깊은 하루가 되도록 정성껏 준비하겠습니다.',
      reply: { enabled: true, title: '현장체험학습 참가 동의서', question: '현장체험학습 참가에', options: ['동의합니다', '동의하지 않습니다'], fields: ['건강상 유의할 점 (알레르기, 멀미 등)', '비상 연락처'], due: day(2, 5) },
    },
  },
  {
    id: 'counsel',
    name: '학부모 상담주간',
    letter: {
      title: '2학기 학부모 상담주간 안내',
      body: '학생의 학교생활과 성장에 대해 학부모님과 이야기를 나누는 상담주간을 운영합니다. 희망하시는 날짜와 방법을 회신서에 적어 보내 주시면 시간을 조정하여 다시 안내해 드리겠습니다.',
      rows: [
        { label: '기간', value: span(soon(3, 1), soon(3, 5)) },
        { label: '시간', value: '14:30~17:00 (한 가정 20분)' },
        { label: '방법', value: '대면 상담 또는 전화 상담' },
      ],
      heads: { rows: '상담 안내', tips: '이렇게 준비해 주세요' },
      tips: '궁금한 점을 미리 적어 두시면 짧은 시간에도 알차게 이야기할 수 있습니다.\n시간을 바꾸셔야 하면 담임 선생님께 미리 알려 주세요.',
      closing: '편안한 마음으로 신청해 주시기 바랍니다.',
      reply: { enabled: true, title: '학부모 상담 신청서', question: '상담 방법', options: ['대면 상담', '전화 상담'], fields: ['희망 날짜', '희망 시간', '상담하고 싶은 내용'], due: day(2, 3) },
    },
  },
  {
    id: 'blank',
    name: '직접 쓰기',
    letter: { title: '', body: '', rows: [{ label: '일시', value: '' }], closing: '', reply: NO_REPLY },
  },
]

// 쉼표로 나누되 괄호 안의 쉼표는 나누지 않는다: "유의할 점(알레르기, 멀미 등), 비상 연락처"
function split(s: string) {
  const out: string[] = []
  let cur = '', depth = 0
  for (const ch of s) {
    if (ch === '(') depth++
    if (ch === ')') depth = Math.max(0, depth - 1)
    if (ch === ',' && depth === 0) { out.push(cur); cur = '' } else cur += ch
  }
  out.push(cur)
  return out.map(x => x.trim()).filter(Boolean)
}

// 2026년 12월까지는 고를 것·적을 칸을 쉼표로 이은 글자로 저장했다. 그때 쓴 글도 이어 쓰게 바꿔 읽는다
type Old = Omit<Letter, 'reply'> & { reply: Omit<Reply, 'options' | 'fields'> & { options: string | string[]; fields: string | string[] } }
export function upgrade(l: Old): Letter {
  const list = (v: string | string[]) => (typeof v === 'string' ? split(v) : v)
  return { ...l, reply: { ...l.reply, options: list(l.reply.options), fields: list(l.reply.fields) } }
}
