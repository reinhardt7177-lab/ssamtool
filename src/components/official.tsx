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

// 도구에서 내보내는 서류들이 같이 쓰는 조각
export const Paper = ({ title, children }: { title: ReactNode; children: ReactNode }) => <div style={G.doc}><p style={{ ...G.title, margin: '0 0 14px' }}>{title}</p>{children}</div>
export const Lines = ({ text }: { text: string }) => <>{text.split('\n').map((l, i) => <p key={i} style={{ margin: 0 }}>{l || '\u00a0'}</p>)}</>

const side: CSSProperties = { ...th, ...G.roomy }
// 머리칸이 왼쪽에 오는 표. 한 줄에 [이름, 값] 또는 [이름, 값, 이름, 값]
export function InfoTable({ rows, w = 112 }: { rows: [string, ReactNode, string?, ReactNode?][]; w?: number }) {
  const four = rows.some(r => r.length > 2)
  return <table style={G.table}><Cols w={four ? [w, 0, w, 0] : [w, 0]} /><tbody>{rows.map(([h, v, h2, v2]) => (
    <tr key={h}><th style={side}>{h}</th><td style={{ ...G.td, ...G.roomy }} colSpan={four && !h2 ? 3 : 1}>{v}</td>{h2 && <><th style={side}>{h2}</th><td style={{ ...G.td, ...G.roomy }}>{v2}</td></>}</tr>
  ))}</tbody></table>
}

// 머리줄이 위에 오는 표. al은 칸마다 l·c·r, foot의 첫 칸은 앞쪽 span칸을 합친다. 쪽이 넘어가면 머리줄이 다시 나온다
export function Grid({ w, head, al, rows, foot, span = 1, size = 15.3, high }: { w: number[]; head: string[]; al: string; rows: ReactNode[][]; foot?: ReactNode[]; span?: number; size?: number; high?: number }) {
  const at = (i: number): CSSProperties => ({ ...(al[i] === 'r' ? G.right : al[i] === 'c' ? G.mid : G.td), fontSize: `${size}px`, ...(high && { height: `${high}px`, padding: '1px 5px' }) })
  return <table style={{ ...G.table, margin: '14px 0 0' }}><Cols w={w} />
    <thead><tr>{head.map((h, i) => <th key={i} style={{ ...G.head, fontSize: `${size}px` }}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, y) => <tr key={y}>{r.map((v, i) => <td key={i} style={at(i)}>{v}</td>)}</tr>)}
      {foot && <tr>{foot.map((v, i) => (i ? <td key={i} style={{ ...at(i + span - 1), fontWeight: 700 }}>{v}</td> : <th key={i} colSpan={span} style={{ ...th, fontSize: `${size}px` }}>{v}</th>))}</tr>}</tbody></table>
}
