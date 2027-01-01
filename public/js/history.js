import { hasHistory, initializeHistory, unlockHistory, loadEntries, deleteEntry, clearHistory } from './crypto-store.js';

const unlockPanel = document.querySelector('#unlock-panel');
const unlockForm = document.querySelector('#unlock-form');
const unlockHeading = document.querySelector('#unlock-heading');
const unlockCopy = document.querySelector('#unlock-copy');
const unlockButton = document.querySelector('#unlock-button');
const passphraseInput = document.querySelector('#master-passphrase');
const status = document.querySelector('#history-status');
const content = document.querySelector('#history-content');
const list = document.querySelector('#history-list');
let key;
let lockTimer;
let entries = [];
let historyExists = false;

function setStatus(message, error = false) {
  status.textContent = message;
  status.style.color = error ? 'var(--red)' : 'var(--muted)';
}

function resetLockTimer() {
  clearTimeout(lockTimer);
  lockTimer = setTimeout(lock, 5 * 60 * 1000);
}

function lock() {
  key = null;
  entries = [];
  content.hidden = true;
  unlockPanel.hidden = false;
  passphraseInput.value = '';
  unlockButton.textContent = 'Unlock history';
  unlockHeading.textContent = 'Unlock your history';
  unlockCopy.textContent = 'Enter your master passphrase. It is never stored.';
  clearTimeout(lockTimer);
}

async function render() {
  list.innerHTML = '';
  document.querySelector('#entry-count').textContent = `${entries.length} saved check${entries.length === 1 ? '' : 's'}`;
  if (!entries.length) {
    list.innerHTML = '<div class="empty-state">No saved checks yet.</div>';
  }
  for (const entry of entries) {
    const article = document.createElement('article');
    article.className = 'history-entry';
    article.dataset.danger = entry.level;

    const details = document.createElement('div');
    const title = document.createElement('h2');
    title.textContent = entry.strength;
    const date = document.createElement('p');
    date.textContent = `${new Date(entry.createdAt).toLocaleDateString()} - ${entry.leakChecked ? entry.leakCount ? `${entry.leakCount} known leak occurrences` : 'No known leaks' : 'Leak status unavailable'}`;
    details.append(title, date);

    const password = document.createElement('code');
    password.className = 'entry-password';
    password.textContent = '••••••••••••';

    const actions = document.createElement('div');
    actions.className = 'entry-actions';
    const reveal = document.createElement('button');
    reveal.type = 'button';
    reveal.className = 'icon-button';
    reveal.setAttribute('aria-label', 'Reveal password');
    reveal.innerHTML = '<i data-lucide="eye"></i>';
    let visible = false;
    reveal.addEventListener('click', () => {
      visible = !visible;
      password.textContent = visible ? entry.password : '••••••••••••';
      reveal.setAttribute('aria-label', visible ? 'Hide password' : 'Reveal password');
      reveal.innerHTML = `<i data-lucide="${visible ? 'eye-off' : 'eye'}"></i>`;
      window.lucide?.createIcons();
      resetLockTimer();
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'icon-button';
    remove.setAttribute('aria-label', 'Delete entry');
    remove.innerHTML = '<i data-lucide="trash-2"></i>';
    remove.addEventListener('click', async () => {
      await deleteEntry(entry.id);
      entries = entries.filter((item) => item.id !== entry.id);
      await render();
      resetLockTimer();
    });
    actions.append(reveal, remove);
    article.append(details, password, actions);
    list.append(article);
  }
  window.lucide?.createIcons();
}

unlockForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const passphrase = passphraseInput.value;
  if (passphrase.length < 12) {
    setStatus('Use at least 12 characters.', true);
    return;
  }
  unlockButton.disabled = true;
  try {
    key = historyExists ? await unlockHistory(passphrase) : await initializeHistory(passphrase);
    historyExists = true;
    entries = await loadEntries(key);
    unlockPanel.hidden = true;
    content.hidden = false;
    await render();
    resetLockTimer();
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    unlockButton.disabled = false;
    passphraseInput.value = '';
  }
});

document.querySelector('#lock-button').addEventListener('click', lock);
document.querySelector('#clear-button').addEventListener('click', async () => {
  if (!window.confirm('Clear every saved password check? This cannot be undone.')) return;
  await clearHistory();
  entries = [];
  await render();
  resetLockTimer();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') resetLockTimer();
});

hasHistory().then((exists) => {
  historyExists = exists;
  if (exists) {
    unlockHeading.textContent = 'Unlock your history';
    unlockCopy.textContent = 'Enter your master passphrase. It is never stored.';
  } else {
    unlockHeading.textContent = 'Create a history passphrase';
    unlockCopy.textContent = 'This passphrase protects entries stored only in this browser.';
  }
}).catch(() => setStatus('History storage is unavailable.', true));
