import React from 'react';

interface SubProps {
  base: React.ReactNode;
  sub?: React.ReactNode;
  sup?: React.ReactNode;
  className?: string;
}

/**
 * Renders a crisp engineering symbol with true HTML subscript and/or superscript,
 * e.g. <Sub base="R" sub="T" /> -> R_T, <Sub base="T" sub="2,act" /> -> T_{2,act}.
 */
export const Sub: React.FC<SubProps> = ({ base, sub, sup, className }) => (
  <span className={className ? `inline whitespace-nowrap ${className}` : 'inline whitespace-nowrap'}>
    {base}
    {sub !== undefined && <sub className="math-sub">{sub}</sub>}
    {sup !== undefined && <sup className="math-sup">{sup}</sup>}
  </span>
);

interface FracProps {
  num: React.ReactNode;
  den: React.ReactNode;
  className?: string;
}

/**
 * Renders a clean stacked mathematical fraction with a crisp horizontal vinculum bar.
 */
export const Frac: React.FC<FracProps> = ({ num, den, className }) => (
  <span className={className ? `math-frac ${className}` : 'math-frac'}>
    <span className="math-frac-num">{num}</span>
    <span className="math-frac-den">{den}</span>
  </span>
);

interface PowProps {
  base: React.ReactNode;
  exp: React.ReactNode;
  className?: string;
}

/**
 * Renders a base expression raised to a superscript exponent (supports stacked fractions in exponent).
 */
export const Pow: React.FC<PowProps> = ({ base, exp, className }) => (
  <span className={className ? `inline-flex items-baseline ${className}` : 'inline-flex items-baseline'}>
    <span>{base}</span>
    <sup className="math-sup ml-[1px]">{exp}</sup>
  </span>
);

/**
 * Canvas helper: draws text containing `_x` or `_{xyz}` tokens with real lowered subscripts!
 * Example: "q_L=58.0" -> draws "q" normal + "L" lowered smaller + "=58.0" normal.
 */
export function measureCanvasSubText(
  ctx: CanvasRenderingContext2D,
  text: string,
  baseFont: string,
  subFont: string
): number {
  const parts = parseCanvasSubTokens(text);
  let width = 0;
  for (const part of parts) {
    ctx.font = part.isSub ? subFont : baseFont;
    width += ctx.measureText(part.text).width;
  }
  ctx.font = baseFont;
  return width;
}

export function fillCanvasSubText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  baseFont: string,
  subFont: string,
  align: 'left' | 'center' | 'right' = 'left'
) {
  const parts = parseCanvasSubTokens(text);
  const totalW = measureCanvasSubText(ctx, text, baseFont, subFont);
  let curX = align === 'center' ? x - totalW / 2 : align === 'right' ? x - totalW : x;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';

  for (const part of parts) {
    ctx.font = part.isSub ? subFont : baseFont;
    const dy = part.isSub ? 2.5 : 0;
    ctx.fillText(part.text, curX, y + dy);
    curX += ctx.measureText(part.text).width;
  }
  ctx.font = baseFont;
  ctx.textAlign = prevAlign;
}

function parseCanvasSubTokens(text: string): Array<{ text: string; isSub: boolean }> {
  const out: Array<{ text: string; isSub: boolean }> = [];
  const regex = /_\{([^}]+)\}|_([A-Za-z0-9]+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) {
      out.push({ text: text.slice(last, m.index), isSub: false });
    }
    out.push({ text: m[1] ?? m[2], isSub: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    out.push({ text: text.slice(last), isSub: false });
  }
  return out;
}
