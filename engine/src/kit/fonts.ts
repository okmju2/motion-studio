import {continueRender, delayRender, staticFile} from 'remotion';

let done = false;
/** setup.mjs가 public/kit/fonts 에 준비한 글꼴을 읽는다 */
export const loadFonts = () => {
  if (done || typeof document === 'undefined') return;
  done = true;
  const h = delayRender('글꼴 로딩', {timeoutInMilliseconds: 60000});
  const f = async (fam: string, file: string, weight: string) => {
    const x = await new FontFace(fam, `url(${staticFile('kit/fonts/' + file)})`, {weight}).load();
    document.fonts.add(x);
  };
  Promise.all([
    f('Pretendard Variable', 'PretendardVariable.woff2', '45 920'),
    f('JetBrains Mono Variable', 'JetBrainsMono.woff2', '100 800'),
    f('Noto Serif KR VF', 'NotoSerifKR.ttf', '200 900').catch(() => console.log('Noto Serif KR 없음: serif 사용 불가')),
  ]).then(() => continueRender(h));
};
