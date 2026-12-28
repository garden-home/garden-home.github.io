// Synchronization with a fake GitHub, in memory: no network access.
import { FORMAT } from '../app/js/format.js';
import { saveArea } from '../app/js/model.js';
import { areas, createHome } from '../app/js/records.js';
import { isRepo, receivePhoto, synchronize, synchronizePhotos } from '../app/js/sync.js';
import { equal, rejects, test } from './harness.js';

const config = { repo: 'example/home-data', token: 'fake-token' };
const reply = (status, body = {}, headers = {}) => ({ ok: status < 300, status, headers: new Headers(headers), json: async () => body });
const homeWith = (...names) => { const home = createHome(); names.forEach((name) => saveArea(home, null, { name, icon: 'other' })); return home; };
const names = (home) => areas(home).map(({ name }) => name).filter(Boolean).sort();
const encode = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

// "answer" gives another status to some requests, or nothing to let them through.
function fakeGitHub({ info = { private: true }, answer = () => 0 } = {}) {
  const hub = { file: null, sha: 0, puts: 0, seen: [], beforePut: async () => {} };
  hub.request = async (url, { method = 'GET', ...options }) => {
    hub.seen.push({ url, method, ...options });
    const status = answer(url, method);
    if (status) return reply(status);
    if (!url.includes('/contents/')) return reply(200, info);
    if (method === 'GET') return hub.file ? reply(200, { content: hub.file, sha: String(hub.sha) }) : reply(404);
    await hub.beforePut();
    const { content, sha } = JSON.parse(options.body);
    if (hub.file && !sha) return reply(422);
    if (hub.file && sha !== String(hub.sha)) return reply(409);
    Object.assign(hub, { file: content.replace(/.{60}/g, '$&\n'), sha: hub.sha + 1, puts: hub.puts + 1 }); // GitHub wraps base64 into lines
    return reply(200);
  };
  return hub;
}

await test('sent by a device, then received by another one', async () => {
  const hub = fakeGitHub();
  await synchronize(homeWith('Été 🌿'), config, hub.request);
  equal(names(await synchronize(createHome(), config, hub.request)), ['Été 🌿']);
  equal(hub.puts, 1); // the second one had nothing to send
});
await test('nothing is sent when nothing changed', async () => {
  const hub = fakeGitHub();
  const home = await synchronize(homeWith('A'), config, hub.request);
  await synchronize(home, config, hub.request);
  equal(hub.puts, 1);
});
await test('when another device writes at the same time, both changes are kept', async () => {
  for (const already of [[], ['A']]) {
    const hub = fakeGitHub();
    if (already.length) await synchronize(homeWith(...already), config, hub.request);
    hub.beforePut = async () => { hub.beforePut = async () => {}; await synchronize(homeWith('B'), config, hub.request); };
    const home = await synchronize(homeWith('C'), config, hub.request);
    equal([names(home), names(await synchronize(createHome(), config, hub.request))], [[...already, 'B', 'C'], [...already, 'B', 'C']]);
  }
});
await test('a repository that is not surely private is refused before anything is read or sent', async () => {
  for (const info of [{ private: false }, {}, { private: 'true' }]) {
    const hub = fakeGitHub({ info });
    await rejects(synchronize(homeWith('A'), config, hub.request), 'publicRepo');
    equal(hub.seen.map(({ url }) => url), ['https://api.github.com/repos/example/home-data']);
  }
});
await test('an unreadable or newer shared file is never replaced', async () => {
  for (const [text, code] of [['not json', 'unreadableShared'], ['{"version":1}', 'unreadableShared'], [`{"version":${FORMAT + 1}}`, 'newerShared']]) {
    const hub = fakeGitHub();
    hub.file = encode(text);
    await rejects(synchronize(homeWith('A'), config, hub.request), code);
    equal(hub.puts, 0);
  }
  const large = async (url) => reply(200, url.includes('/contents/') ? { encoding: 'none', content: '' } : { private: true });
  await rejects(synchronize(homeWith('A'), config, large), 'sharedTooLarge');
});
await test('what no device could read afterwards is not sent', async () => {
  const hub = fakeGitHub();
  const home = homeWith('A');
  home.areas[1].later = 'x'.repeat(1_000_000);
  await rejects(synchronize(home, config, hub.request), 'sharedTooLarge');
  equal(hub.puts, 0);
});
await test('what a newer app added to the shared file stays there', async () => {
  const hub = fakeGitHub();
  hub.file = encode(JSON.stringify({ ...createHome(), weather: [{ id: 'p' }] }));
  await synchronize(homeWith('A'), config, hub.request);
  equal([hub.puts, JSON.parse(atob(hub.file)).weather], [1, [{ id: 'p' }]]);
});
await test('every refusal of GitHub has its code, at every step', async () => {
  const codes = async (step) => {
    const seen = [];
    for (const status of [401, 403, 404, 409, 429, 500]) {
      const { request } = fakeGitHub({ answer: (url, method) => (step(url, method) ? status : 0) });
      try { await synchronize(homeWith('A'), config, request); seen.push(null); } catch (error) { seen.push([error.code, ...error.details].join(' ')); }
    }
    return seen;
  };
  equal(await codes((url) => !url.includes('/contents/')), ['token', 'forbidden', 'noRepo', 'github 409', 'tooManyRequests', 'github 500']);
  equal(await codes((url, method) => url.includes('/contents/') && method === 'GET'), ['token', 'forbidden', null, 'github 409', 'tooManyRequests', 'github 500']);
  equal(await codes((url, method) => method === 'PUT'), ['token', 'readOnly', 'readOnly', 'busy', 'tooManyRequests', 'github 500']);
});
await test('a limited number of requests is not a refused token', async () => {
  for (const headers of [{ 'Retry-After': '60' }, { 'X-RateLimit-Remaining': '0' }]) await rejects(synchronize(homeWith('A'), config, async () => reply(403, {}, headers)), 'tooManyRequests');
  await rejects(synchronize(homeWith('A'), config, async () => reply(403, {}, { 'X-RateLimit-Remaining': '12' })), 'forbidden');
});
await test('a connection lost before or during the answer', async () => {
  await rejects(synchronize(homeWith('A'), config, async () => { throw new TypeError(); }), 'unreachable');
  await rejects(synchronize(homeWith('A'), config, async () => ({ ...reply(200), json: async () => { throw new TypeError(); } })), 'unreachable');
});
await test('the token only goes to GitHub, and never into the shared file', async () => {
  const hub = fakeGitHub();
  await synchronize(homeWith('A'), config, hub.request);
  equal([...new Set(hub.seen.map(({ url, headers }) => `${new URL(url).origin} ${headers.Authorization}`))], ['https://api.github.com Bearer fake-token']);
  equal([atob(hub.file).includes('fake-token'), hub.seen.some(({ body, url }) => `${body}${url}`.includes('fake-token'))], [false, false]);
});
await test('a wrong repository name is refused without any request', async () => {
  const hub = fakeGitHub();
  await rejects(synchronize(homeWith('A'), { ...config, repo: '../x' }, hub.request), 'repoFormat');
  equal([hub.seen.length, ['a/b', 'a-1/b._-2', 'a/..', 'a/.', 'a/b/c', '../b', 'a/b?x', 'a', ''].map(isRepo)], [0, [true, true, false, false, false, false, false, false, false]]);
});

// A fake repository for the photos: their files, by name.
function album(files = {}, answer = () => 0) {
  const hub = { files: new Map(Object.entries(files)), seen: [] };
  hub.request = async (url, { method = 'GET', body, headers }) => {
    const path = url.replace('https://api.github.com/repos/example/home-data', '');
    hub.seen.push(`${method} ${path}`);
    equal(headers.Authorization, 'Bearer fake-token');
    const status = answer(method, path, hub);
    if (status) return reply(status);
    if (!path) return reply(200, { private: true });
    if (path === '/git/trees/HEAD:photos') return hub.files.size ? reply(200, { tree: [...hub.files.keys()].map((name) => ({ path: name, sha: `sha-${name}` })) }) : reply(404);
    const name = path.replace('/contents/photos/', '');
    if (method === 'GET') return hub.files.has(name) ? reply(200, { content: hub.files.get(name).replace(/.{4}/g, '$&\n') }) : reply(404);
    if (method === 'DELETE') { equal(JSON.parse(body).sha, `sha-${name}`); hub.files.delete(name); return reply(200); }
    if (hub.files.has(name)) return reply(422);
    hub.files.set(name, JSON.parse(body).content);
    return reply(201);
  };
  return hub;
}
const pictured = (...photos) => ({ ...createHome(), photos: photos.map(([id, deleted]) => ({ id, about: 'i', width: 1, height: 1, createdAt: 'x', updatedAt: 'x', ...(deleted && { deletedAt: 'x' }) })) });
const kept = (...ids) => ({ get: async (id) => (ids.includes(id) ? { id, blob: new Blob([`picture ${id} \xff`]) } : undefined) });

await test('photos are sent once, received, and removed once deleted', async () => {
  const hub = album();
  await synchronizePhotos(createHome(), config, kept('a'), hub.request);
  equal(hub.seen, []); // nothing is asked without any photo
  await synchronizePhotos(pictured(['a'], ['b'], ['c', true]), config, kept('a', 'c'), hub.request);
  equal([...hub.files.keys()], ['a.jpg']); // "b" is on another device
  const received = await receivePhoto('a', config, hub.request);
  equal([received.type, await received.text()], ['image/jpeg', 'picture a \xff']);
  await rejects(receivePhoto('b', config, hub.request), 'photoNotSent');
  hub.seen = [];
  await synchronizePhotos(pictured(['a'], ['b']), config, kept('a'), hub.request);
  equal(hub.seen, ['GET ', 'GET /git/trees/HEAD:photos']);
  await synchronizePhotos(pictured(['a', true], ['b']), config, kept('b'), hub.request);
  equal([...hub.files.keys()], ['b.jpg']);
});
await test('photos never go to a public repository', async () => {
  const seen = [];
  const request = async (url) => { seen.push(url); return reply(200, { private: false }); };
  await rejects(synchronizePhotos(pictured(['a']), config, kept('a'), request), 'publicRepo');
  await rejects(receivePhoto('a', config, request), 'publicRepo');
  equal(seen.length, 2);
});
await test('a photo written at the same time by another device is tried again, and another failure is told', async () => {
  let busy = 2;
  const hub = album({}, (method) => (method === 'PUT' && busy-- > 0 ? 409 : 0));
  await synchronizePhotos(pictured(['a']), config, kept('a'), hub.request);
  equal([...hub.files.keys()], ['a.jpg']);
  await rejects(synchronizePhotos(pictured(['a']), config, kept('a'), album({}, (method) => (method === 'PUT' ? 409 : 0)).request), 'busy');
  await rejects(synchronizePhotos(pictured(['a']), config, kept('a'), album({}, (method) => (method === 'PUT' ? 403 : 0)).request), 'readOnly');
  await rejects(synchronizePhotos(pictured(['a']), config, kept('a'), album({}, (method, path) => (path.includes('trees') ? 500 : 0)).request), 'github');
  // Sent or deleted by another device meanwhile: nothing more to do.
  await synchronizePhotos(pictured(['a']), config, kept('a'), album({}, (method) => (method === 'PUT' ? 422 : 0)).request);
  await synchronizePhotos(pictured(['a', true]), config, kept(), album({ 'a.jpg': '' }, (method) => (method === 'DELETE' ? 404 : 0)).request);
});
