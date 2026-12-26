import { readFileSync } from 'fs';
import { resolve } from 'path';
import { expect, test } from '@playwright/test';

/**
 * The live board keeps its look in both skins (owner rule). This test needs no data: it puts one element for each class list of the
 * live board files inside `.live-board-dark`, on a page that needs no sign-in, and compares the finished styles in the two skins.
 */
const FILES = ['views/LiveBoardView.tsx', 'components/CourtCard.tsx', 'components/AnnouncerButton.tsx', 'components/ui/button.tsx'];
const PROPS = [
  'fontFamily', 'fontSize', 'fontWeight', 'fontSynthesis', 'lineHeight', 'letterSpacing', 'borderRadius', 'boxShadow', 'outline', 'margin', 'padding',
  'border', 'color', 'backgroundColor', 'backgroundImage', 'transform',
] as const;

const classLists = [
  ...new Set(FILES.flatMap((f) => [...readFileSync(resolve('src', f), 'utf8').matchAll(/["'`]([^"'`\n]*[a-z]-[^"'`\n]*)["'`]/g)].map((m) => m[1].replace(/\$\{[^}]*\}/g, '')))),
];

async function boardStyles(page: import('@playwright/test').Page, skin: string) {
  await page.goto(`/stop-emails?skin=${skin}`);
  await page.waitForFunction(() => document.styleSheets.length > 0 && document.body.innerText.length > 0);
  return page.evaluate(({ classLists, PROPS }) => {
    const read = (e: Element) => PROPS.map((p) => `${p}: ${getComputedStyle(e)[p]}`);
    const board = document.createElement('div');
    board.className = 'live-board-dark';
    document.getElementById('root')!.append(board);
    const styles = [read(board)];
    for (const c of classLists) {
      const e = document.createElement('div');
      e.className = c;
      e.textContent = 'Court 1';
      board.append(e);
      styles.push(read(e));
    }
    const outside = document.createElement('p');
    outside.className = 'text-xl';
    document.getElementById('root')!.append(outside);
    return { styles, outside: getComputedStyle(outside).fontFamily };
  }, { classLists, PROPS: [...PROPS] });
}

test('the live board looks the same in the classic and the pixel skin', async ({ page }) => {
  expect(classLists.length).toBeGreaterThan(30);
  const classic = await boardStyles(page, 'classic');
  const pixel = await boardStyles(page, 'pixel');
  // The skins are really different outside the board, so this test cannot pass on two equal pages.
  expect(pixel.outside).not.toBe(classic.outside);
  classLists.forEach((c, i) => expect(pixel.styles[i + 1], c).toEqual(classic.styles[i + 1]));
  expect(pixel.styles[0]).toEqual(classic.styles[0]);
});
