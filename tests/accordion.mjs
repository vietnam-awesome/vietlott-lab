import assert from 'node:assert/strict';

export async function checkAccordion(browser, origin) {
  const page = await browser.newPage({
    reducedMotion: 'no-preference',
    colorScheme: 'dark',
    viewport: {width: 390, height: 850},
  });
  page.setDefaultTimeout(10000);
  try {
    await page.route('https://media.vietlott.vn/**', (route) => route.abort());
    await page.route('https://raw.githubusercontent.com/**', (route) => route.abort());
    await page.goto(origin + '/bingo-18/phan-tich/');
    const trigger = (id) => page.locator('.' + id + ' button.be-trigger');
    await trigger('simulation').waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.ok(
      await page.locator('button.be-trigger').evaluateAll((buttons) =>
        buttons.every((button) => {
          const content = document.getElementById(button.getAttribute('aria-controls'));
          return content?.getAttribute('aria-labelledby') === button.id && content.inert;
        }),
      ),
    );
    await trigger('simulation').press('Enter');
    await page.locator('.simulation .be-content[aria-hidden=false]:not([inert])').waitFor();
    await page.setViewportSize({width: 320, height: 850});
    await page.waitForFunction(() => {
      const content = document.querySelector('.simulation .be-content');
      return (
        content.clientHeight === content.firstElementChild.offsetHeight &&
        document.documentElement.scrollWidth <= innerWidth
      );
    });
    await trigger('method').press('Space');
    assert.equal(await trigger('simulation').getAttribute('aria-expanded'), 'false');
    assert.ok(await page.locator('.simulation .be-content').evaluate((el) => el.inert));
    await trigger('prizes').press('Enter');
    assert.equal(await trigger('method').getAttribute('aria-expanded'), 'true');
    assert.equal(await trigger('prizes').getAttribute('aria-expanded'), 'true');
    await trigger('method').press('Enter');
    assert.equal(await page.locator('.forecast-sections [aria-expanded=true]').count(), 0);
    console.log('Passed beUI accordion keyboard, resize and independent panels');
  } finally {
    await page.close();
  }
}
