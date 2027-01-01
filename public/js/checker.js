import { saveEntry } from './crypto-store.js';

const passwordInput = document.querySelector('#password');
const toggle = document.querySelector('#toggle-password');
const saveButton = document.querySelector('#save-button');
const card = document.querySelector('.checker-card');
const meter = document.querySelector('#meter-fill');
const resultIcon = document.querySelector('#result-icon');
const resultLabel = document.querySelector('#result-label');
const resultSummary = document.querySelector('#result-summary');
const privacyStatus = document.querySelector('#privacy-status');
let timer;
let requestId = 0;
let latest = null;

const sequences = ['abcdefghijklmnopqrstuvwxyz', 'zyxwvutsrqponmlkjihgfedcba', '0123456789', '9876543210', 'qwertyuiop', 'poiuytrewq', 'asdfghjkl', 'lkjhgfdsa', 'zxcvbnm', 'mnbvcxz'];

function analyze(password) {
  const lower = password.toLowerCase();
  const classes = [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
  const repeats = /(.)\1{2,}/.test(password);
  const sequence = sequences.some((part) => lower.includes(part.slice(0, 4)) || lower.includes(part.slice(0, 4).split('').reverse().join('')));
  const keyboardWalk = /(?:qwert|werty|asdf|sdfg|zxcv|xcvb)/i.test(password);
  const patterns = [];
  if (repeats) patterns.push('repeated characters');
  if (sequence) patterns.push('sequences');
  if (keyboardWalk) patterns.push('keyboard walk');

  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 2;
  if (password.length >= 20) score += 1;
  score += Math.max(0, classes - 1);
  if (repeats) score -= 1;
  if (sequence || keyboardWalk) score -= 1;
  score = Math.max(0, Math.min(7, score));

  let level = 'red';
  let label = 'Very weak';
  if (score >= 6) { level = 'green'; label = 'Strong'; }
  else if (score >= 4) { level = 'yellow'; label = 'Fair'; }
  else if (score >= 2) { level = 'orange'; label = 'Weak'; }

  let tip = 'Aim for at least 16 characters and avoid words tied to you.';
  if (password.length < 12) tip = 'Add more characters first. Length matters more than a single extra symbol.';
  else if (patterns.length) tip = 'Break up repeated characters, sequences and keyboard walks.';
  else if (classes < 4) tip = 'Mix uppercase, lowercase, numbers and symbols without using a predictable formula.';
  else if (password.length < 16) tip = 'Add a few more characters. A 16-character passphrase is a better baseline.';

  return { length: password.length, classes, patterns, level, label, tip, score };
}

function setIcon(name) {
  resultIcon.innerHTML = `<i data-lucide="${name}"></i>`;
  window.lucide?.createIcons();
}

function renderBase(analysis) {
  document.querySelector('#length-value').textContent = `${analysis.length} character${analysis.length === 1 ? '' : 's'}`;
  document.querySelector('#variety-value').textContent = analysis.classes === 0 ? 'None' : `${analysis.classes} of 4 types`;
  document.querySelector('#pattern-value').textContent = analysis.patterns.length ? analysis.patterns.join(', ') : 'None detected';
  document.querySelector('#tip-text').textContent = analysis.tip;
  card.dataset.danger = analysis.level;
  meter.style.width = `${analysis.score / 7 * 100}%`;
  meter.style.background = `var(--${analysis.level})`;
  resultLabel.textContent = analysis.label;
  resultSummary.textContent = analysis.length < 8 ? 'Too short to rely on.' : 'Strength estimate is ready.';
  setIcon(analysis.level === 'green' ? 'shield-check' : analysis.level === 'red' ? 'shield-alert' : 'shield');
}

async function sha1(value) {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}

async function checkLeak(password) {
  const id = ++requestId;
  const hash = await sha1(password);
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  privacyStatus.textContent = 'Checking known leaks securely...';
  document.querySelector('#leak-value').textContent = 'Checking...';

  try {
    const response = await fetch('/api/pwned-range', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ hashPrefix: prefix }),
    });
    if (!response.ok) throw new Error('Unavailable');
    const lines = (await response.text()).split(/\r?\n/);
    const match = lines.find((line) => line.startsWith(suffix + ':'));
    if (id !== requestId) return;
    const count = match ? Number(match.split(':')[1]) : 0;
    document.querySelector('#leak-value').textContent = count ? `${count.toLocaleString()} known occurrence${count === 1 ? '' : 's'}` : 'No known leaks';
    privacyStatus.textContent = 'Check complete. Your password and full hash stayed in this browser.';
    latest = { ...latest, leakCount: count, leakChecked: true };
    saveButton.disabled = false;

    if (count > 0) {
      card.dataset.danger = 'red';
      meter.style.background = 'var(--red)';
      meter.style.width = '100%';
      resultLabel.textContent = 'Leaked password';
      resultSummary.textContent = 'This password has appeared in known breaches.';
      setIcon('shield-alert');
      document.querySelector('#tip-text').textContent = 'Choose a different password. A leak overrides every strength estimate.';
    }
  } catch {
    if (id !== requestId) return;
    document.querySelector('#leak-value').textContent = 'Could not check';
    privacyStatus.textContent = 'Could not check for leaks';
    saveButton.disabled = false;
  }
}

passwordInput.addEventListener('input', () => {
  clearTimeout(timer);
  requestId += 1;
  const password = passwordInput.value;
  if (!password) {
    latest = null;
    saveButton.disabled = true;
    card.removeAttribute('data-danger');
    meter.style.width = '0';
    resultLabel.textContent = 'Ready to check';
    resultSummary.textContent = 'Enter a password to begin.';
    document.querySelector('#leak-value').textContent = 'Not checked';
    privacyStatus.textContent = '';
    setIcon('circle-help');
    return;
  }
  const analysis = analyze(password);
  latest = { password, ...analysis, leakCount: null, leakChecked: false };
  renderBase(analysis);
  saveButton.disabled = true;
  document.querySelector('#leak-value').textContent = 'Waiting...';
  timer = setTimeout(() => checkLeak(password), 550);
});

toggle.addEventListener('click', () => {
  const show = passwordInput.type === 'password';
  passwordInput.type = show ? 'text' : 'password';
  toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  toggle.innerHTML = `<i data-lucide="${show ? 'eye-off' : 'eye'}"></i>`;
  window.lucide?.createIcons();
});

saveButton.addEventListener('click', async () => {
  if (!latest?.password) return;
  const passphrase = window.prompt('Create or enter the passphrase that protects your history.');
  if (!passphrase) return;
  if (passphrase.length < 12) {
    window.alert('Use a passphrase of at least 12 characters.');
    return;
  }
  try {
    saveButton.disabled = true;
    await saveEntry(passphrase, {
      id: crypto.randomUUID(),
      password: latest.password,
      createdAt: new Date().toISOString(),
      strength: latest.label,
      level: latest.level,
      leakCount: latest.leakCount,
      leakChecked: latest.leakChecked,
    });
    privacyStatus.textContent = 'Saved securely in this browser.';
  } catch (error) {
    privacyStatus.textContent = error.message || 'Could not save this entry.';
  } finally {
    saveButton.disabled = false;
  }
});

passwordInput.addEventListener('change', () => {
  if (latest?.leakChecked) saveButton.disabled = false;
});
