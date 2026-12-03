import { expect, test } from '@playwright/test';
import { buttons, collectErrors, playWhile, waitForScene } from './helpers';

// The action buttons must be on the canvas and a fair tap target (44 CSS px, Apple HIG)
// at the shortest and tallest logical heights, and at the device's own.
for (const h of ['', '&h=400', '&h=520']) {
  test(`layout${h ? ` ${h.slice(1)}` : ''}: the action buttons are on screen and 44 px tall`, async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto(`/?mute&save=fresh&seed=e2e&lesson=u1-open${h}`);
    await waitForScene(page, 'GameScene');
    await playWhile(page, (w) => w.tablePhase === 'player');
    const box = await page.locator('#game').boundingBox();
    const view = page.viewportSize();
    if (!box || !view) throw new Error('no canvas');
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height + 0.5);

    const all = await buttons(page);
    const actions = all.filter((b) => ['hit', 'stand', 'double', 'split'].includes(b.id));
    expect(actions.map((b) => b.id)).toEqual(['hit', 'stand', 'double', 'split']);
    for (const b of actions) {
      expect(b.cssH, `${b.id} height`).toBeGreaterThanOrEqual(44);
      expect(b.cssW, `${b.id} width`).toBeGreaterThanOrEqual(44);
      expect(b.cssX - b.cssW / 2, `${b.id} left`).toBeGreaterThanOrEqual(box.x);
      expect(b.cssX + b.cssW / 2, `${b.id} right`).toBeLessThanOrEqual(box.x + box.width + 0.5);
      expect(b.cssY - b.cssH / 2, `${b.id} top`).toBeGreaterThanOrEqual(box.y);
      expect(b.cssY + b.cssH / 2, `${b.id} bottom`).toBeLessThanOrEqual(box.y + box.height + 0.5);
    }
    // Hit and stand are always legal on a fresh hand.
    expect(actions.filter((b) => b.enabled).length).toBeGreaterThanOrEqual(2);
    expect(errors).toEqual([]);
  });
}
