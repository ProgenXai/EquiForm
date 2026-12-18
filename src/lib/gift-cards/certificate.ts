import { readFileSync } from "fs";
import path from "path";
import { create } from "fontkit";
import sharp from "sharp";

import {
  isGiftCardDesign,
  type GiftCardDesign,
} from "@/lib/stripe/gift-cards";

const SCRIPT_FONT_PATH = path.join(
  process.cwd(),
  "src/lib/gift-cards/fonts/GreatVibes-Regular.ttf",
);
const SERIF_FONT_PATH = path.join(
  process.cwd(),
  "src/lib/gift-cards/fonts/LibreBaskerville-Italic.ttf",
);

const INK = "#1a1a1a";
const TO_X = 1045;
const TO_BASELINE = 456;
const TO_MAX_WIDTH = 1475 - 1045 - 8;
const FROM_X = 1110;
const FROM_BASELINE = 544;
const FROM_MAX_WIDTH = 1475 - 1110 - 8;
const CODE_CENTER_X = 1351;
const CODE_CENTER_Y = 643;
const CODE_MAX_WIDTH = 1468 - 1234 - 24;
const CODE_MAX_HEIGHT = 673 - 613 - 16;

type FontGlyph = {
  path: {
    bbox: { minX: number; minY: number; maxX: number; maxY: number };
    toSVG: () => string;
  };
};

type FontPosition = {
  xAdvance: number;
  yAdvance: number;
  xOffset: number;
  yOffset: number;
};

type GiftFont = {
  unitsPerEm: number;
  layout: (text: string) => { glyphs: FontGlyph[]; positions: FontPosition[] };
};

type LaidGlyph = {
  d: string;
  x: number;
  y: number;
};

type LaidText = {
  width: number;
  minY: number;
  maxY: number;
  scale: number;
  glyphs: LaidGlyph[];
};

let scriptFont: GiftFont | null = null;
let serifFont: GiftFont | null = null;

function loadFont(filePath: string): GiftFont {
  return create(readFileSync(filePath)) as GiftFont;
}

function getScriptFont(): GiftFont {
  scriptFont ??= loadFont(SCRIPT_FONT_PATH);
  return scriptFont;
}

function getSerifFont(): GiftFont {
  serifFont ??= loadFont(SERIF_FONT_PATH);
  return serifFont;
}

function layoutText(font: GiftFont, text: string, fontSize: number): LaidText {
  const scale = fontSize / font.unitsPerEm;
  const run = font.layout(text);
  let width = 0;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const glyphs: LaidGlyph[] = [];

  for (let index = 0; index < run.glyphs.length; index += 1) {
    const glyph = run.glyphs[index];
    const position = run.positions[index];
    const bbox = glyph.path.bbox;

    if (
      bbox &&
      Number.isFinite(bbox.minX) &&
      Number.isFinite(bbox.maxX) &&
      bbox.maxX !== bbox.minX
    ) {
      minY = Math.min(minY, -(bbox.maxY * scale) - position.yOffset * scale);
      maxY = Math.max(maxY, -(bbox.minY * scale) - position.yOffset * scale);
    }

    glyphs.push({
      d: glyph.path.toSVG(),
      x: width + position.xOffset * scale,
      y: position.yOffset * scale,
    });
    width += position.xAdvance * scale;
  }

  if (!Number.isFinite(minY) || !Number.isFinite(maxY)) {
    minY = -fontSize * 0.8;
    maxY = fontSize * 0.2;
  }

  return { width, minY, maxY, scale, glyphs };
}

function fitFontSize(
  font: GiftFont,
  text: string,
  maxWidth: number,
  maxHeight: number,
  startSize: number,
  minSize: number,
): number {
  let size = startSize;

  while (size > minSize) {
    const laid = layoutText(font, text, size);
    const height = laid.maxY - laid.minY;

    if (laid.width <= maxWidth && height <= maxHeight) {
      return size;
    }

    size -= 0.5;
  }

  return minSize;
}

function textPaths(
  font: GiftFont,
  text: string,
  x: number,
  baseline: number,
  fontSize: number,
  anchor: "start" | "middle",
): string {
  const laid = layoutText(font, text, fontSize);
  const originX = anchor === "middle" ? x - laid.width / 2 : x;

  return laid.glyphs
    .map((glyph) => {
      const translateX = originX + glyph.x;
      const translateY = baseline - glyph.y;
      return `<g transform="translate(${translateX.toFixed(2)} ${translateY.toFixed(2)}) scale(${laid.scale.toFixed(5)} ${(-laid.scale).toFixed(5)})"><path d="${glyph.d}" fill="${INK}"/></g>`;
    })
    .join("");
}

function designImagePath(design: GiftCardDesign): string {
  return path.join(process.cwd(), "public", "gift-cards", `${design}.png`);
}

export async function renderGiftCardCertificate(options: {
  design: GiftCardDesign;
  recipientName: string;
  fromName: string;
  code: string;
}): Promise<Buffer> {
  const script = getScriptFont();
  const serif = getSerifFont();
  const toSize = fitFontSize(script, options.recipientName, TO_MAX_WIDTH, 72, 52, 18);
  const fromSize = fitFontSize(script, options.fromName, FROM_MAX_WIDTH, 68, 48, 16);
  const codeSize = fitFontSize(
    serif,
    options.code,
    CODE_MAX_WIDTH,
    CODE_MAX_HEIGHT,
    32,
    12,
  );
  const codeLaid = layoutText(serif, options.code, codeSize);
  const codeBaseline =
    CODE_CENTER_Y - (codeLaid.minY + (codeLaid.maxY - codeLaid.minY) / 2);
  const svg = Buffer.from(
    `<svg width="1536" height="1024" xmlns="http://www.w3.org/2000/svg">${textPaths(script, options.recipientName, TO_X, TO_BASELINE, toSize, "start")}${textPaths(script, options.fromName, FROM_X, FROM_BASELINE, fromSize, "start")}${textPaths(serif, options.code, CODE_CENTER_X, codeBaseline, codeSize, "middle")}</svg>`,
  );

  return sharp(designImagePath(options.design))
    .composite([{ input: svg }])
    .jpeg({ quality: 82 })
    .toBuffer();
}

export function assertGiftCardDesign(design: string): GiftCardDesign {
  if (!isGiftCardDesign(design)) {
    throw new Error(`Unknown gift card design: ${design}`);
  }

  return design;
}
