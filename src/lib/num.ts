// 숫자 칸에 쓴 글을 수로. "24,500원"도, "4*28"이나 "4×28" 같은 곱셈도 읽는다
export function calc(s: string): number {
  const t = s.replace(/[,\s원]/g, '').replace(/[×xX]/g, '*').replace(/\*$/, '')
  return /^\d*\.?\d+(\*\d*\.?\d+)*\.?$/.test(t) ? t.split('*').reduce((a, b) => a * Number(b), 1) : 0
}
