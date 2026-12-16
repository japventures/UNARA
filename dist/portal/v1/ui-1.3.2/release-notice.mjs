// The public HTML is also the source of the version displayed in the rail.
import {isActivationCallback} from '../1.5.25/activation-route.mjs';

const period = 5 * 60_000;
const valid = /^(?:0|[1-9]\d{0,5})\.(?:0|[1-9]\d{0,5})\.(?:0|[1-9]\d{0,5})$/;
function newer(candidate, current) {
  if (!valid.test(candidate) || !valid.test(current)) return false;
  const a = candidate.split('.').map(Number), b = current.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

function watch(root, current) {
  let offered = '', snoozeUntil = 0, lastCheck = 0, pending = false;
  let edited = false, banner, link;
  const header = () => root.querySelector('.unara-app-shell .unara-shell-header');
  const base = new URL('./', location.href);

  // Never serialize a draft or track field contents. Err on the side of keeping the tab.
  function protectWork() {
    if (!link) return;
    const keep = edited || !!document.querySelector(
      'dialog[open], [role="dialog"]:not([hidden]), [aria-busy="true"], #app form:not([hidden]), #app [contenteditable="true"]'
    );
    link.target = keep ? '_blank' : '_self';
    link.textContent = keep ? 'Abrir en otra pestaña ↗' : 'Actualizar';
    link.title = keep ? 'Se conserva el trabajo de esta pestaña.' : 'Cargar UNARA v' + offered;
  }

  function render() {
    const host = header();
    if (!host || !offered || Date.now() < snoozeUntil) {
      banner?.remove();
      banner = link = null;
      return;
    }
    if (banner?.parentNode === host && banner.dataset.version === offered) return;
    banner?.remove();
    banner = document.createElement('div');
    banner.className = 'unara-release-notice';
    banner.dataset.version = offered;
    const message = document.createElement('span');
    message.setAttribute('role', 'status');
    link = document.createElement('a');
    link.rel = 'noopener noreferrer';
    link.href = new URL('?v=' + offered, base).href;
    link.addEventListener('click', protectWork);
    const later = document.createElement('button');
    later.type = 'button';
    later.textContent = 'Más tarde';
    later.addEventListener('click', () => {
      snoozeUntil = Date.now() + 30 * 60_000;
      render();
    });
    banner.append(message, link, later);
    host.append(banner);
    message.textContent = 'UNARA v' + offered + ' disponible';
    protectWork();
  }

  async function check() {
    if (document.hidden || !header() || pending || Date.now() - lastCheck < 30_000) return;
    lastCheck = Date.now();
    pending = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const url = new URL('index.html', base);
      url.searchParams.set('check', String(Math.floor(lastCheck / period)));
      const response = await fetch(url, {
        cache: 'no-store', credentials: 'omit', redirect: 'error',
        referrerPolicy: 'no-referrer', signal: controller.signal
      });
      if (!response.ok || !/^text\/html\b/i.test(response.headers.get('content-type') || '')) return;
      // Read only the release marker. Never mount downloaded markup or follow a link from it.
      const head = (await response.text()).split(/<\/head>/i, 1)[0];
      const version = head.match(/<meta\s+name=["']unara-design-version["']\s+content=["']([\d.]+)["']\s*\/?>/i)?.[1];
      if (!version || !valid.test(version)) return;
      if (version !== offered) snoozeUntil = 0;
      offered = newer(version, current) ? version : '';
      render();
    } catch {
      // Offline or mid-deployment: the current workspace remains usable.
    } finally {
      clearTimeout(timer);
      pending = false;
    }
  }

  function changed(event) {
    if (!header() || banner?.contains(event.target)) return;
    edited = true;
    protectWork();
  }
  for (const type of ['input', 'change', 'drop']) document.addEventListener(type, changed, true);
  const resume = () => { render(); void check(); };
  // The portal replaces the shell on sign-in, sign-out and changes of context.
  new MutationObserver(() => {
    if (!header()) edited = false;
    resume();
  }).observe(root, {childList: true});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });
  window.addEventListener('pageshow', resume);
  window.addEventListener('online', resume);
  setInterval(() => { if (!document.hidden) resume(); }, period);
  resume();
}

const root = document.getElementById('app');
const version = document.querySelector('meta[name="unara-design-version"]')?.content?.trim();
if (root && valid.test(version) && !isActivationCallback(location.hash)) watch(root, version);
