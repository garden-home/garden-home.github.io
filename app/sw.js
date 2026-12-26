// Keeps the app on the device, always as a whole version: its files are downloaded together, kept together and given together,
// so that a page never mixes two versions.
const worker = /** @type {ServiceWorkerGlobalScope} */ (/** @type {unknown} */ (self));

const VERSIONS = 'garden-home-app-'; // one cache for each version of the app, followed by the time it was downloaded
const VERSION = /^garden-home-app-\d+$/;
const COMPLETE = 'complete'; // written last: without it, the version is not used
const PATIENCE = 3000; // ms to wait for the network when there is a copy
const LIMIT = 60_000; // ms for a file of the app

/** @param {BufferSource} data */
const fingerprint = async (data) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map((byte) => byte.toString(16).padStart(2, '0')).join('');

/** @param {number} ms */
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// The versions kept as a whole, the oldest first.
async function versions() {
  const found = [];
  for (const name of (await caches.keys()).filter((key) => VERSION.test(key)).sort()) {
    if (await (await caches.open(name)).match(COMPLETE)) found.push(name);
  }
  return found;
}

// The version given to the pages. It only changes when the app is opened. The browser can stop the worker at any time: the oldest
// version kept is then the one that was being given, as the older ones are erased when a new one is chosen.
/** @type {string | undefined} */
let given;
const version = async () => {
  given ??= (await versions())[0];
  return given ? caches.open(given) : null;
};

// Downloads the app, and keeps it if it differs from the latest version kept.
async function update() {
  /** @param {string} file */
  const download = async (file) => {
    // "no-cache": the browser asks whether each file changed.
    const response = await fetch(file, { cache: 'no-cache', signal: AbortSignal.timeout(LIMIT) });
    if (!response.ok) throw new Error(`${file}: ${response.status}`);
    return { file, type: response.headers.get('Content-Type') ?? '', body: await response.arrayBuffer() };
  };
  /** @type {string[]} */
  const list = JSON.parse(new TextDecoder().decode((await download('files.json')).body));
  const files = await Promise.all(list.map(download));

  // The files themselves are compared: one that was changed or lost on the device is replaced too.
  const latest = (await versions()).at(-1);
  const kept = latest ? await caches.open(latest) : null;
  const same = await Promise.all(files.map(async ({ file, body }) => {
    const known = await (await kept?.match(file))?.arrayBuffer();
    return known?.byteLength === body.byteLength && await fingerprint(known) === await fingerprint(body);
  }));
  if (same.every(Boolean)) return;
  const name = VERSIONS + Math.max(Date.now(), Number(latest?.slice(VERSIONS.length) ?? 0) + 1); // the clock can be set back
  const cache = await caches.open(name);
  try {
    await Promise.all(files.map(({ file, type, body }) => cache.put(file, new Response(body, { headers: { 'Content-Type': type } }))));
    await cache.put(COMPLETE, new Response());
  } catch (error) {
    await caches.delete(name);
    throw error;
  }
}

/** @type {Promise<void> | null} */
let updating = null;
/** @returns {Promise<void>} */
const updated = () => {
  // The download of an earlier opening can be lost already, which some browsers take long to notice: a new one then follows it.
  if (updating) return updating.catch(updated);
  updating = update().finally(() => { updating = null; });
  return updating;
};

// Opening the app gives the latest version. When the network is slow, the one kept is given instead: the new one, which goes on
// arriving, is for the next time.
/**
 * @param {Request} request
 * @param {Promise<void>} newer
 */
async function open(request, newer) {
  const kept = await versions();
  /** @type {any} */
  const failure = await Promise.race([newer.then(() => null, (error) => error), ...(kept.length ? [wait(PATIENCE)] : [])]);
  // The storage is full: rather the latest version, only with a connection, than an old one for ever.
  const latest = failure?.name === 'QuotaExceededError' ? undefined : (await versions()).at(-1);
  given = latest;
  for (const name of await caches.keys()) if (name.startsWith(VERSIONS) && name !== latest) await caches.delete(name);
  return (await (await version())?.match('index.html')) ?? fetch(request, { cache: 'no-cache' });
}

// A file of the app comes from the version given to the page.
/** @param {Request} request */
const file = async (request) => (await (await version())?.match(request, { ignoreSearch: true })) ?? fetch(request, { cache: 'no-cache' });

worker.addEventListener('install', (e) => e.waitUntil(updated()));

// From the first visit, the files come from the version kept.
worker.addEventListener('activate', (e) => e.waitUntil(worker.clients.claim()));
// A page that was forgotten asks again: see main.js.
worker.addEventListener('message', (e) => { if (e.data === 'claim') e.waitUntil(worker.clients.claim()); });

worker.addEventListener('fetch', (e) => {
  const { request } = e;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== location.origin) return;
  if (request.destination === 'document') {
    // Another address opened by hand, such as js/version.js, shows what is really published.
    if (!['./', 'index.html'].some((page) => new URL(page, location.href).pathname === pathname)) return;
    const newer = updated();
    e.waitUntil(newer.catch(() => {})); // goes on after the answer
    e.respondWith(open(request, newer));
  } else e.respondWith(file(request));
});
