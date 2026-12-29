import assert from 'node:assert/strict';

// Exercise polling with a fixed clock and mocked HTTP. CI never needs Vietlott to be online.
export async function checkUpdates(browser, url) {
  const page = await browser.newPage({reducedMotion: 'reduce', viewport: {width: 390, height: 844}});
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install({time: new Date('2025-01-02T03:00:00Z')});
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const base = {id: '0000001', date: '2025-01-02', values: [1, 2, 3]};
  let requests = 0,
    fail = false;
  await page.route('**/data/bingo18.json', async (route) => {
    const archive = await (await route.fetch()).json();
    await gate;
    await route.fulfill({json: {...archive, recent: [base]}});
  });
  await page.route('https://media.vietlott.vn/**', async (route) => {
    requests++;
    if (fail) return route.abort();
    const ky = String(requests + 1).padStart(7, '0');
    await route.fulfill({
      headers: {'access-control-allow-origin': '*'},
      json: {
        schemaVersion: 2,
        runtt: 0,
        sync: {state: 'ok'},
        lastResult: {ky, date: '2025-01-02 09:58:00', kq: ['1', '5', '5']},
        next_ky: String(+ky + 1).padStart(7, '0'),
        next_date: '2025-01-02 10:05:00',
      },
    });
  });
  await page.goto(url + '/#analysis/bingo18');
  await page.locator('.skeleton[aria-busy="true"]').waitFor();
  release();
  await page.locator('.upcoming').waitFor();
  assert.match(await page.locator('h1').innerText(), /#0000002/);
  assert.match(await page.locator('.cutoff').innerText(), /#0000001/);
  await page.clock.fastForward(31000);
  await page.locator('h1').filter({hasText: '#0000003'}).waitFor();
  const toggle = page.getByRole('button', {name: 'Tự động cập nhật'});
  await toggle.click();
  await page.clock.fastForward(65000);
  assert.equal(requests, 2);
  fail = true;
  await page.getByRole('button', {name: 'Làm mới'}).click();
  await page.locator('.warning').waitFor();
  assert.match(await page.locator('h1').innerText(), /#0000003/);
  fail = false;
  await toggle.click();
  await page.locator('h1').filter({hasText: '#0000005'}).waitFor();
  await page.getByRole('link', {name: 'Lịch sử'}).click();
  const search = page.getByRole('searchbox');
  await search.fill('#0000002');
  assert.equal(await page.locator('.draw').count(), 1);
  await search.fill('9999999');
  await page.getByRole('button', {name: 'Xóa bộ lọc'}).click();
  assert.equal(await page.locator('.draw').count(), 4);
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Passed skeleton, live updates, pause, recovery and history search');
}
