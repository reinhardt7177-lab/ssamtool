import { useState, type ReactNode, type Ref } from 'react'
import { useFit } from '../lib/fit'

export function Preview({ sheet, children }: { sheet: Ref<HTMLDivElement>; children: ReactNode }) {
  const [big, setBig] = useState(false) // 폰에서만 단추가 보인다
  return (
    <div className="nl-preview" ref={useFit(big ? .8 : 0)}>
      <button className="btn small nl-zoom no-print" onClick={() => setBig(b => !b)}>{big ? '한눈에 보기' : '크게 보기'}</button>
      <div className="nl-sheet" ref={sheet}>{children}</div>
    </div>
  )
}
