import { useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import qrcode from 'qrcode-generator'
import type { Entry } from '../lib/sign'

export function Qr({ text }: { text: string }) {
  const d = useMemo(() => {
    const q = qrcode(0, 'M'); q.addData(text); q.make()
    const n = q.getModuleCount()
    let path = ''
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`
    return { n, path }
  }, [text])
  return <svg className="sg-qr" viewBox={`-2 -2 ${d.n + 4} ${d.n + 4}`} role="img" aria-label="서명 링크 QR"><rect x="-2" y="-2" width={d.n + 4} height={d.n + 4} fill="#fff" /><path d={d.path} fill="#141414" /></svg>
}

// 전자칠판용 큰 QR. 파일철이 3D로 기울어 있어 그 안에서는 화면 전체를 덮지 못해 body에 바로 붙인다
export function SignWall({ title, link, entries, total, onClose }: { title: string; link: string; entries: Entry[]; total: number; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [onClose])
  return createPortal(
    <div className="sg-wall no-print" role="dialog" aria-label="서명 QR" onClick={onClose}>
      <div className="sg-wall-card">
        <div className="sg-kicker">SIGN-IN SHEET<span>폰 카메라로 찍어 주세요</span></div>
        <h2>{title}</h2>
        <Qr text={link} />
        <div className="sg-wall-count"><b className="num">{entries.length}</b>{total ? <span className="num"> / {total}명</span> : <span>명</span>} 서명</div>
        <p className="sg-wall-last">{entries.slice(-6).reverse().map(e => e.name).join(' · ') || '첫 서명을 기다리고 있어요'}</p>
      </div>
      <span className="sg-wall-close">화면을 누르면 닫혀요</span>
    </div>, document.body)
}
