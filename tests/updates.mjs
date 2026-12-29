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
  assert.equal(requests, 1);
  await page.clock.fastForward(270000);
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

// Keep a tab open across a delayed draw and a later statistics deployment.
export async function checkScheduledDraw(browser, url) {
  const page = await browser.newPage({reducedMotion: 'reduce', viewport: {width: 390, height: 740}});
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.clock.install({time: new Date('2025-01-02T10:59:00Z')});
  let navigations = 0,
    requests = 0,
    archives = 0;
  page.on('request', (r) => {
    if (r.isNavigationRequest()) navigations++;
  });
  const previous = {id: '00001', date: '2024-12-31', values: [1, 2, 3, 4, 5, 6, 7]};
  const next = {id: '00002', date: '2025-01-02', values: [8, 9, 10, 11, 12, 13, 14]};
  await page.route('**/data/power655.json', async (route) => {
    const data = await (await route.fetch()).json();
    archives++;
    await route.fulfill({json: {...data, recent: archives === 1 ? [previous] : [next, previous]}});
  });
  await page.route('https://media.vietlott.vn/**', async (route) => {
    requests++;
    const draw = requests < 4 ? previous : next;
    await route.fulfill({
      headers: {'access-control-allow-origin': '*'},
      json: {
        schemaVersion: 2,
        sync: requests === 3 ? {state: 'waiting', ky: '00002'} : {state: 'ok'},
        runtt: requests === 2 ? 1 : 0,
        isSort: true,
        live_date: draw.date + ' 18:00:00',
        live_ky: draw.id,
        kq: requests === 2 ? ['08'] : draw.values.map((n) => String(n).padStart(2, '0')),
        next_date: requests < 3 ? '2025-01-02 18:00:00' : '2025-01-04 18:00:00',
        next_ky: requests < 3 ? '00002' : '00003',
      },
    });
  });
  await page.goto(url + '/#analysis/power655');
  await page.locator('.upcoming').waitFor();
  await page.getByLabel('Khoảng thống kê').selectOption({index: 1});
  await page.getByRole('switch').click();
  await page.getByRole('radio', {name: 'Ngày vắng'}).click();
  await page.evaluate(() => window.scrollTo(0, 390));
  await page.clock.fastForward(40000);
  assert.equal(requests, 1);
  await page.clock.fastForward(21000);
  await page.locator('.check-status').filter({hasText: 'Đang quay'}).waitFor();
  assert.match(await page.locator('h1').innerText(), /#00001/);
  await page.clock.fastForward(11000);
  await page.locator('.check-status').filter({hasText: 'Đang chờ kết quả #00002'}).waitFor();
  assert.match(await page.locator('h1').innerText(), /#00001/);
  await page.clock.fastForward(11000);
  await page.locator('h1').filter({hasText: '#00002'}).waitFor();
  assert.equal(requests, 4);
  assert.match(await page.locator('.upcoming').innerText(), /#00003/);
  await page.locator('.cutoff').waitFor();
  await page.clock.fastForward(901000);
  await page.locator('.cutoff').waitFor({state: 'hidden'});
  assert.equal(archives, 2);
  assert.equal(navigations, 1);
  assert.equal(requests, 4);
  assert.ok(await page.evaluate(() => window.scrollY > 0));
  assert.equal(await page.getByLabel('Khoảng thống kê').inputValue(), '1');
  assert.equal(await page.getByRole('switch').getAttribute('aria-checked'), 'true');
  assert.equal(await page.getByRole('radio', {name: 'Ngày vắng'}).getAttribute('aria-checked'), 'true');
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Passed scheduled draw, late publication, statistics revalidation and preserved page state');
}
