const toggle = document.querySelector('.theme-toggle');
const stored = localStorage.getItem('theme');
const preferred = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
let theme = stored || preferred;

function apply(next) {
  theme = next;
  document.documentElement.dataset.theme = theme;
  toggle?.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`);
  toggle?.querySelector('svg')?.remove();
  if (toggle) toggle.innerHTML = `<i data-lucide="${theme === 'dark' ? 'sun' : 'moon'}"></i>`;
  window.lucide?.createIcons();
}

apply(theme);
toggle?.addEventListener('click', () => {
  const next = theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', next);
  apply(next);
});
