// 엑셀은 줄바꿈이 든 칸을 따옴표로 감싸 복사한다. 그 줄바꿈을 띄어쓰기로 펴야 한 줄이 한 행이 된다
export const flat = (text: string) => !text.includes('\t') ? text
  : text.replace(/\r/g, '').replace(/(^|[\t\n])"((?:[^"]|"")*)"(?=[\t\n]|$)/g, (all, before: string, cell: string) =>
    /[\t\n]/.test(cell) ? before + cell.replace(/""/g, '"').replace(/\s*[\t\n]\s*/g, ' ') : all)
