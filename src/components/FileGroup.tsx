import type { ReactNode } from 'react'
import { extOf } from '../lib/files'

// 책상에 놓인 파일 한 묶음: 형식 딱지, 이름, 빼기
export const FileGroup = ({ name, onDrop, children }: { name: string; onDrop: () => void; children: ReactNode }) => (
  <section className="grp">
    <div className="grp-h">
      <span className="no">{extOf(name).toUpperCase()}</span>
      <button className="rm" aria-label={`${name} 빼기`} onClick={onDrop}>×</button>
      <span className="nm" title={name}>{name.replace(/\.[^.]+$/, '')}</span>
    </div>
    {children}
  </section>
)

export const Pick = <T extends string>({ legend, value, options, onPick, disabled }: { legend: string; value: T; options: [T, string][]; onPick: (v: T) => void; disabled?: boolean }) => (
  <fieldset className="pick"><legend>{legend}</legend>{options.map(([id, name]) => <button key={id} aria-pressed={value === id} disabled={disabled} onClick={() => onPick(id)}>{name}</button>)}</fieldset>
)
