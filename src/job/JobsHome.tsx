import { useState } from 'react'
import { KINDS, docsOf, exampleJob, jobWhen, missing, newJob } from './kinds'
import { loadJobs, saveJob, type Job } from './model'

// 홈 맨 위: 진행 중인 업무와 새 업무 시작
export function JobsHome() {
  const [jobs] = useState(loadJobs)
  const [msg, setMsg] = useState('')
  const start = (job: Job) => {
    try { saveJob(job); location.hash = `/job/${job.id}` } catch { setMsg('브라우저 저장 공간이 가득 차서 새 업무를 만들지 못했어요. 다 끝난 업무를 지워 주세요.') }
  }
  return (
    <section className="jobs" aria-labelledby="jobs-h">
      <div className="jobs-head"><h2 id="jobs-h">{jobs.length ? '진행 중인 업무' : '업무 한 건으로 시작하기'}</h2><p>한 번 쓰면 필요한 서류가 다 채워져요</p></div>
      <div className={`jobs-row${jobs.length ? '' : ' first'}`}>
        {jobs.map(j => {
          const k = KINDS[j.kind], docs = docsOf(j), left = docs.reduce((n, d) => n + missing(j, d), 0)
          return (
            <a key={j.id} className="job" href={`#/job/${j.id}`} style={{ '--c': k.color, '--ci': k.ink } as React.CSSProperties}>
              <b>{k.head(x => j.v[x] ?? '')}</b>
              <span>{jobWhen(j) || k.name}{j.v.place && <><br />{j.v.place}</>}</span>
              <em>{j.sign ? `서명 받는 중 · ${j.signs.length}명` : `서류 ${docs.length}장 · ${left ? `${left}칸 남음` : '다 채움'}`}</em>
            </a>
          )
        })}
        <div className="job new">
          {jobs.length > 0 && <b>새 업무 시작</b>}
          <div className="job-kinds">
            {Object.values(KINDS).map(k => <button key={k.id} style={{ '--c': k.color, '--ci': k.ink } as React.CSSProperties} onClick={() => start(newJob(k.id))}>{k.name}{!jobs.length && <span>{k.docs.map(d => d.name).join(', ')}</span>}<small>서류 {k.docs.length}장</small></button>)}
          </div>
          <button className="job-ex" onClick={() => start(exampleJob())}>채워진 예시로 보기</button>
          {msg && <p role="alert">{msg}</p>}
        </div>
      </div>
    </section>
  )
}
