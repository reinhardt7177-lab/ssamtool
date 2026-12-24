// board.css의 이름은 모두 bd-로 시작한다: bd('rs k0 on') → "bd-rs bd-k0 bd-on"
export const bd = (s: string) => s.split(' ').filter(Boolean).map(x => `bd-${x}`).join(' ')
