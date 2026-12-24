import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import Lenis from 'lenis'
import { JobsHome } from './job/JobsHome'
import { Finder } from './components/Finder'
import { ErrorBoundary } from './components/ErrorBoundary'
import { lazyTool } from './lib/lazyTool'
import { useRoute } from './lib/route'
import { clearDraft, useHasDraft } from './lib/saved'
import { AREAS, findTool, type Area } from './registry'

gsap.registerPlugin(useGSAP)

// 도구는 열 때 받는다 (한꺼번에 받으면 1.5MB)
const SCREENS: Record<string, ComponentType> = {
  'doc-shrink': lazyTool(() => import('./tools/docShrink/DocShrink').then(m => m.DocShrink)),
  'pdf-merge': lazyTool(() => import('./tools/pdfMerge/PdfMerge').then(m => m.PdfMerge)),
  'convert': lazyTool(() => import('./tools/convert/Convert').then(m => m.Convert)),
  'plan-rewrite': lazyTool(() => import('./tools/planRewrite/PlanRewrite').then(m => m.PlanRewrite)),
  'allowance': lazyTool(() => import('./tools/allowance/Allowance').then(m => m.Allowance)),
  'minutes': lazyTool(() => import('./tools/minutes/Minutes').then(m => m.Minutes)),
  'gongmun-draft': lazyTool(() => import('./tools/gongmunDraft/GongmunDraft').then(m => m.GongmunDraft)),
  'attendance': lazyTool(() => import('./tools/attendance/Attendance').then(m => m.Attendance)),
  'budget': lazyTool(() => import('./tools/budget/Budget').then(m => m.Budget)),
  'report': lazyTool(() => import('./tools/report/Report').then(m => m.Report)),
  'inspection': lazyTool(() => import('./tools/inspection/Inspection').then(m => m.Inspection)),
  'transfer': lazyTool(() => import('./tools/transfer/Transfer').then(m => m.Transfer)),
  'sign-sheet': lazyTool(() => import('./tools/signSheet/SignSheet').then(m => m.SignSheet)),
  'label-maker': lazyTool(() => import('./tools/labels/LabelMaker').then(m => m.LabelMaker)),
  'gongmun-check': lazyTool(() => import('./tools/gongmunCheck/GongmunCheck').then(m => m.GongmunCheck)),
  'newsletter': lazyTool(() => import('./tools/newsletter/Newsletter').then(m => m.Newsletter)),
  'pumui': lazyTool(() => import('./tools/pumui/Pumui').then(m => m.Pumui)),
  'reply-collect': lazyTool(() => import('./tools/replyCollect/ReplyCollect').then(m => m.ReplyCollect)),
  'field-trip': lazyTool(() => import('./tools/fieldTrip/FieldTrip').then(m => m.FieldTrip)),
  'counsel-week': lazyTool(() => import('./tools/counselWeek/CounselWeek').then(m => m.CounselWeek)),
  'safety-hours': lazyTool(() => import('./tools/safetyHours/SafetyHours').then(m => m.SafetyHours)),
}

// 바인더 종이로 감싸지 않고 파일철 위에 바로 펼치는 도구와 한 줄 안내 (bench.css, desk.css, ledger.css)
const ON_PAPER = '종이의 글자를 눌러 바로 고치세요', ON_TABLE = '표에 바로 쓰고, 엑셀 표는 붙여넣으세요'
const BENCH: Record<string, string> = {
  'newsletter': ON_PAPER, 'gongmun-draft': ON_PAPER, 'minutes': ON_PAPER, 'report': ON_PAPER,
  'pdf-merge': '쪽을 끌거나 눌러서 차례를 바꾸세요', 'doc-shrink': '파일을 놓으면 속에 든 사진이 보여요', 'convert': '파일을 놓고 바꿀 형식을 고르세요',
  'pumui': ON_TABLE, 'allowance': ON_TABLE, 'inspection': ON_TABLE,
  'gongmun-check': '빨간 글씨를 누르면 그대로 고쳐져요', 'plan-rewrite': '가운데 손잡이를 끌어 올해 종이를 덮어 보세요', 'sign-sheet': '종이에 이름을 쓰고, QR로 서명을 받으세요', 'field-trip': '달력에서 기간을 고르고 종이에 쓰세요',
  'label-maker': '라벨지 빈칸에 이름을 바로 쓰세요', 'reply-collect': '도장을 고르고 학생 칸을 쓱 문지르세요', 'counsel-week': '이름표를 끌어 시간을 옮기세요', 'transfer': '날짜만 정하면 할 일이 날짜에 맞춰 놓여요',
  'budget': '에듀파인 표를 아무 데나 붙여넣으세요', 'attendance': '표시, 달, 이름을 눌러 골라 보세요', 'safety-hours': '빈칸을 눌러 기록을 채우세요',
}

const JobScreen = lazy(() => import('./job/JobScreen').then(m => ({ default: m.JobScreen })))

const vars = (o: Record<string, string>) => o as React.CSSProperties
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const EASE = 'power3.inOut'

// 탭 곡선: 글자 상자에 붙은 쪽은 위가 평평하고, 바깥쪽은 S자로 내려가 띠에 붙는다.
// 레퍼런스와 같은 짜임(같은 SVG를 왼쪽은 좌우 반전)으로, 곡선 모양은 새로 그렸다.
const CURVE = 'M0 0C11 0 17.5 3.4 23 11.2L38.6 33C43.6 40.1 50.4 44 62 44H0Z'

function Tag({ href, bg, fg, current, children }: { href?: string; bg: string; fg: string; current?: boolean; children: React.ReactNode }) {
  const El = href ? 'a' : 'span'
  return (
    <El className="tag" href={href} style={vars({ '--bg': bg, '--fg': fg })} aria-current={current ? 'page' : undefined}>
      <svg className="tag__start" viewBox="0 0 62 44" preserveAspectRatio="none" aria-hidden="true"><path d={CURVE} fill="currentColor" /></svg>
      <span className="tag__mid">{children}</span>
      <svg className="tag__end" viewBox="0 0 62 44" preserveAspectRatio="none" aria-hidden="true"><path d={CURVE} fill="currentColor" /></svg>
    </El>
  )
}

// 글자 단위로 쪼갠 제목: 단어마다 가림막을 두고 글자가 아래·옆에서 들어온다
function Split({ text }: { text: string }) {
  return (
    <span className="split" aria-label={text}>
      {text.split(' ').map((w, i, all) => (
        <span key={i} aria-hidden="true">
          <span className="w">{[...w].map((c, k) => <span key={k} className="ch" style={vars({ '--i': String(text.split(' ').slice(0, i).join('').length + k) })}>{c}</span>)}</span>
          {i < all.length - 1 && ' '}
        </span>
      ))}
    </span>
  )
}

const READY = AREAS.flatMap(a => a.tools.filter(t => t.status === 'ready').map(t => ({ tool: t, area: a })))

function useLenis() {
  useEffect(() => {
    if (reduce()) return
    // 표·미리보기·글상자처럼 안에서 따로 스크롤되는 곳은 Lenis가 건드리지 않는다
    const lenis = new Lenis({ lerp: 0.075, prevent: (node: HTMLElement) => !!node.closest?.('textarea, select, .scroll-x, .preview, .nl-preview, .issues, .rd-at-w, .cw-notice, .pm-body, .sign-pad, .minis, .tape ol, .bd-cmp, .bd-wl') })
    let id = 0
    const raf = (t: number) => { lenis.raf(t); id = requestAnimationFrame(raf) }
    id = requestAnimationFrame(raf)
    const top = () => lenis.scrollTo(0, { immediate: true })
    addEventListener('hashchange', top)
    return () => { cancelAnimationFrame(id); removeEventListener('hashchange', top); lenis.destroy() }
  }, [])
}

export default function App() {
  const route = useRoute()
  const found = findTool(route)
  const jobId = route.match(/^job\/(\w+)$/)?.[1]
  useLenis()

  return (
    <div className="desk">
      <header className="topbar no-print">
        <div className="topbar-left">
          {(found || jobId) && <a className="back" href="#">← 전체 파일철</a>}
        <span className="safe">{found?.tool.id === 'sign-sheet' ? '이 도구는 서명을 받는 동안에만 서버를 써요' : jobId ? '폰 서명을 받을 때만 서버를 써요' : '파일과 명단은 이 브라우저 안에서만 처리돼요'}</span>
        </div>
        <a className="brand" href="#">Ssamtool</a>
        <Finder />
      </header>
      {found && SCREENS[found.tool.id] ? <Case key={found.tool.id} areaId={found.area.id} toolId={found.tool.id} />
        : jobId ? <ErrorBoundary><Suspense fallback={<p className="job-say">여는 중…</p>}><JobScreen key={jobId} id={jobId} /></Suspense></ErrorBoundary>
        : <Home />}
    </div>
  )
}

function Case({ areaId, toolId }: { areaId: string; toolId: string }) {
  const area = AREAS.find(a => a.id === areaId)!
  const tool = area.tools.find(t => t.id === toolId)!
  const root = useRef<HTMLDivElement>(null)
  const Screen = SCREENS[toolId]
  const bench = BENCH[toolId]
  const hasDraft = useHasDraft(toolId)
  const [round, setRound] = useState(0) // 처음 상태로 되돌리면 도구를 새로 그린다
  const reset = () => {
    if (!confirm('이 도구에 쓴 내용을 지우고 처음 예시로 되돌릴까요?')) return
    clearDraft(toolId)
    setRound(n => n + 1)
  }
  const [tagsLen, setTagsLen] = useState(0)

  // 세로 인덱스는 화면을 따라 내려오며 늘 전부 보인다. 파일철이 인덱스보다 짧아지지 않게만 맞춘다.
  useLayoutEffect(() => {
    const tags = root.current?.querySelector('.side-tags') as HTMLElement | null
    if (!tags) return
    const measure = () => setTagsLen(tags.offsetWidth)
    measure()
    const now = tags.querySelector<HTMLElement>('[aria-current]') // 폰에서는 옆으로 미는 줄이라 지금 영역이 보이게 맞춘다
    if (now) tags.scrollLeft = now.offsetLeft - (tags.clientWidth - now.offsetWidth) / 2
    const ro = new ResizeObserver(measure)
    ro.observe(tags)
    return () => ro.disconnect()
  }, [])
  const idx = READY.findIndex(r => r.tool.id === toolId)
  const next = READY[(idx + 1) % READY.length]

  // 들어올 때: 파일철이 아래에서 솟고, 표지가 책장처럼 넘어가고, 제목 글자가 왼쪽에서 들어온다
  useGSAP(() => {
    if (reduce()) return
    const tl = gsap.timeline()
    tl.from('.case-folder', { y: '70vh', duration: 1, ease: EASE }, 0)
      .from('.case-title .ch', { xPercent: -150, opacity: 0, duration: .8, stagger: .025, ease: 'power4.out' }, .15)
      .from('.case-meta', { y: 16, opacity: 0, duration: .6, ease: 'power3.out' }, .5)
      .from('.side-tags .tag', { y: '110%', duration: .6, stagger: .06, ease: 'power3.out', clearProps: 'transform' }, .85)
    if (!bench) tl.set('.cover', { display: 'block' }, 0)
      .fromTo('.cover', { rotateY: 0 }, { rotateY: -180, duration: 1.1, ease: EASE }, .55)
      .set('.cover', { display: 'none' }, 1.65)
  }, { scope: root })

  const screen = <ErrorBoundary><Suspense fallback={<p className="note">여는 중…</p>}><Screen key={round} /></Suspense></ErrorBoundary>
  return (
    <div className="case" ref={root}>
      <h1 className="case-title no-print"><Split text={tool.name} /></h1>
      <div className="case-meta no-print">
        <span>{area.en}</span>
        {area.tools.map(t => t.status === 'ready'
          ? <a key={t.id} href={`#/${t.id}`} aria-current={t.id === tool.id ? 'page' : undefined} style={vars({ '--c': area.color === '#000000' ? '#fdfaf7' : area.color })}>{t.name}</a>
          : <span key={t.id} aria-disabled="true">{t.name} · 만드는 중</span>)}
        {bench && <p className="how">{bench}{hasDraft && <button onClick={reset}>처음 상태로</button>}</p>}
      </div>

      <div className="case-folder" style={vars({ '--c': area.color, '--ci': area.ink })}>
        <div className="side-rail no-print"><div className="side-sticky" style={{ height: tagsLen || undefined }}>
        <nav className="side-tags" aria-label="다른 영역">
          {AREAS.map(a => {
            const first = a.tools.find(t => t.status === 'ready')
            return first ? <Tag key={a.id} href={`#/${first.id}`} bg={a.color} fg={a.ink} current={a.id === area.id}>{a.short}</Tag> : null
          })}
        </nav></div></div>
        <div className={`case-folder__inner${bench ? ' flat' : ''}`} style={{ minHeight: tagsLen ? tagsLen + 24 : undefined }}>
          {bench ? screen : <>
          <div className="paper">
            <div className="paper__clip no-print" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <span key={i} />)}</div>
            <svg className="paperclip no-print" viewBox="0 0 24 107" aria-hidden="true"><path d="M17 20v62a7 7 0 0 1-14 0V12a9 9 0 0 1 18 0v66a3.5 3.5 0 0 1-7 0V22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
            <div className="paper__body canvas">
              <p className="paper-lede no-print">{tool.summary}</p>
              {hasDraft && <p className="draft-line no-print">쓴 내용은 이 브라우저에 저장돼요<button onClick={reset}>처음 상태로</button></p>}
              {screen}
            </div>
          </div>
          <div className="cover" aria-hidden="true" />
          </>}
        </div>
      </div>

      <a className="next-band no-print" href={`#/${next.tool.id}`} style={vars({ '--nb': next.area.color, '--ni': next.area.ink })}>
        <Tag bg={next.area.color} fg={next.area.ink}>{next.tool.name}</Tag>
        <span className="next-body"><span>{next.tool.summary}</span><b>다음 도구 →</b></span>
      </a>
    </div>
  )
}

const PALETTE = AREAS.map(x => ({ color: x.color, ink: x.ink }))
function tabColor(a: Area, k: number) {
  if (k === 0) return { color: a.color, ink: a.ink }
  // 탭은 바로 위 띠에 얹히므로 위 띠와 같은 색이면 그 띠에 묻힌다. 제 띠 색과 위 띠 색을 모두 뺀다
  const above = AREAS[AREAS.indexOf(a) - 1]?.color
  const others = PALETTE.filter(p => p.color !== a.color && p.color !== above)
  return others[(AREAS.indexOf(a) * 2 + k) % others.length]
}

function Band({ a, i, open, hover, onToggle, onHover, onLeave, onOpenTool }: {
  a: Area; i: number; open: boolean; hover: number | null; onToggle: () => void; onHover: (i: number) => void; onLeave: () => void; onOpenTool: (e: React.MouseEvent, id: string) => void
}) {
  const more = useRef<HTMLDivElement>(null)
  const ready = a.tools.filter(t => t.status === 'ready')

  // 띠를 누르면 안쪽 서류가 펼쳐지고 접힌다 (레퍼런스와 같은 0.65초 곡선)
  useGSAP(() => {
    const el = more.current!
    if (reduce()) { el.style.height = open ? 'auto' : '0px'; return }
    gsap.to(el, { height: open ? 'auto' : 0, duration: .65, ease: 'power3.out' })
    if (open) gsap.from(el.querySelectorAll('.doc'), { y: 30, opacity: 0, duration: .5, stagger: .05, delay: .1, ease: 'power3.out', clearProps: 'transform,opacity' })
  }, { dependencies: [open] })

  return (
    <section
      className={`band${open ? ' open' : ''}${hover !== null && i > hover ? ' is-rotated' : ''}${hover === i ? ' is-hover' : ''}`}
      id={`area-${a.id}`}
      style={vars({ '--bb': a.color, '--bi': a.ink, '--i': String(i) })}
      onMouseEnter={() => onHover(i)}
      onMouseLeave={onLeave}
    >
      <div className={`band-tabs${ready.length > 3 ? ' many' : ''}`} onClick={e => { const t = (e.target as HTMLElement).closest('a.tag') as HTMLAnchorElement | null; if (t) onOpenTool(e, t.hash.replace('#/', '')) }}>
        {ready.map((t, k) => { const c = tabColor(a, k); return <Tag key={t.id} href={`#/${t.id}`} bg={c.color} fg={c.ink}>{t.name}</Tag> })}
      </div>
      <div className="band-body">
        <button className="band-bar" aria-expanded={open} onClick={onToggle}>
          <b>{a.name}</b><span className="en">{a.en}</span>
          <svg className="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5" /></svg>
        </button>
        <div className="band-more" ref={more}>
          <div className="band-inner" data-n={a.tools.length}>
            <p className="band-desc">{a.desc}</p>
            <div className="docs">
            {a.tools.map(t => t.status === 'ready' ? (
              <a key={t.id} className="doc" href={`#/${t.id}`} onClick={e => onOpenTool(e, t.id)}>
                <b>{t.name}</b>
                <span>{t.summary}</span>
                <span className="doc-foot">{t.formats?.join(' · ')}<span className="go">열기 →</span></span>
              </a>
            ) : (
              <div key={t.id} className="doc soon">
                <b>{t.name}</b>
                <span>{t.summary}</span>
                <span className="doc-foot">만드는 중</span>
              </div>
            ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Home() {
  const scope = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState<string | null>(AREAS[0].id)
  const [hover, setHover] = useState<number | null>(null)
  const leaving = useRef(false)
  // 마우스를 띠에 잠깐 올려 두면 그 띠가 펼쳐진다 (지나가기만 할 때 출렁이지 않게 0.2초 기다림)
  const hoverTimer = useRef<number>(0)
  const hoverBand = (i: number | null) => {
    setHover(i)
    clearTimeout(hoverTimer.current)
    if (i !== null && matchMedia('(hover: hover)').matches) hoverTimer.current = window.setTimeout(() => setOpen(AREAS[i].id), 200)
  }
  // 처음 등장(제목 글자가 솟고 띠가 크게 날아와 쌓이는 것)은 CSS 애니메이션으로 한다.
  // 띠에는 마우스용 CSS 전환이 있어 GSAP 값이 남으면 띠가 확대된 채 멈출 수 있었다.

  // 도구를 고르면: 다른 띠는 아래로 빠지고 제목은 흩어진 뒤 이동한다
  const { contextSafe } = useGSAP({ scope })
  const openTool = contextSafe((e: React.MouseEvent, id: string) => {
    if (reduce() || leaving.current || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    leaving.current = true
    const picked = (e.currentTarget as HTMLElement).closest('.band')
    const others = [...document.querySelectorAll('.band')].filter(b => b !== picked)
    const tl = gsap.timeline({ onComplete: () => { location.hash = `/${id}` } })
    tl.to('.hero .ch', { yPercent: 100, duration: .45, stagger: -.004, ease: 'power2.in' }, 0)
      .to(others, { yPercent: 120, opacity: 0, duration: .75, stagger: .06, ease: 'power2.out' }, 0)
      .to(picked, { y: -40, duration: .75, ease: 'power2.out' }, 0)
  })

  return (
    <div ref={scope}>
      <header className="hero home-hero">
        <h1><Split text="Teacher's Files" /><span className="ko"><Split text="선생님 잡업무 파일철" /></span></h1>
      </header>
      <JobsHome />
      <div className="bands-stack" onMouseLeave={() => hoverBand(null)}>
        {AREAS.map((a, i) => (
          <Band key={a.id} a={a} i={i} open={open === a.id} hover={hover}
            onToggle={() => setOpen(o => (o === a.id ? null : a.id))}
            onHover={hoverBand} onLeave={() => {}} onOpenTool={openTool} />
        ))}
      </div>
    </div>
  )
}
