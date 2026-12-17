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
  // Protect only edits, never collect field values or serialize credentials.
  const unsaved=()=>!!root.querySelector('form[data-uf-edited], [data-uf-dirty="true"]');
  const activeWrite=()=>!!root.querySelector('[aria-busy="true"]');
  window.addEventListener('beforeunload',event=>{
    if(!unsaved())return;
    event.preventDefault();event.returnValue=true;
  });
  root.addEventListener('click',event=>{
    const nav=event.target.closest?.('.unara-rail-nav button,.unara-company-slot button,.unara-settings-sidebar button,.unara-rail-brand,.unara-rail-signout,.unara-account-panel button,.unara-shell-context-row button,.uf-quick,.unara-create-button');
    if(!nav||nav.disabled||!unsaved())return;
    if(!window.confirm('Tienes cambios sin guardar. ¿Quieres salir de esta vista de todos modos?')){
      event.preventDefault();event.stopImmediatePropagation();
    }
  },true);
  let timer=null;
  const safeHome=()=>!document.hidden&&!edited&&!activeWrite()&&!unsaved()&&!location.hash&&
    root.querySelector('.unara-admin-home[data-home-tab="overview"]')&&
    !root.querySelector('form,dialog[open],[role="dialog"]:not([hidden]),input[type=file],[contenteditable=true]');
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
    clearTimeout(timer);
    if(safeHome()){
      message.textContent='UNARA v'+offered+' se actualizará en 60 segundos';
      const held=link;
      timer=setTimeout(()=>{
        if(link!==held||!held.isConnected)return;
        if(safeHome())location.replace(held.href);
        else message.textContent='UNARA v'+offered+' disponible';
      },60000);
    }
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
    if(event.target.matches?.('input[type=search],.uf-find input'))return;
    const form=event.target.closest?.('form');
    if(form&&!form.closest('.auth')&&!event.target.matches?.('input[type=password]'))form.dataset.ufEdited='true';
    edited = true;
    protectWork();
  }
  for (const type of ['input', 'change', 'drop']) document.addEventListener(type, changed, true);
  const resume = () => { render(); void check(); };
  // The portal replaces the shell on sign-in, sign-out and changes of context.
  new MutationObserver(() => {
    // Keep the edit signal through temporary shell replacement or revalidation.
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
