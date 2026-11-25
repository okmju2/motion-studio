import React, {createContext, useContext} from 'react';
export type Role = 'display' | 'title' | 'heading' | 'body' | 'label';
export type FontKey = 'display' | 'body' | 'mono' | 'serif';
type TypeSpec = {size: number; weight: number; tracking: number; leading: number; font: FontKey};
type Colors = {bg: string; bg2: string; ink: string; dim: string; accent: string; accent2: string; line: string; surface: string; [k: string]: string};
export type Theme = {
  name: string;
  /** 장면 파일에서는 이 토큰 이름으로만 색을 쓴다 (hex 금지) */
  color: Colors;
  font: Record<FontKey, string>;
  type: Record<Role, TypeSpec>;
  grain: number;
  vignette: number;
};
const FONT: Record<FontKey, string> = {
  display: "'Pretendard Variable'",
  body: "'Pretendard Variable'",
  mono: "'JetBrains Mono Variable','Pretendard Variable'",
  serif: "'Noto Serif KR VF'",
};
/** 크기는 짧은 변 1080px 기준 */
const baseType: Record<Role, TypeSpec> = {
  display: {size: 190, weight: 800, tracking: -0.03, leading: 1.08, font: 'display'},
  title: {size: 112, weight: 750, tracking: -0.028, leading: 1.16, font: 'display'},
  heading: {size: 64, weight: 650, tracking: -0.025, leading: 1.25, font: 'display'},
  body: {size: 42, weight: 450, tracking: -0.015, leading: 1.45, font: 'body'},
  label: {size: 30, weight: 560, tracking: 0.01, leading: 1.3, font: 'mono'},
};
export const defineTheme = (t: {name: string; color: Colors; font?: Partial<Record<FontKey, string>>; type?: Partial<Record<Role, Partial<TypeSpec>>>; grain?: number; vignette?: number}): Theme => ({
  grain: 0.07,
  vignette: 0.25,
  ...t,
  font: {...FONT, ...t.font},
  type: Object.fromEntries((Object.keys(baseType) as Role[]).map((k) => [k, {...baseType[k], ...(t.type?.[k] ?? {})}])) as Theme['type'],
});
const Ctx = createContext<Theme>(null as never);
export const ThemeProvider: React.FC<{theme: Theme; children: React.ReactNode}> = ({theme, children}) => <Ctx.Provider value={theme}>{children}</Ctx.Provider>;
export const useTheme = () => useContext(Ctx);
/** 'accent' 같은 토큰명을 실제 색으로 */
export const useColor = () => {
  const t = useTheme();
  return (c: string) => t.color[c] ?? c;
};
