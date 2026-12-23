import { useEffect, useRef } from 'react'

const A4 = 794 // 210mm를 화면 px로

// A4 미리보기 상자에 붙인다: 칸 너비에 맞춰 종이 배율(--z)을 정한다. least보다 작아지지는 않는다(그때는 옆으로 민다)
export function useFit(least = 0) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => el.style.setProperty('--z', String(Math.min(1, Math.max(least, (el.clientWidth - 32) / A4)))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [least])
  return box
}
