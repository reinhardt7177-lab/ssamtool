import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { createSheet, listSigns, mergeSigns, removeSign } from '../lib/sign'
import { saveJob, type Job } from './model'

const cleanNames = (list: string[]) => list.map(n => n.trim()).filter(Boolean)

// 업무 속 등록부의 폰 서명. 서명부 도구와 같은 서버와 같은 차례(브라우저에 저장된 것을 보고 나서 서버를 지움)를 쓴다
export function useSigning(job: Job, setJob: Dispatch<SetStateAction<Job>>, title: string) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const session = job.sign
  const epoch = useRef(0) // 서명을 하나 뺄 때마다 오른다: 그 전에 받아 온 목록은 뺀 서명이 들어 있으므로 버린다

  useEffect(() => {
    if (!session) return
    let stop = false
    const pull = async () => {
      if (document.hidden) return
      try {
        const at = epoch.current, got = await listSigns(session.id, session.key)
        if (!stop && at === epoch.current) setJob(j => { if (j.sign?.id !== session.id) return j; const signs = mergeSigns(j.signs, got); return signs === j.signs ? j : { ...j, signs } })
      } catch { /* 다음 차례에 다시 */ }
    }
    pull()
    const t = setInterval(pull, 4000)
    return () => { stop = true; clearInterval(t) }
  }, [session, setJob])

  const start = async () => {
    const names = cleanNames(job.names)
    const dup = names.find((n, i) => names.indexOf(n) !== i)
    if (dup) { setMsg(`같은 이름이 두 번 있어요: ${dup}. "김민지(3학년)"처럼 구분해 적어 주세요.`); return }
    if (job.signs.length && !confirm(`받아 둔 서명 ${job.signs.length}개가 지워져요. 먼저 인쇄하거나 한글로 저장했나요?`)) return
    setBusy(true); setMsg('')
    try {
      const sign = await createSheet(title.slice(0, 100), ['소속'], names)
      setJob(j => ({ ...j, names, sign, signs: [] }))
    } catch (e) { setMsg(`서명 받기를 시작하지 못했어요: ${(e as Error).message}`) }
    setBusy(false)
  }
  const end = async () => {
    if (!session) return
    setBusy(true)
    try {
      const signs = mergeSigns(job.signs, await listSigns(session.id, session.key)) // 마지막으로 한 번 더 받는다
      try { saveJob({ ...job, sign: null, signs }) }
      catch { setJob(j => ({ ...j, signs })); setMsg('브라우저 저장 공간이 가득 차서 서버의 서명을 지우지 않았어요. 지금 한글로 저장한 뒤 다시 끝내 주세요.'); setBusy(false); return }
      await removeSign(session.id, session.key)
      setJob(j => ({ ...j, sign: null, signs })); setMsg('서버에서 지웠어요. 받은 서명은 이 브라우저에만 남아 있어요.')
    } catch (e) { setJob(j => ({ ...j, sign: session })); setMsg(`끝내지 못했어요: ${(e as Error).message}. 인터넷 연결을 확인해 주세요.`) }
    setBusy(false)
  }
  const redo = async (name: string) => {
    if (session) { try { await removeSign(session.id, session.key, name) } catch { setMsg('지우지 못했어요. 인터넷 연결을 확인해 주세요.'); return } }
    epoch.current++
    setJob(j => ({ ...j, signs: j.signs.filter(e => e.name !== name) }))
  }
  return { busy, msg, start, end, redo }
}
