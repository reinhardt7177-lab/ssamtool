// 서류 미리보기 공통 모양 (인쇄·한글 저장 모두 인라인 스타일을 그대로 쓴다)
export const S = {
  doc: { fontFamily: '"맑은 고딕", "Malgun Gothic", sans-serif', fontSize: '10.5pt', lineHeight: 1.6, color: '#111' },
  title: { fontSize: '19pt', fontWeight: 700, textAlign: 'center' as const, margin: '0 0 14pt', letterSpacing: '1pt' },
  table: { width: '100%', borderCollapse: 'collapse' as const, margin: '4pt 0 10pt' },
  cell: { border: '1px solid #555', padding: '4pt 7pt', verticalAlign: 'top' as const },
  head: { border: '1px solid #555', padding: '4pt 7pt', background: '#f0f0f0', fontWeight: 700, textAlign: 'center' as const, verticalAlign: 'middle' as const },
  right: { textAlign: 'right' as const },
  center: { textAlign: 'center' as const },
}
