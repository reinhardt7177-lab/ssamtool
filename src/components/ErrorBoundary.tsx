import { Component, type ReactNode } from 'react'

// 도구 하나가 고장 나도 화면 전체가 하얗게 사라지지 않게 한다
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="panel" role="alert">
        <div className="panel-head"><h2>이 화면을 열지 못했어요</h2></div>
        <p className="note">{navigator.onLine ? '새로고침하면 대부분 풀려요. 저장된 내용은 그대로 있어요.' : '인터넷이 끊겨 있어요. 연결된 뒤 새로고침해 주세요.'}</p>
        <p className="hint">{this.state.error.message}</p>
        <div className="row"><button className="btn primary" onClick={() => location.reload()}>새로고침</button></div>
      </div>
    )
  }
}
