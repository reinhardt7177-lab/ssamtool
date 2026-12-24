import { useRef, useState, type CSSProperties } from 'react'
import { S } from '../../components/docStyle'
import { Ledger } from '../../components/Ledger'
import { PageDesk } from '../../components/PageDesk'
import { PenNote, penToDock, PickFiles, safe, SayLine, seeNote, Tape, useDrop, useExport, type Pen, type Say } from '../../components/Rail'
import { Edit } from '../../job/Edit'
import type { Desk } from '../../lib/desk'
import { downloadBlob, formatBytes } from '../../lib/files'
import { goTo } from '../../lib/paper'
import { joinPages, type Page } from '../../lib/pdf'
import { peekSaved, useSaved } from '../../lib/saved'
import { useSchoolName } from '../../lib/school'
import { layOut } from '../pdfMerge/PdfMerge'
import { amountOf, ITEM_COLS, moneyText, parseItems, won, type Item } from '../pumui/items'
import { check, type Facts } from './check'
import '../../desk.css'
import '../../ledger.css'

const SAMPLE = {
  title: '4학년 수업 자료 제작 물품 구입', vendor: '○○문구', delivered: '2026. 11. 10.', checked: '2026. 11. 10.',
  inspector: '교사 ○○○', witness: '행정실 주무관 ○○○',
  items: '품명\t규격\t단위\t수량\t단가\n복사용지\tA4 80g\t박스\t3\t24500\n보드마커\t4색 세트\t세트\t10\t5800',
}

export function Inspection() {
  const [f, setF] = useSaved('inspection/f', SAMPLE)
  const [rows, setRows] = useSaved<Item[]>('inspection/rows', () => parseItems(f.items).items) // 예전에는 품목을 f.items에 글로 적었다
  const [school, setSchool] = useSchoolName()
  const [proof, setProof] = useState<Desk<Page>>({ files: [], pages: [] })
  const [okay, setOkay] = useState<string[]>([])
  const [say, setSay] = useState<Say>('')
  const [busy, setBusy] = useState(false)
  const out = useRef<HTMLDivElement>(null)
  const { saveHwpx, copy } = useExport(out, `${f.title} 검수조서`, setSay)
  const total = rows.reduce((s, i) => s + amountOf(i), 0)

  const addProof = async (fs: File[]) => {
    if (busy) return
    setBusy(true)
    const bad = await layOut(fs, (name, pages) => setProof(d => ({ files: [...d.files, { id: pages[0].fid, name }], pages: [...d.pages, ...pages] })), setSay)
    setBusy(false)
    setSay(bad.length ? `못 넣은 파일: ${bad.join(', ')}` : '증빙을 펼쳤어요.')
  }
  useDrop(addProof)
  const saveProof = async () => {
    setBusy(true); setSay('증빙 묶는 중…')
    try {
      const bytes = await joinPages(proof.pages), name = `${safe(f.title)}_증빙.pdf`
      downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), name); setSay(`${name} 파일로 저장했어요 (${formatBytes(bytes.length)}).`)
    } catch (e) { setSay(`묶지 못했어요: ${(e as Error).message}`) }
    setBusy(false)
  }
  const bought = peekSaved<Item[]>('pumui/items') // 품의 도우미에서 고쳐 쓴 품목이 있으면 가져올 수 있다
  const fromPumui = () => { const was = rows; setRows(bought!); setSay({ text: `품의 도우미에서 ${bought!.length}개 품목을 가져왔어요.`, undo: () => setRows(was) }) }

  const marks = check(f, rows).filter(m => !okay.includes(m.p + m.text))
  const nums = new Map(marks.map((m, i) => [m.p, i + 1]))
  const pens: Pen[] = marks.map(m => ({ key: m.p, text: m.text, go: () => goTo(m.p), keep: m.soft ? { run: () => setOkay(o => [...o, m.p + m.text]) } : undefined }))
  const slot = (k: keyof Facts, ask: string) => {
    const n = nums.get(k)
    return <Edit value={f[k]} ask={ask} label={ask} dataKey={k} onChange={v => setF(p => ({ ...p, [k]: v }))} className={`bx-e${n ? ' pen' : ''}`} style={n ? { '--n': `"${n}"` } as CSSProperties : undefined} />
  }

  return (
    <>
      <div className="bench solo no-print">
        <div className="bx-mid">
          <section className="book">
            <div className="bk-top"><div className="bk-title">검수조서</div></div>
            <dl className="facts">
              <dt>건명</dt><dd>{slot('title', '건명')}</dd><dt>납품 업체</dt><dd>{slot('vendor', '납품 업체')}</dd>
              <dt>납품일</dt><dd>{slot('delivered', '2026. 11. 10.')}</dd><dt>검수일</dt><dd>{slot('checked', '2026. 11. 10.')}</dd>
            </dl>
            <div className="bk-bar"><h2>검수한 물품</h2>{bought && bought.length > 0 && <button className="cp" onClick={fromPumui}>품의 품목 가져오기</button>}</div>
            <Ledger cols={ITEM_COLS} rows={rows} onRows={setRows} blank={{ name: '', spec: '', unit: '개', qty: 1, price: 0 }} marks={nums} parse={parseItems} setSay={setSay}
              outs={[{ name: '금액(원)', w: 116, cls: 'f-amt', get: i => won(amountOf(rows[i])) }]} foot={[won(total)]} />
            <div className="bk-body doc-t">
              <p>위 물품을 검수한 결과 규격·수량·품질에 이상이 없음을 확인합니다.</p>
              <p className="sig gap"><span className="auto">{f.checked}</span></p>
              <p className="sig">검수자: {slot('inspector', '교사 이름')} (인)</p>
              <p className="sig">입회자: {slot('witness', '입회자 이름')} (인)</p>
              <p className="gap" style={{ textAlign: 'center', fontWeight: 700 }}><Edit className="bx-e" value={school} ask="학교 이름" label="학교 이름" onChange={setSchool} />장 귀하</p>
            </div>
          </section>
          <section className="proof">
            <h2>증빙 묶기</h2>
            <p className="lead">견적서, 거래명세서, 물품 사진을 놓으면 쪽마다 펼쳐요. 차례를 맞춰 PDF 하나로 저장해요.</p>
            <div className="deskb"><PageDesk desk={proof} setDesk={setProof} setSay={setSay} label="증빙" add={<PickFiles className="add" accept=".pdf,image/*" onFiles={addProof}>+ 증빙 더하기<small>끌어다 놓아도 돼요</small></PickFiles>} /></div>
          </section>
        </div>

        <aside className="bx-rail">
          <PenNote list={pens} clear="빈칸과 납품일, 검수일을 봤어요. 이제 내보내도 돼요." />
          <Tape title="계산" total={won(total)} lines={rows.map(i => ({ name: i.name || '(품명 없음)', how: `${won(i.qty)}${i.unit} × ${won(i.price)}`, val: won(amountOf(i)) }))}>
            <dt>합계</dt><dd className="tot">{won(total)}</dd><dd className="ko">{moneyText(total).replace(/^.*\((.*)\)$/, '$1')}</dd>
          </Tape>
          <div className="bx-out">
            <button className="main" onClick={() => print()}>인쇄 · PDF로 저장</button>
            <button onClick={saveHwpx}>한글로 저장</button><button onClick={copy}>한글에 붙일 복사</button>
            {proof.pages.length > 0 && <button style={{ gridColumn: '1 / -1' }} disabled={busy} onClick={saveProof}>증빙 {proof.pages.length}쪽을 PDF로 저장</button>}
          </div>
          <SayLine say={say} setSay={setSay} />
        </aside>
        <div className="bx-dock">
          <button {...penToDock(marks.length)} onClick={seeNote} />
          {proof.pages.length > 0 ? <button disabled={busy} onClick={saveProof}>증빙 저장</button> : <button onClick={saveHwpx}>한글로 저장</button>}
          <button className="main" onClick={() => print()}>인쇄 · PDF</button>
        </div>
      </div>

      <div className="bx-print" ref={out} aria-hidden="true"><div style={S.doc}>
        <div style={S.title}>검 수 조 서</div>
        <table style={S.table}><tbody>
          <tr><th style={{ ...S.head, width: '18%' }}>건명</th><td style={S.cell} colSpan={3}>{f.title}</td></tr>
          <tr><th style={S.head}>납품 업체</th><td style={S.cell}>{f.vendor}</td><th style={{ ...S.head, width: '18%' }}>금액</th><td style={S.cell}>{moneyText(total)}</td></tr>
          <tr><th style={S.head}>납품일</th><td style={S.cell}>{f.delivered}</td><th style={S.head}>검수일</th><td style={S.cell}>{f.checked}</td></tr>
        </tbody></table>
        <table style={S.table}><tbody>
          <tr>{['품명', '규격', '단위', '수량', '단가', '금액'].map(h => <th key={h} style={S.head}>{h}</th>)}</tr>
          {rows.map((i, k) => (
            <tr key={k}><td style={S.cell}>{i.name}</td><td style={S.cell}>{i.spec}</td><td style={{ ...S.cell, ...S.center }}>{i.unit}</td>
              <td style={{ ...S.cell, ...S.right }}>{won(i.qty)}</td><td style={{ ...S.cell, ...S.right }}>{won(i.price)}</td><td style={{ ...S.cell, ...S.right }}>{won(amountOf(i))}</td></tr>
          ))}
          <tr><th style={S.head} colSpan={5}>합계</th><td style={{ ...S.cell, ...S.right, fontWeight: 700 }}>{won(total)}</td></tr>
        </tbody></table>
        <p>위 물품을 검수한 결과 규격·수량·품질에 이상이 없음을 확인합니다.</p>
        <p style={S.right}>{f.checked}</p>
        <p style={S.right}>검수자: {f.inspector} (인)</p>
        <p style={S.right}>입회자: {f.witness} (인)</p>
        <p style={{ ...S.center, fontWeight: 700, fontSize: '13pt', marginTop: '14pt' }}>{school}장 귀하</p>
      </div></div>
    </>
  )
}
