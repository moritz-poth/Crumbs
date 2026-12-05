import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pull, push, SyncError } from '../js/github.js';

const cfg = { owner: 'me', repo: 'crumbs-data', token: 'tok', path: 'crumbs.json' };

// tiny fake of the GitHub contents API
function fakeGitHub() {
  const state = { file: null, sha: 0, repo: true, token: 'tok' };
  globalThis.fetch = async (url, init = {}) => {
    const auth = (init.headers || {}).Authorization;
    const res = (status, body) => ({ status, ok: status < 300, json: async () => body });
    if (auth !== `Bearer ${state.token}`) return res(401, {});
    if (!url.includes('/contents/')) return res(state.repo ? 200 : 404, {});
    if (!state.repo) return res(404, {});
    if ((init.method || 'GET') === 'GET') return state.file ? res(200, { content: state.file, sha: String(state.sha) }) : res(404, {});
    const body = JSON.parse(init.body);
    if (state.file && body.sha !== String(state.sha)) return res(409, {});
    state.file = body.content;
    state.sha += 1;
    return res(201, { content: { sha: String(state.sha) } });
  };
  return state;
}

test('first pull of a new repo returns no data; push creates; pull round-trips umlauts', async () => {
  fakeGitHub();
  assert.deepEqual(await pull(cfg), { data: null, sha: null });
  const sha = await push(cfg, { recipes: [{ title: 'Kürbis-Gnocchi ½ ✓' }] }, null);
  const back = await pull(cfg);
  assert.equal(back.sha, sha);
  assert.equal(back.data.recipes[0].title, 'Kürbis-Gnocchi ½ ✓');
});

test('wrong token, missing repo and stale sha give clear error kinds', async () => {
  const gh = fakeGitHub();
  await push(cfg, { a: 1 }, null);
  await assert.rejects(push(cfg, { a: 2 }, 'old'), (e) => e instanceof SyncError && e.kind === 'conflict');
  gh.token = 'other';
  await assert.rejects(pull(cfg), (e) => e.kind === 'auth');
  gh.token = 'tok';
  gh.repo = false;
  await assert.rejects(pull(cfg), (e) => e.kind === 'notfound');
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  await assert.rejects(pull(cfg), (e) => e.kind === 'network');
});
