// Entry for news-image-20261129: "The World Today — 29 November 2026".
// The picture itself is the entry: entry.png beside this file is a
// newspaper-style front page summing up Sunday 29 November 2026 in six
// stories (Israel unity offer, California 5.0 quake, Afghan school blast,
// Spain's general election, Alcaraz into the Davis Cup final, Macy's
// Parade at 100). This program copies it to the output directory.
//
// Run locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE_NAME = 'entry.png';
const MAX_BYTES = 1048576;
const MAX_WIDTH = 1024;
const MAX_HEIGHT = 1024;

const sourcePath = fileURLToPath(new URL(`./${SOURCE_NAME}`, import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const targetPath = join(outputDir, SOURCE_NAME);

main();

function main(): void {
  if (!existsSync(sourcePath)) {
    console.error(`main.ts: ${SOURCE_NAME} is missing next to main.ts`);
    process.exitCode = 1;
    return;
  }

  mkdirSync(outputDir, { recursive: true });
  copyFileSync(sourcePath, targetPath);

  for (const warning of checkPicture(sourcePath)) {
    console.error(warning);
  }
}

// Reads the picture's size and dimensions and returns one warning line per
// gate limit it breaks, so a local run shows a problem before submission.
// A PNG's width and height come from its IHDR chunk; a JPEG's from its
// first frame header. Anything else is reported as unreadable.
function checkPicture(path: string): string[] {
  const bytes = statSync(path).size;
  const head = readFileSync(path).subarray(0, Math.min(bytes, 4 * 1024 * 1024));
  const size = pictureSize(head);
  const problems: string[] = [];

  if (bytes > MAX_BYTES) {
    problems.push(
      `picture cap: ${SOURCE_NAME} is ${bytes.toLocaleString('en-US')} bytes (max ${MAX_BYTES.toLocaleString('en-US')})`,
    );
  }
  if (size === null) {
    problems.push(`picture: ${SOURCE_NAME} is neither a PNG nor a JPEG whose size can be read`);
  } else if (size.width > MAX_WIDTH || size.height > MAX_HEIGHT) {
    problems.push(
      `picture cap: ${SOURCE_NAME} is ${size.width}x${size.height} pixels (max ${MAX_WIDTH}x${MAX_HEIGHT})`,
    );
  }

  if (problems.length === 0) return [];
  const facts =
    size === null
      ? `${bytes.toLocaleString('en-US')} bytes`
      : `${bytes.toLocaleString('en-US')} bytes, ${size.width}x${size.height} pixels`;
  return [
    `main.ts: copied ${SOURCE_NAME} (${facts}), but the gate refuses it (${problems.length} ${problems.length === 1 ? 'reason' : 'reasons'}):`,
    ...problems.map((line) => `  ${line}`),
  ];
}

/** A PNG's or a JPEG's width and height in pixels from its first bytes, or null when they are neither. */
function pictureSize(b: Uint8Array): { width: number; height: number } | null {
  const u16 = (at: number): number => (b[at]! << 8) | b[at + 1]!;
  const u32 = (at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 24 && pngMagic.every((v, i) => b[i] === v) && String.fromCharCode(...b.subarray(12, 16)) === 'IHDR') {
    return { width: u32(16), height: u32(20) };
  }
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const marker = b[at + 1]!;
    if (marker === 0xff) at += 1;
    else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) at += 2;
    else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: u16(at + 7), height: u16(at + 5) };
    } else if (marker === 0xd9 || marker === 0xda) return null;
    else at += 2 + u16(at + 2);
  }
  return null;
}
