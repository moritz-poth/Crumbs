// Reads and writes one JSON file in a (private) GitHub repo through the contents API.
// shortcut: the contents API returns file content only up to 1 MB; fine for thousands of recipes without photos,
// switch to the raw media type / Git blobs API once photos or very large collections live in the file.

const API = 'https://api.github.com';

const headers = (cfg) => ({
  Accept: 'application/vnd.github+json',
  Authorization: `Bearer ${cfg.token}`,
  'X-GitHub-Api-Version': '2022-11-28',
});

const url = (cfg) => `${API}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${cfg.path || 'crumbs.json'}`;

function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function fromBase64(b64) {
  const bin = atob(b64.replace(/\n/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export class SyncError extends Error {
  constructor(kind, status) {
    super(kind);
    this.kind = kind; // 'auth' | 'notfound' | 'conflict' | 'network' | 'server'
    this.status = status;
  }
}

async function call(cfg, init) {
  let res;
  try {
    res = await fetch(url(cfg), { ...init, headers: { ...headers(cfg), ...(init && init.headers) }, cache: 'no-store' });
  } catch {
    throw new SyncError('network', 0);
  }
  return res;
}

// → { data, sha } ; data is null when the file does not exist yet (first sync creates it)
export async function pull(cfg) {
  const res = await call(cfg, { method: 'GET' });
  if (res.status === 404) {
    // 404 means either "file missing" or "repo not visible to this token": ask the repo itself
    const repo = await fetch(`${API}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`, { headers: headers(cfg) }).catch(() => null);
    if (!repo || !repo.ok) throw new SyncError('notfound', 404);
    return { data: null, sha: null };
  }
  if (res.status === 401 || res.status === 403) throw new SyncError('auth', res.status);
  if (!res.ok) throw new SyncError('server', res.status);
  const json = await res.json();
  return { data: JSON.parse(fromBase64(json.content || '')), sha: json.sha };
}

export async function push(cfg, data, sha) {
  const body = { message: 'Crumbs: Rezepte aktualisiert', content: toBase64(JSON.stringify(data, null, 1)) };
  if (sha) body.sha = sha;
  const res = await call(cfg, { method: 'PUT', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });
  if (res.status === 409 || res.status === 422) throw new SyncError('conflict', res.status);
  if (res.status === 401 || res.status === 403) throw new SyncError('auth', res.status);
  if (res.status === 404) throw new SyncError('notfound', 404);
  if (!res.ok) throw new SyncError('server', res.status);
  return (await res.json()).content.sha;
}

// A photo from the data repo as a Blob (private repo: needs the token, so no plain <img src> link).
export async function fetchPhoto(cfg, path) {
  let res;
  try {
    res = await fetch(`${API}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${path}`,
      { headers: { ...headers(cfg), Accept: 'application/vnd.github.raw+json' } });
  } catch {
    throw new SyncError('network', 0);
  }
  if (!res.ok) throw new SyncError(res.status === 404 ? 'notfound' : 'server', res.status);
  return res.blob();
}

function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// New photo file in the data repo; every upload gets a new name, so no device shows a stale cached image.
export async function uploadPhoto(cfg, path, blob) {
  let res;
  try {
    res = await fetch(`${API}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${path}`, {
      method: 'PUT',
      headers: { ...headers(cfg), 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Crumbs: Foto', content: bytesToBase64(new Uint8Array(await blob.arrayBuffer())) }),
    });
  } catch {
    throw new SyncError('network', 0);
  }
  if (res.status === 401 || res.status === 403) throw new SyncError('auth', res.status);
  if (!res.ok) throw new SyncError('server', res.status);
}
