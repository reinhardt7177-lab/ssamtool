import type { CSSProperties, ReactNode } from 'react'

// 공문서 양식: 실제 학교·교육청 문서에서 잰 값 (함초롬바탕 13pt·줄 간격 160%, 1. → 가. → 1), 회색 머리칸, 굵은 바깥 선)
// 화면·인쇄·한글 파일이 같은 모양이 되도록 모두 인라인 스타일로 두고 문단과 표로만 짠다 (lib/hwpDoc.ts가 재서 옮긴다)
// 선 굵기는 1px(가는 선)·2px(바깥 선)·3px(두 줄 선)만 쓴다: 한글에서는 0.12·0.4·0.5mm가 된다
const HEAD = '"HY헤드라인M", "Malgun Gothic", sans-serif'
const mid = { textAlign: 'center', verticalAlign: 'middle' } as const
const cell: CSSProperties = { borderStyle: 'solid', borderWidth: '1px', borderColor: '#000', padding: '3px 7px', fontSize: '15.3px', lineHeight: 1.4, verticalAlign: 'middle' }
const th: CSSProperties = { ...cell, background: '#d9d9d9', fontWeight: 700, textAlign: 'center' }
const bare: CSSProperties = { width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }
export const G = {
  doc: { fontFamily: '"함초롬바탕", "HCR Batang", "Batang", serif', fontSize: '17.33px', lineHeight: 1.6, color: '#000', printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } as CSSProperties,
  title: { margin: 0, textAlign: 'center', fontSize: '26.6px', fontWeight: 700, lineHeight: 1.4 } as CSSProperties,
  h: { breakAfter: 'avoid', margin: '18px 0 0', fontSize: '20px', fontWeight: 700 } as CSSProperties,
  a: { margin: 0, paddingLeft: '38px', textIndent: '-24px', textAlign: 'justify' } as CSSProperties,
  b: { margin: 0, paddingLeft: '56px', textIndent: '-22px', textAlign: 'justify' } as CSSProperties,
  in: { margin: 0, paddingLeft: '20px', textIndent: '-20px' } as CSSProperties, // 칸 안의 번호 줄
  table: { ...bare, border: '2px solid #000', margin: '7px 0 0' } as CSSProperties,
  th, td: cell,
  head: { ...th, borderStyle: 'solid solid double', borderWidth: '1px 1px 3px' } as CSSProperties,
  mid: { ...cell, ...mid } as CSSProperties,
  right: { ...cell, textAlign: 'right' } as CSSProperties,
  roomy: { padding: '7px 9px', lineHeight: 1.6 } as CSSProperties,
  school: { margin: '26px 0 0', textAlign: 'center', fontSize: '24px', fontWeight: 700, letterSpacing: '3px' } as CSSProperties,
}

export const Cols = ({ w }: { w: (number | string)[] }) => <colgroup>{w.map((x, i) => <col key={i} style={x ? { width: typeof x === 'number' ? `${x}px` : x } : undefined} />)}</colgroup>

// 계획서·보고서 머리: 검정·파랑, 빨강·검정 줄 사이의 큰 제목과 오른쪽 아래 학교 이름
export function Cover({ title, by }: { title: ReactNode; by: ReactNode }) {
  const bar = (a: string, b: string) => <tr>{[a, b].map((c, i) => <td key={i} style={{ background: c, height: '4.6px', padding: 0, fontSize: '3px', lineHeight: 1 }} />)}</tr>
  return <>
    <table className="g-cover" style={bare}><Cols w={[92, 0]} /><tbody>
      {bar('#000000', '#006ddb')}
      <tr><td colSpan={2} className="t" style={{ fontFamily: HEAD, fontSize: '28px', lineHeight: 1.3, textAlign: 'center', padding: '12px 0 11px' }}>{title}</td></tr>
      {bar('#ea0000', '#000000')}
    </tbody></table>
    <p style={{ margin: '9px 0 0', textAlign: 'right', fontSize: '18.6px' }}>{by}</p>
  </>
}

// 오른쪽 위 결재란. off는 쓰는 종이에만 있는 빼기 단추
export function Approve({ names, off }: { names: { key: string; name: ReactNode }[]; off?: ReactNode }) {
  const box = (w: string): CSSProperties => ({ borderStyle: 'solid', borderColor: '#000', borderWidth: w, textAlign: 'center' })
  const last = names.length - 1
  return (
    <table className="g-appr" style={{ ...bare, margin: '9px 0 0' }}><Cols w={[0, 30, ...names.map(() => 78)]} /><tbody>
      <tr>
        <td rowSpan={2} style={{ padding: 0, verticalAlign: 'middle' }}>{off}</td>
        <td rowSpan={2} style={{ ...box('2px 1px 2px 2px'), padding: 0, verticalAlign: 'middle', fontSize: '15.3px', lineHeight: 1.5 }}><p style={{ margin: 0 }}>결</p><p style={{ margin: 0 }}>재</p></td>
        {names.map((n, i) => <td key={n.key} style={{ ...box(`2px ${i === last ? 2 : 1}px 1px 1px`), padding: '3px 0', fontSize: '14.6px', lineHeight: 1.3 }}>{n.name}</td>)}
      </tr>
      <tr>{names.map((n, i) => <td key={n.key} style={{ ...box(`1px ${i === last ? 2 : 1}px 2px 1px`), height: '44px', padding: 0, fontSize: '8px' }} />)}</tr>
    </tbody></table>
  )
}

export function Cut() {
  const dash = { borderBottom: '1.3px dashed #555', height: '9px', padding: 0 }
  return (
    <table className="g-cut" style={{ ...bare, margin: '22px 0 10px', fontSize: '4px', lineHeight: 1 }}><Cols w={[0, 92, 0]} /><tbody>
      <tr><td style={dash} /><td rowSpan={2} style={{ ...mid, padding: 0, fontSize: '12px', lineHeight: 1.3, color: '#444' }}>자르는 선</td><td style={dash} /></tr>
      <tr><td style={{ height: '9px', padding: 0 }} /><td style={{ padding: 0 }} /></tr>
    </tbody></table>
  )
}
