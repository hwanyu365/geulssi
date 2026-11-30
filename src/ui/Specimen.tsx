import { useMemo } from 'preact/hooks';
import type { Piece } from '../jamo/split';
import { UNITS_PER_EM } from '../font/compose';
import { composeChar, glyphPath } from './glyph';

export function Glyph(props: { ch: string; pieces: ReadonlyMap<string, Piece> }) {
  const g = useMemo(() => {
    const composed = composeChar(props.ch, props.pieces);
    return { path: glyphPath(composed), width: composed.advance / UNITS_PER_EM };
  }, [props.ch, props.pieces]);
  if (!g.path) return <span class="sp-missing">{props.ch}</span>;
  return (
    <svg class="sp-glyph" viewBox={g.path.viewBox} style={{ width: `${g.width}em` }} aria-hidden="true">
      <path d={g.path.d} />
    </svg>
  );
}

export function Specimen(props: { text: string; pieces: ReadonlyMap<string, Piece>; class?: string }) {
  return (
    <p class={`specimen ${props.class ?? ''}`} role="img" aria-label={props.text}>
      {[...props.text].map((ch, i) => (ch === ' ' ? <span key={i} class="sp-space" /> : <Glyph key={i} ch={ch} pieces={props.pieces} />))}
    </p>
  );
}
