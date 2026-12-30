import assert from 'node:assert/strict';

// Exercise polling with a fixed clock and mocked HTTP. CI never needs Vietlott to be online.
export async function checkUpdates(browser, url) {
  const page = await browser.newPage({reducedMotion: 'reduce', viewport: {width: 390, height: 844}});
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('https://raw.githubusercontent.com/**', route => route.abort());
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
  await page.getByRole('button', {name:'Khoảng thống kê'}).click();
  await page.getByRole('option').nth(1).click();
  await page.getByRole('switch', {name: 'Tính cả số đặc biệt'}).click();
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
  assert.equal(await page.getByRole('button', {name:'Khoảng thống kê'}).getAttribute('value'), '1');
  assert.equal(await page.getByRole('switch', {name: 'Tính cả số đặc biệt'}).getAttribute('aria-checked'), 'true');
  assert.equal(await page.getByRole('radio', {name: 'Ngày vắng'}).getAttribute('aria-checked'), 'true');
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Passed scheduled draw, late publication, statistics revalidation and preserved page state');
}

// Bingo18 may move the deadline from 20:42 to 20:47 after 20:42, without a new result.
export async function checkRescheduledDraw(browser, url) {
  const page = await browser.newPage({reducedMotion: 'reduce', viewport: {width: 375, height: 820}});
  page.setDefaultTimeout(8000);
  try {
    await page.clock.install({time: new Date('2025-01-02T13:41:20Z')});
    let calls = 0,
      documents = 0;
    page.on('request', (r) => {
      if (r.resourceType() === 'document') documents++;
    });
    const original = {id: '0203358', date: '2025-01-02', values: [5, 5, 6]};
    await page.route('**/data/bingo18.json', async (route) => {
      const data = await (await route.fetch()).json();
      await route.fulfill({json: {...data, recent: [original]}});
    });
    await page.route('https://media.vietlott.vn/**', async (route) => {
      calls++;
      const ready = calls >= 6;
      const json = {
        schemaVersion: 2,
        runtt: 0,
        sync: {state: 'ok'},
        lastResult: {
          ky: ready ? '0203359' : original.id,
          date: '2025-01-02 ' + (ready ? '20:47:00' : '20:36:00'),
          kq: calls === 3 ? ['1', '1', '1'] : ['6', '5', '5'],
        },
        next_ky: ready ? '0203360' : '0203359',
        next_date: '2025-01-02 ' + (calls === 1 ? '20:42:00' : ready ? '20:53:00' : '20:47:00'),
      };
      await route.fulfill({headers: {'access-control-allow-origin': '*'}, json});
    });
    await page.goto(url + '/bingo-18/lich-su/');
    await page.waitForSelector('.good');
    await page.getByRole('searchbox').fill('0203358');
    await page.clock.fastForward(41000);
    const pending = page.locator('.check-status').filter({hasText: 'Đang chờ kết quả #0203359'});
    await pending.waitFor();
    assert.match(await page.locator('.retry-clock').innerText(), /Kiểm tra lại/);
    assert.match(await page.locator('.draw-time').innerText(), /20:47/);
    assert.match(await page.locator('h1').innerText(), /#0203358/);
    assert.equal(calls, 2);
    // A conflicting response must not complete the pending draw or kill its timer.
    await page.clock.fastForward(5100);
    await page.waitForSelector('.warning');
    assert.match(await page.locator('.check-status').innerText(), /#0203359/);
    await page.clock.fastForward(5100);
    await pending.waitFor();
    assert.equal(calls, 4);
    const toggle = page.getByRole('button', {name: 'Tự động cập nhật'});
    await toggle.click();
    await page.clock.fastForward(300000);
    assert.equal(calls, 4);
    const resumed = page.waitForResponse((r) => r.url().includes('media.vietlott.vn/'));
    await toggle.click();
    await resumed;
    await page.locator('.upcoming').filter({hasText: 'Kiểm tra lại'}).waitFor();
    assert.equal(calls, 5);
    await page.clock.fastForward(31000);
    await page.locator('h1').filter({hasText: '#0203359'}).waitFor();
    await page.locator('.upcoming').filter({hasText: '#0203360'}).waitFor();
    assert.equal(await page.getByRole('searchbox').inputValue(), '0203358');
    await page.clock.fastForward(31000);
    assert.equal(calls, 6);
    assert.equal(documents, 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  } finally {
    await page.close();
  }
  console.log(
    'Passed shifted Bingo18 deadline, conflicting result, retry, pause and new ID with identical numbers',
  );
}

export async function checkMirror(browser, url) {
  const page = await browser.newPage({viewport:{width:355,height:768}});
  page.setDefaultTimeout(8000);
  try {
    let id = 203322;
    await page.route('**/data/bingo18.json', async route => {
      const data = await (await route.fetch()).json();
      const recent = Array.from({length:30}, (_,i) => ({
        id:String(203321-i).padStart(7,'0'), date:'2025-01-02', values:[1,4,5],
      }));
      const forecasts = {'0203323':{
        id:'0203323', through:'0203322', picks:[1,4,5], commit:'a'.repeat(40),
        published:Date.parse('2025-01-02T20:56:00+07:00'), earliest:Date.parse('2025-01-02T21:00:00+07:00'),
      }};
      await route.fulfill({json:{...data,recent,forecasts}});
    });
    await page.route('https://media.vietlott.vn/**', route => route.abort());
    await page.route('https://raw.githubusercontent.com/**', route => route.fulfill({
      headers:{'access-control-allow-origin':'*'},
      json:{schemaVersion:2,sync:{state:'ok'},runtt:0,lastResult:{
        ky:String(id).padStart(7,'0'),date:'2025-01-02 21:00:00',kq:['2','3','5'],
      }},
    }));
    await page.goto(url + '/bingo-18/phan-tich/');
    await page.locator('.eplus h2').filter({hasText:'#0203323'}).waitFor();
    assert.match(await page.locator('h1').innerText(), /#0203322/);
    assert.match(await page.locator('.forecast-overlap').innerText(), /Khác bộ ba.*#0203322.*tổng 10/);
    assert.equal(await page.locator('.eplus article').count(), 0);
    id++;
    await page.getByRole('button',{name:'Làm mới'}).click();
    await page.locator('.eplus h2').filter({hasText:'#0203324'}).waitFor();
    assert.match(await page.locator('.eplus').innerText(), /30 kỳ đến #0203323/);
    await page.locator('.eplus .scores .be-trigger').click();
    const score = await page.locator('.eplus article').innerText();
    assert.match(score, /#0203323.*Trùng 1\/3 mặt.*Khác bộ ba.*Đúng tổng.*Đúng nhóm/);
    assert.match(await page.locator('.eplus .scores').innerText(), /Đúng cả bộ ba 0\/1 kỳ/);
    id--;
    await page.getByRole('button',{name:'Làm mới'}).click();
    await page.locator('.warning').waitFor();
    assert.match(await page.locator('.eplus h2').innerText(), /#0203324/);
  } finally {
    await page.close();
  }
}

export async function checkNightSchedule(browser, url) {
  const page = await browser.newPage({timezoneId:'America/New_York', viewport:{width:320,height:800}});
  try {
    await page.clock.install({time:new Date('2026-12-29T16:31:56Z')});
    await page.route('https://media.vietlott.vn/**', route => route.abort());
    await page.route('https://raw.githubusercontent.com/**', route => route.abort());
    await page.goto(url + '/bingo-18/phan-tich/');
    await page.waitForSelector('.retry-clock');
    const display = page.locator('.draw-time');
    assert.match(await display.innerText(), /06:05 ngày 30\/12/);
    assert.doesNotMatch(await display.innerText(), /#/);
    const forecast = await page.locator('.eplus h2').innerText();
    await page.clock.fastForward(23600000);
    await display.filter({hasText:'06:11'}).waitFor({timeout:5000});
    assert.equal(await page.locator('.eplus h2').innerText(), forecast);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  } finally {
    await page.close();
  }
}

export async function checkBingoPlaceholder(browser, url) {
  const page = await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(8000);
  try {
    await page.clock.install({time: new Date('2026-12-30T01:11:35Z')});
    const previous = {id:'0203391', date:'2026-12-30', values:[1,3,4]};
    await page.route('**/data/bingo18.json', async route => {
      const data = await (await route.fetch()).json();
      const recent = Array.from({length:30}, (_,i) => ({
        ...previous, id:String(Number(previous.id)-i).padStart(7,'0'),
      }));
      await route.fulfill({json:{...data,recent,forecasts:{}}});
    });
    let calls = 0;
    await page.route('https://media.vietlott.vn/**', route => route.fulfill({
      headers:{'access-control-allow-origin':'*'},
      json:{
        schemaVersion:2, sync:{state:'ok'}, runtt:0,
        lastResult:{ky:'0203392',date:'2026-12-30 08:11:00',kq:['5','2','1']},
        next_ky:'0203393',next_date:++calls === 1 ? '2026-12-30 08:12:00' : '2026-12-30 08:17:00',
      },
    }));
    await page.goto(url + '/bingo-18/phan-tich/');
    await page.waitForSelector('.good');
    assert.match(await page.locator('.draw-time.estimated').innerText(), /08:17/);
    assert.match(await page.locator('.forecast-overlap').innerText(), /Khác bộ ba.*tổng 8/);
    const heading = await page.locator('.eplus h2').innerText();
    assert.match(heading, /#0203393/);
    await page.clock.fastForward(31000);
    await page.locator('.draw-time.upcoming').filter({hasText:'#0203393'}).waitFor();
    assert.match(await page.locator('.draw-time').innerText(), /08:17/);
    assert.equal(await page.locator('.retry-clock').count(), 0);
    assert.equal(await page.locator('.eplus h2').innerText(), heading);
    assert.equal(calls, 2);
  } finally {
    await page.close();
  }
}
