// rhwp가 만든 HWPX를 한컴 한글에서 화면과 같게 보이도록 바로잡는다 (한글 2018에서 열어 보며 맞췄다)

// 한글 2018은 "색 없음"(none)을 검정으로 읽어 글 전체를 검은 바탕으로 덮고, 취소선도 켠다. 없음은 아예 적지 않는다
export const noBlack = (header: string) => header
  .replace(/<hc:fillBrush>\s*<hc:winBrush faceColor="none"[^>]*\/>\s*<\/hc:fillBrush>/g, '')
  .replace(/ shadeColor="none"/g, '')
  .replace(/<hh:strikeout shape="NONE"[^>]*\/>/g, '')
