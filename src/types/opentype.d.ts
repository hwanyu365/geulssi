declare module 'opentype.js' {
  export class Path {
    moveTo(x: number, y: number): void;
    lineTo(x: number, y: number): void;
    close(): void;
  }

  export class Glyph {
    constructor(options: { name: string; unicode?: number; advanceWidth: number; path: Path });
  }

  export interface FontOptions {
    familyName: string;
    styleName: string;
    unitsPerEm: number;
    ascender: number;
    descender: number;
    glyphs: Glyph[];
    copyright?: string;
    license?: string;
    licenseURL?: string;
    postScriptName?: string;
  }

  export class Font {
    constructor(options: FontOptions);
    names: Record<string, Record<string, Record<string, string>>>;
    toArrayBuffer(): ArrayBuffer;
    getEnglishName(name: string): string | undefined;
    charToGlyphIndex(ch: string): number;
  }

  export function parse(buffer: ArrayBuffer): Font;

  const opentype: { Path: typeof Path; Glyph: typeof Glyph; Font: typeof Font; parse: typeof parse };
  export default opentype;
}
