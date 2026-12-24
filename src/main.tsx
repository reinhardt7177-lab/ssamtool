import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'lenis/dist/lenis.css'
import './index.css'
// 도구 모양은 서로 같이 쓰는 것이 많아(.nl, .tpl-tab) 조각으로 나누지 않고 처음에 모두 읽는다
import './tools/newsletter/newsletter.css'
import './bench.css'
import './tools/labels/labels.css'
import './tools/signSheet/sign.css'
import './job/job.css'
import { Root } from './Root'
import { keepOffline } from './lib/offline'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)

// 서명만 하러 온 사람의 폰에는 앱을 저장하지 않는다. 개발 서버에서도 끈다
if (import.meta.env.PROD && !location.hash.startsWith('#/sign/')) {
  addEventListener('load', () => setTimeout(() => keepOffline().catch(() => {}), 3000))
}
