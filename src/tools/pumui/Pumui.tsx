import { useState } from 'react'
import * as XLSX from 'xlsx'
import { Ledger } from '../../components/Ledger'
import { CopyChip, PenNote, penToDock, PickFiles, safe, SayLine, seeNote, Tape, useDrop, type Pen, type Say } from '../../components/Rail'
import { Edit } from '../../job/Edit'
import { downloadBlob } from '../../lib/files'
import { htmlToHwpx, hwpText } from '../../lib/hwp'
import { calc } from '../../lib/num'
import { goTo } from '../../lib/paper'
import { useSaved } from '../../lib/saved'
import { check } from './check'
import { amountOf, basisLine, ITEM_COLS, itemsFromQuote, moneyText, parseItems, pumuiBody, SAMPLE_ITEMS, won, type Item, type Meta } from './items'
import '../../ledger.css'

const EMPTY: Item = { name: '', spec: '', unit: '개', qty: 1, price: 0 }
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const TD = 'border:1px solid #000;padding:3pt 5pt'

// 품의 제목·본문 뒤에 붙임(물품 구입 내역) 표를 이어 붙인 한글 문서용 HTML
function pumuiHtml(title: string, body: string, items: Item[], total: number) {
  const lines = body.split('\n').map(l => `<p>${esc(l).replace(/^ +/, m => '&nbsp;'.repeat(m.length * 2)) || '&nbsp;'}</p>`).join('')
  const rows = items.map(i => `<tr><td style="${TD}">${esc(i.name)}</td><td style="${TD}">${esc(i.spec)}</td><td style="${TD};text-align:center">${esc(i.unit)}</td><td style="${TD};text-align:right">${won(i.qty)}</td><td style="${TD};text-align:right">${won(i.price)}</td><td style="${TD};text-align:right">${won(amountOf(i))}</td></tr>`).join('')
  const head = ['품명', '규격', '단위', '수량', '단가(원)', '금액(원)'].map(h => `<td style="${TD};text-align:center;font-weight:bold;background:#eee">${h}</td>`).join('')
  return `<p style="font-size:15pt;font-weight:bold">${esc(title)}</p>${lines}<p>&nbsp;</p><p style="font-weight:bold">[붙임] 물품 구입 내역</p>`
    + `<table style="border-collapse:collapse;width:100%"><tr>${head}</tr>${rows}<tr><td style="${TD};text-align:center;font-weight:bold" colspan="5">합계</td><td style="${TD};text-align:right;font-weight:bold">${won(total)}</td></tr></table>`
}

export function Pumui() {
  const [items, setItems] = useSaved<Item[]>('pumui/items', SAMPLE_ITEMS)
  const [isSample, setIsSample] = useSaved('pumui/isSample', true)
  const [budget, setBudget] = useSaved('pumui/budget', '300000')
  const [meta, setMeta] = useSaved<Meta>('pumui/meta', { title: '', purpose: '4학년 수업 자료 제작', account: '', method: '학교장터(S2B) 구매', due: '', related: '' })
  const [okay, setOkay] = useState<string[]>([])
  const [quote, setQuote] = useState<number | null>(null)          // 견적서에서 읽은 줄이 시작하는 곳
  const [say, setSay] = useState<Say>('')

  const total = items.reduce((s, i) => s + amountOf(i), 0)
  const budgetN = calc(budget), left = budgetN - total
  const title = meta.title.trim() || `${meta.purpose.trim() || '교육 활동'} 물품 구입`
  const setRows = (r: Item[]) => { setItems(r); setIsSample(false) }

  const importQuote = async (fs: File[]) => {
    const f = fs[0]
    if (!/\.(pdf|hwpx?)$/i.test(f.name)) { setSay('견적서는 PDF나 한글 파일로 넣어 주세요.'); return }
    setSay('견적서 읽는 중… (처음 한 번은 한글 엔진을 받아요)')
    try {
      const { items: got, skipped } = itemsFromQuote(await hwpText(f))
      if (!got.length) { setSay('견적서에서 품목 표를 찾지 못했어요. 스캔한 견적서는 글자를 읽을 수 없어요. 표를 복사해 품명 칸에 붙여넣어 주세요.'); return }
      const was = items, sample = isSample
      setItems(xs => (sample ? got : [...xs, ...got])); setIsSample(false) // 읽는 동안 고친 표를 잃지 않게 지금 값에 붙인다
      setQuote(sample ? 0 : was.length)
      setSay({ text: `견적서에서 ${got.length}개 품목을 읽었어요.${skipped ? ` 금액이 맞지 않는 ${skipped}줄은 뺐어요.` : ''}`, undo: () => { setItems(was); setIsSample(sample); setQuote(null) } })
    } catch (e) { setSay(`견적서를 열지 못했어요: ${(e as Error).message ?? e}`) }
  }
  useDrop(importQuote)
  // 예시가 남아 있을 때 표를 붙여넣으면 예시를 지우고 넣는다
  const onRows = (r: Item[]) => setRows(isSample && r.length > items.length + 1 ? r.filter(x => !items.includes(x)) : r)

  const text = {
    title, body: pumuiBody(meta, items),
    basis: items.map(basisLine).join('\n') + `\n합계: ${won(total)}원`,
    table: [['품명', '규격', '단위', '수량', '단가', '금액'], ...items.map(i => [i.name, i.spec, i.unit, i.qty, i.price, amountOf(i)])].map(r => r.join('\t')).join('\n'),
  }
  const marks = check(items, meta, budgetN).filter(m => !okay.includes(m.p + m.text))
  const pens: Pen[] = [
    ...(quote !== null ? [{ key: 'quote', text: '견적서에서 읽은 수량과 단가가 맞는지 봐 주세요', go: () => goTo(`rows.${quote}.qty`), keep: { label: '맞아요', run: () => setQuote(null) } }] : []),
    ...marks.map(m => ({ key: m.p, text: m.text, go: m.p === 'limit' ? undefined : () => goTo(m.p), keep: m.soft ? { run: () => setOkay(o => [...o, m.p + m.text]) } : undefined })),
  ]
  const nums = new Map(pens.map((p, i) => [p.key, i + 1]))
  const slot = (k: keyof Meta, ask: string, value = meta[k]) => {
    const n = nums.get(k)
    return <Edit value={value} ask={ask} label={ask} dataKey={k} onChange={v => setMeta(m => ({ ...m, [k]: v }))} className={`bx-e${n ? ' pen' : ''}`} style={n ? { '--n': `"${n}"` } as React.CSSProperties : undefined} />
  }

  const saveHwpx = async () => {
    setSay('한글 파일 만드는 중… (처음 한 번은 한글 엔진을 받아요)')
    try { downloadBlob(await htmlToHwpx(pumuiHtml(title, text.body, items, total)), `${safe(title)}.hwpx`); setSay('한글 파일로 저장했어요.') }
    catch (e) { setSay(`한글 파일을 만들지 못했어요: ${(e as Error).message ?? e}`) }
  }
  const saveXlsx = () => {
    const ws = XLSX.utils.aoa_to_sheet([['품명', '규격', '단위', '수량', '단가', '금액'], ...items.map(i => [i.name, i.spec, i.unit, i.qty, i.price, amountOf(i)]), ['합계', '', '', '', '', total]])
    ws['!cols'] = [{ wch: 22 }, { wch: 22 }, { wch: 6 }, { wch: 6 }, { wch: 10 }, { wch: 12 }]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, '물품 구입 내역')
    downloadBlob(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${safe(title)}_품목내역.xlsx`)
    setSay('엑셀 파일로 저장했어요.')
  }
  const clear = () => { const was = items, s = isSample; setRows([]); setQuote(null); setSay({ text: '품목을 모두 비웠어요.', undo: () => { setItems(was); setIsSample(s) } }) }

  return (
    <div className="bench solo">
      <section className="book">
        <div className="bk-top"><div className="bk-title">{slot('title', '품의 제목', title)}</div><CopyChip name="제목" text={text.title} setSay={setSay} /></div>
        <div className="bk-bar"><h2>물품 구입 내역{isSample && <small>예시예요. 고쳐 쓰거나 표를 붙여넣으세요</small>}</h2>
          <button className="cp plain" onClick={clear}>비우기</button>
          <PickFiles className="cp dash" accept=".pdf,.hwp,.hwpx" multiple={false} onFiles={importQuote}>견적서 넣기</PickFiles>
          <CopyChip name="표" text={text.table} setSay={setSay} /></div>
        <Ledger cols={ITEM_COLS} rows={items} onRows={onRows} blank={EMPTY} marks={nums} parse={parseItems} setSay={setSay} fresh={quote ?? undefined}
          outs={[{ name: '금액(원)', w: 116, cls: 'f-amt', get: i => won(amountOf(items[i])) }]} foot={[won(total)]} />

        <div className="bk-body">
          <div className="bk-bar"><h2>품의 본문</h2><CopyChip name="본문" text={text.body} setSay={setSay} /></div>
          <div className="doc-t">
            <p>1. 관련: {slot('related', '관련 문서 (없으면 비워 두세요)')}</p>
            <p>2. {slot('purpose', '구입 목적')}에 필요한 물품을 다음과 같이 구입하고자 합니다.</p>
            <p className="s">가. 품명: <span className="auto">{items.length > 1 ? `${items[0].name} 외 ${items.length - 1}종` : items[0]?.name || '물품'}</span></p>
            <p className="s">나. 소요 예산: <span className="auto">{moneyText(total)}</span></p>
            <p className="s">다. 예산 과목: {slot('account', '교과 활동 운영 / 수업 운영 물품')}</p>
            <p className="s">라. 구입 방법: {slot('method', '구입 방법')}</p>
            <p className="s">마. 납품 기한: {slot('due', '2026. 12. 30.')}</p>
            <p className="gap">붙임&nbsp; 물품 구입 내역 1부.&nbsp; 끝.</p>
          </div>
          <p className="legend">점선 밑줄은 표에서 저절로 채워져요. 비워 둔 항목은 복사할 때 빠지고 번호가 다시 매겨져요.</p>
        </div>
      </section>

      <aside className="bx-rail">
        <PenNote list={pens} clear="빈칸, 예산, 납품 기한을 봤어요. 이제 옮겨도 돼요." />
        <Tape title="계산" chip={<CopyChip name="산출 기초" text={text.basis} setSay={setSay} />} total={won(total)}
          lines={items.map(i => ({ name: i.name || '(품명 없음)', how: `${won(i.qty)}${i.unit} × ${won(i.price)}`, val: won(amountOf(i)) }))}>
          <dt>합계</dt><dd className="tot">{won(total)}</dd><dd className="ko">{moneyText(total).replace(/^.*\((.*)\)$/, '$1')}</dd>
          <dt className="rule" />
          <dt><label htmlFor="budget">예산 잔액</label></dt>
          <dd className="in"><input id="budget" data-k="budget" inputMode="numeric" value={budgetN ? won(budgetN) : ''} placeholder="0" onFocus={e => e.target.select()} onChange={e => setBudget(e.target.value.replace(/[^\d]/g, ''))} /></dd>
          {budgetN > 0 && <><dt>{left < 0 ? '모자란 돈' : '남는 돈'}</dt><dd className={`left${left < 0 ? ' over' : ''}`}>{left < 0 ? `−${won(-left)}` : won(left)}</dd></>}
        </Tape>
        <div className="bx-out"><button onClick={saveHwpx}>한글로 저장</button><button onClick={saveXlsx}>엑셀로 저장</button></div>
        <SayLine say={say} setSay={setSay} />
      </aside>

      <div className="bx-dock">
        <button {...penToDock(pens.length)} onClick={seeNote} />
        <button onClick={saveXlsx}>엑셀 저장</button>
        <button className="main" onClick={saveHwpx}>한글로 저장</button>
      </div>
    </div>
  )
}
