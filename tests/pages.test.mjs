import {test} from 'node:test';
import assert from 'node:assert/strict';
import {routes, routeFor, legacyRoute, pageMeta} from '../src/routes.js';
import {games} from '../src/catalog.js';

test('Every product has six permanent paths and unique metadata, including data downloads', () => {
  const base = 'https://example.org/project/';
  const values = routes.map((r) => pageMeta(r, base));
  for (const field of ['url', 'title', 'description'])
    assert.equal(new Set(values.map((m) => m[field])).size, 42);
  for (const r of routes) {
    assert.match(r.path, /^[a-z0-9-]+\/[a-z-]+\/$/);
    assert.equal(routeFor(r.game, r.view, r.section), r);
    assert.equal(pageMeta(r, base).url, base + r.path);
  }
  for (const game of Object.keys(games)) {
    const route = routeFor(game, 'data');
    const dataset = pageMeta(route, base).graph.find((d) => d['@type'] === 'Dataset');
    assert.equal(dataset.distribution[0].contentUrl, base + 'data/' + game + '.csv');
  }
});

test('Existing bookmarks map to their own game and analysis without treating arbitrary fragments as routes', () => {
  for (const route of routes) {
    const hash = '#' + route.view + '/' + route.game + (route.section ? '/' + route.id : '');
    assert.equal(legacyRoute(hash), route);
  }
  assert.equal(legacyRoute('#data/keno').path, 'keno/du-lieu/');
  assert.equal(legacyRoute('#analysis/power655/trends').path, 'power-6-55/xu-huong/');
  assert.equal(legacyRoute('#analysis/missing'), undefined);
  assert.equal(legacyRoute('#faq'), undefined);
});
