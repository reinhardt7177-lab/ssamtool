import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// 이번 배포에 든 파일 목록. src/lib/offline.ts가 오프라인 저장과 옛 파일 정리에 쓴다
const assetList: Plugin = {
  name: 'asset-list',
  enforce: 'post',
  generateBundle(_, bundle) {
    this.emitFile({ type: 'asset', fileName: 'assets.json', source: JSON.stringify(Object.keys(bundle).filter(f => f.startsWith('assets/')).map(f => '/' + f)) })
  },
}

// Vercel 루트(/)에서 열린다
export default defineConfig({
  plugins: [react(), assetList],
})
