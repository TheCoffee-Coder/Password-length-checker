const DB_NAME = 'password-guardian-history';
const STORE = 'entries';
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore(STORE, { keyPath: 'id' });
      db.createObjectStore('config', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function getRecord(db, store, id) {
  return new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function putRecord(db, store, value) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, 'readwrite');
    transaction.objectStore(store).put(value);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

function deleteRecord(db, store, id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, 'readwrite');
    transaction.objectStore(store).delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

function randomBytes(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}

async function deriveKey(passphrase, salt) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encrypt(key, value) {
  const iv = randomBytes(12);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(JSON.stringify(value)));
  return { iv: Array.from(iv), data: Array.from(new Uint8Array(ciphertext)) };
}

async function decrypt(key, payload) {
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(payload.iv) },
    key,
    new Uint8Array(payload.data)
  );
  return JSON.parse(decoder.decode(plaintext));
}

export async function hasHistory() {
  const db = await openDb();
  const result = await getRecord(db, 'config', 'master');
  db.close();
  return Boolean(result);
}

export async function unlockHistory(passphrase) {
  const db = await openDb();
  const config = await getRecord(db, 'config', 'master');
  if (!config) throw new Error('History is not configured.');
  const key = await deriveKey(passphrase, new Uint8Array(config.salt));
  try {
    await decrypt(key, config.verifier);
  } catch {
    db.close();
    throw new Error('That passphrase does not unlock this history.');
  }
  db.close();
  return key;
}

export async function initializeHistory(passphrase) {
  const db = await openDb();
  const existing = await getRecord(db, 'config', 'master');
  if (existing) {
    db.close();
    return unlockHistory(passphrase);
  }
  const salt = randomBytes(16);
  const key = await deriveKey(passphrase, salt);
  const verifier = await encrypt(key, { unlocked: true });
  await putRecord(db, 'config', { id: 'master', salt: Array.from(salt), verifier });
  db.close();
  return key;
}

export async function saveEntry(passphrase, entry) {
  const db = await openDb();
  let config = await getRecord(db, 'config', 'master');
  let key;
  if (config) {
    key = await unlockHistory(passphrase);
  } else {
    const salt = randomBytes(16);
    key = await deriveKey(passphrase, salt);
    const verifier = await encrypt(key, { unlocked: true });
    config = { id: 'master', salt: Array.from(salt), verifier };
    await putRecord(db, 'config', config);
  }
  const payload = await encrypt(key, entry);
  await putRecord(db, STORE, { id: entry.id, payload });
  db.close();
  return entry;
}

export async function loadEntries(key) {
  const db = await openDb();
  const transaction = db.transaction(STORE);
  const store = transaction.objectStore(STORE);
  const request = store.getAll();
  const records = await new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const entries = [];
  for (const record of records) entries.push(await decrypt(key, record.payload));
  db.close();
  return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function deleteEntry(id) {
  const db = await openDb();
  await deleteRecord(db, STORE, id);
  db.close();
}

export async function clearHistory() {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    transaction.objectStore(STORE).clear();
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}
