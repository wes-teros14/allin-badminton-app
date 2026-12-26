import { expect, test, type Page } from '@playwright/test';

/**
 * States that must stay visible in the pixel skin (src/pixel.css). The class lists come from the screens named in each test.
 * No data and no sign-in: the elements go on a page that everybody can open.
 */
async function styleOf(page: Page, html: string) {
  return page.evaluate((html) => {
    const box = document.createElement('div');
    box.innerHTML = html;
    document.getElementById('root')!.append(box);
    const s = getComputedStyle(box.firstElementChild!);
    return { frame: s.borderImageSource, outline: `${s.outlineStyle} ${s.outlineWidth}`, border: s.borderBottomColor };
  }, html);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/stop-emails?skin=pixel');
  await page.waitForFunction(() => document.body.innerText.length > 0);
});

const INK = '%2329131A', RED = '%23B3252B', GOLD = '%238A5A00';

test('lines between rows have the pixel color', async ({ page }) => {
  expect((await styleOf(page, '<div class="border-b border-border">x</div>')).border).toBe('rgb(216, 180, 240)');
});

test('a player that was just swapped is marked (match generator, roster)', async ({ page }) => {
  const still = await styleOf(page, '<select class="rounded-md border border-border bg-background"></select>');
  const swapped = await styleOf(page, '<select class="rounded-md border border-court2 ring-1 ring-court2 bg-background"></select>');
  expect(still.outline).toContain('none');
  expect(swapped.outline).toBe('solid 2px');
});

test('a selected button has a frame in its own color (subs, cash)', async ({ page }) => {
  expect((await styleOf(page, '<button class="rounded-md border border-border">x</button>')).frame).toContain(INK);
  expect((await styleOf(page, '<button class="rounded-md border border-destructive">x</button>')).frame).toContain(RED);
  expect((await styleOf(page, '<button class="rounded-md border border-gold-ink">x</button>')).frame).toContain(GOLD);
});

test('a small Button has a frame, a ghost Button has none', async ({ page }) => {
  expect((await styleOf(page, '<button data-slot="button" class="rounded-[min(var(--radius-md),12px)] border border-transparent bg-primary">x</button>')).frame).toContain(INK);
  expect((await styleOf(page, '<button data-slot="button" class="rounded-lg border border-transparent hover:bg-muted">x</button>')).frame).toBe('none');
});

test('an error box keeps its red frame', async ({ page }) => {
  expect((await styleOf(page, '<div class="rounded-box border border-destructive/40 bg-card">x</div>')).frame).toContain(RED);
});
