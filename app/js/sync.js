// Synchronization with a JSON file stored in a private GitHub repository. The only module that uses the network.
import { AppError, codeOf } from './errors.js';
import { parseHome } from './format.js';
import { canonical, merge } from './merge.js';

const API = 'https://api.github.com';
const FILE = 'garden-home.json';
const ATTEMPTS = 4;
const PATIENCE = 120_000; // ms for a request and its answer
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
const decode = (base64) => new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
