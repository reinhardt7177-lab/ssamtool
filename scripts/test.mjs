// src 안의 *.test.ts를 모두 찾아 돌린다. 앱 코드가 확장자 없이 서로 불러와서 esbuild(vite에 들어 있음)로 묶은 뒤 실행한다
import { readdirSync, rmSync } from 'node:fs'
import { build } from 'esbuild'

const files = readdirSync('src', { recursive: true }).map(f => 'src/' + String(f).replaceAll('\\', '/')).filter(f => f.endsWith('.test.ts'))
const outdir = 'node_modules/.tmp/tests'
rmSync(outdir, { recursive: true, force: true })
await build({ entryPoints: files, outdir, outbase: 'src', bundle: true, platform: 'node', format: 'esm', packages: 'external', jsx: 'automatic', outExtension: { '.js': '.mjs' }, logLevel: 'error' })
let failed = 0
for (const f of files) {
  try { await import(`../${outdir}/${f.slice(4, -3)}.mjs`); console.log('통과', f) } catch (e) { failed++; console.error('실패', f, '\n', e) }
}
process.exit(failed ? 1 : 0)
