import { Suspense } from 'react'
import { ErrorBoundary } from './components/ErrorBoundary'
import { lazyTool } from './lib/lazyTool'
import { useRoute } from './lib/route'

// 참석자가 폰으로 여는 서명 화면은 도구 21개와 애니메이션 엔진을 받지 않게 앱과 따로 나눈다
const App = lazyTool(() => import('./App').then(m => m.default))
const SignRoute = lazyTool(() => import('./tools/signSheet/SignPage').then(m => m.SignRoute))

export function Root() {
  const sign = useRoute().startsWith('sign/')
  return <ErrorBoundary><Suspense fallback={null}>{sign ? <SignRoute /> : <App />}</Suspense></ErrorBoundary>
}
