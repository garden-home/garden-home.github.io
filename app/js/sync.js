// Synchronization with a JSON file stored in a private GitHub repository. The only module that uses the network.
import { AppError, codeOf } from './errors.js';
import { parseHome } from './format.js';
import { canonical, merge } from './merge.js';

const API = 'https://api.github.com';
const FILE = 'garden-home.json';
const ATTEMPTS = 4;
const PATIENCE = 120_000; // ms for a request and its answer
const FOLDER = 'photos'; // a file for each, named after its id
const LARGEST = 1_000_000; // bytes. Beyond, the API used no longer gives the content of a file

/** @param {string} repo */
export const isRepo = (repo) => /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(repo) && !/\/\.{1,2}$/.test(repo);

/** @typedef {(url: string, options: RequestInit) => Promise<Response>} Request */
/** @type {Request} */
const send = (url, options) => fetch(url, options);

// Returns a function calling the API of the repository, once it is known to be private.
/**
 * @param {SyncConfig} config
 * @param {Request} request
 */
async function connect({ repo, token }, request) {
  if (!isRepo(repo)) throw new AppError('repoFormat');
  /** @type {(path: string, options?: RequestInit) => Promise<Response>} */
  const call = async (path, options = {}) => {
    try {
      return await request(`${API}/repos/${repo}${path}`, {
        ...options,
        headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(PATIENCE),
      });
    } catch {
      throw new AppError('unreachable');
    }
  };
  const info = await call('');
  if (!info.ok) throw failure(info);
  // The data must never go to a repository that anyone can read.
  if ((await contentOf(info)).private !== true) throw new AppError('publicRepo');
  return call;
}

// The connection can also be lost while the answer arrives.
/**
 * @param {Response} response
 * @returns {Promise<any>}
 */
const contentOf = (response) => response.json().catch(() => { throw new AppError('unreachable'); });

// The shared file, or null if there is none yet.
/** @param {(path: string) => Promise<Response>} call */
async function readShared(call) {
  const response = await call(`/contents/${FILE}`);
  if (response.status === 404) return null;
  if (!response.ok) throw failure(response);
  const file = await contentOf(response);
  if (file.encoding === 'none') throw new AppError('sharedTooLarge');
  try {
    return { home: parseHome(decode(file.content)), sha: /** @type {string} */ (file.sha) };
  } catch (error) {
    if (codeOf(error) === 'newerData') throw new AppError('newerShared');
    throw new AppError('unreadableShared');
  }
}

// Merges the data with the shared file, sends the result if it differs from this file, and returns it.
/**
 * @param {Home} home
 * @param {SyncConfig} config
 * @param {Request} request
 * @returns {Promise<Home>}
 */
export async function synchronize(home, config, request = send) {
  const call = await connect(config, request);
  let merged = home;
  for (let i = 0; i < ATTEMPTS; i++) {
    const shared = await readShared(call);
    if (shared) merged = merge(merged, shared.home);
    if (shared && canonical(shared.home) === canonical(merged)) return merged;
    const bytes = new TextEncoder().encode(JSON.stringify(merged, null, 1));
    // No device could read it afterwards.
    if (bytes.length > LARGEST) throw new AppError('sharedTooLarge');
    const saved = await call(`/contents/${FILE}`, { method: 'PUT', body: JSON.stringify({ message: 'Update the data', content: encode(bytes), sha: shared?.sha }) });
    if (saved.ok) return merged;
    // 409 or 422: another device wrote in the meantime, so read again and retry.
    if (saved.status !== 409 && saved.status !== 422) throw failure(saved, true);
  }
  throw new AppError('busy');
}

// Sends the photos that the repository does not have, and removes those that were deleted: they stay in its history.
/**
 * @param {Home} home
 * @param {SyncConfig} config
 * @param {Pick<PhotoStorage, 'get'>} kept
 * @param {Request} request
 */
export async function synchronizePhotos(home, config, kept, request = send) {
  if (!home.photos?.length) return;
  const call = await connect(config, request);
  const listed = await call(`/git/trees/HEAD:${FOLDER}`);
  if (!listed.ok && listed.status !== 404) throw failure(listed); // 404: no photo yet
  /** @type {{ path: string, sha: string }[]} */
  const files = listed.ok ? (await contentOf(listed)).tree : [];
  const there = new Map(files.map(({ path, sha }) => [path, sha]));
  for (const { id, deletedAt } of home.photos) {
    const sha = there.get(nameOf(id));
    if (deletedAt && sha) await write(call, id, { method: 'DELETE', body: JSON.stringify({ message: 'Delete a photo', sha }) });
    if (deletedAt || sha) continue;
    const photo = await kept.get(id); // otherwise another device has it, and will send it
    if (photo) await write(call, id, { method: 'PUT', body: JSON.stringify({ message: 'Add a photo', content: encode(new Uint8Array(await photo.blob.arrayBuffer())) }) });
  }
}

/** @param {string} id */
const nameOf = (id) => `${id}.jpg`;

/** @type {(call: (path: string, options?: RequestInit) => Promise<Response>, id: string, options: RequestInit) => Promise<void>} */
async function write(call, id, options) {
  for (let i = 0; i < ATTEMPTS; i++) {
    const saved = await call(`/contents/${FOLDER}/${nameOf(id)}`, options);
    if (saved.ok || saved.status === 422 || (options.method === 'DELETE' && saved.status === 404)) return; // 422: another device did it meanwhile
    if (saved.status !== 409) throw failure(saved, true); // 409: something else was written at the same time
  }
  throw new AppError('busy');
}

// A photo of another device.
/**
 * @param {string} id
 * @param {SyncConfig} config
 * @param {Request} request
 * @returns {Promise<Blob>}
 */
export async function receivePhoto(id, config, request = send) {
  const call = await connect(config, request);
  const response = await call(`/contents/${FOLDER}/${nameOf(id)}`);
  if (response.status === 404) throw new AppError('photoNotSent');
  if (!response.ok) throw failure(response);
  const { content, encoding } = await contentOf(response);
  if (encoding === 'none') throw new AppError('sharedTooLarge');
  return new Blob([bytesOf(content)], { type: 'image/jpeg' });
}

/**
 * @param {Response} response
 * @param {boolean} writing
 */
function failure({ status, headers }, writing = false) {
  if (status === 401) return new AppError('token');
  // GitHub also answers 403 when it limits the number of requests: the token is then fine.
  if (status === 429 || (status === 403 && (headers.get('Retry-After') || headers.get('X-RateLimit-Remaining') === '0'))) return new AppError('tooManyRequests');
  if (writing && (status === 403 || status === 404)) return new AppError('readOnly');
  if (status === 404) return new AppError('noRepo');
  if (status === 403) return new AppError('forbidden');
  return new AppError('github', status);
}

// Between base64 and bytes or text.
/** @param {Uint8Array} bytes */
function encode(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
/** @param {string} base64 */
const bytesOf = (base64) => Uint8Array.from(atob(base64.replace(/\s/g, '')), (c) => c.charCodeAt(0));
/** @param {string} base64 */
const decode = (base64) => new TextDecoder().decode(bytesOf(base64));
