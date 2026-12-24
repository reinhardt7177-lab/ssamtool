import { useEffect, useRef, useState } from 'react'

// 쓰던 내용을 이 브라우저에 저장해, 새로고침하거나 다른 도구에 다녀와도 이어 쓰게 한다.
// 열쇠는 "도구/칸" 꼴로 적는다. 학생 건강·출결이나 보호자 연락처가 담기는 도구(출결 통계, 체험학습)에는 쓰지 않는다:
// 교무실 공용 컴퓨터에 남기 때문이다.
const PREFIX = 'ssamtool.draft.'
const CHANGED = 'ssamtool:draft'
const isObj = (x: unknown): x is object => typeof x === 'object' && x !== null && !Array.isArray(x)

export function useSaved<T>(key: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    const init = typeof initial === 'function' ? (initial as () => T)() : initial
    try {
      const raw = localStorage.getItem(PREFIX + key)
      if (raw === null) return init
      const got = JSON.parse(raw) as T
      return isObj(init) && isObj(got) ? { ...init, ...got } : got // 나중에 칸이 늘어도 빈 값이 생기지 않게
    } catch { return init }
  })
  const prev = useRef(value)
  useEffect(() => {
    if (value === prev.current) return // 처음 연 예시는 저장하지 않는다
    prev.current = value
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)) } catch { /* 저장 못 해도 쓰는 데는 문제 없음 */ }
    dispatchEvent(new Event(CHANGED))
  }, [key, value])
  return [value, setValue] as const
}

// 저장된 값을 한 번 읽기만 한다 (저장 꼴이 바뀔 때 옛 값을 옮겨 오는 데 쓴다)
export function peekSaved<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') as T | null } catch { return null }
}

export const writeSaved = (key: string, value: unknown) => localStorage.setItem(PREFIX + key, JSON.stringify(value))

const keysOf = (tool: string) => Object.keys(localStorage).filter(k => k.startsWith(`${PREFIX}${tool}/`))
const has = (tool: string) => { try { return keysOf(tool).length > 0 } catch { return false } }

export function useHasDraft(tool: string) {
  const [v, set] = useState(() => has(tool))
  useEffect(() => {
    const on = () => set(has(tool))
    addEventListener(CHANGED, on)
    return () => removeEventListener(CHANGED, on)
  }, [tool])
  return v
}

export function clearDraft(tool: string) {
  keysOf(tool).forEach(k => localStorage.removeItem(k))
  dispatchEvent(new Event(CHANGED))
}
