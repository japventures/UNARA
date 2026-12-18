/** Project files renderer. Only receives authorized DTOs; never fetches or opens URLs directly. */
export const PROJECT_FILE_COMPANIES = Object.freeze([
  { key: 'vision_accounts', name: 'Vision Accounts' },
  { key: 'legalkey', name: 'LegalKey' },
  { key: 'northreach', name: 'Northreach' },
  { key: 'amplify', name: 'Amplify' },
  { key: 'umber', name: 'Umber' },
  { key: 'smartketing', name: 'Smartketing' }
]);
const make = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
const button = (text, cls, action) => {
  const node = make('button', cls, text);
  node.type = 'button';
  if (action) node.addEventListener('click', event => { if (!node.disabled && node.isConnected) action(event); });
  return node;
};
const dateLabel = value => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
    : 'Fecha no registrada';
};
const fileIcon = file => {
  const name = String(file.name || '').toLowerCase();
  if (String(file.mimeType || '').startsWith('image/')) return 'IMG';
  if (file.mimeType === 'application/pdf' || name.endsWith('.pdf')) return 'PDF';
  if (/\.(docx|xlsx)$/.test(name)) return name.slice(-4).toUpperCase();
  if (/\.(xlsx?|csv)$/.test(name)) return 'XLS';
  if (/\.(docx?|odt)$/.test(name)) return 'DOC';
  return 'FILE';
};
/**
 * props: { project:{id,name}, companies:[{key|id,canRead,canUpload,canReceiveMoves}],
 * general:{canRead,canUpload,canReceiveMoves}, files:authorizedFileDTO[], actions:{onOpen,
 * onDownload,onUpload,onMove,onSetVisibility} }. All permissions default to false.
 * Mutations return {ok:true,file} or {ok:true,files}, with persisted camelCase DTOs.
 * onUpload always receives clientVisible:false. General has companyId:null.
 * Returns an HTMLElement with update(patch) and destroy(). CSS is loaded by the host.
 */
export function renderProjectFilesView(initial = {}) {
  let props = { ...initial };
  let files = Array.isArray(props.files) ? props.files.slice() : [];
  let selected = 'general';
  let query = '';
  let message = '';
  let messageError = false;
  let destroyed = false;
  let uploadBusy = false;
  const busy = new Set();
  const drafts = new Map();
  const root = make('section', 'pfv');
  root.setAttribute('aria-label', 'Archivos del proyecto');
  const projectId = () => props.project?.id;
  const actions = () => props.actions || {};
  const folders = () => {
    const records = Array.isArray(props.companies) ? props.companies : [];
    return [
      { ...(props.general || {}), key:'general', companyId:null, name:'Generales' },
      ...PROJECT_FILE_COMPANIES.map(company => {
        const grant = records.find(item => (item.key || item.id) === company.key) || {};
        return { ...grant, key:company.key, companyId:company.key, name:company.name };
      })
    ];
  };
  const authorizedFiles = () => {
    const ids = new Set();
    const readable = folders().filter(folder => folder.canRead === true);
    return files.filter(file => {
      if (!file || typeof file.id !== 'string' || !file.id || typeof projectId() !== 'string' || !projectId() || file.projectId !== projectId() || ids.has(file.id) || !Object.prototype.hasOwnProperty.call(file, 'companyId') || typeof file.clientVisible !== 'boolean') return false;
      if (!readable.some(folder => folder.companyId === (file.companyId ?? null))) return false;
      ids.add(file.id);
      return true;
    });
  };
  const replaceFile = file => {
    files = files.filter(existing => existing.id !== file.id).concat(file);
  };
  const notice = (text, error = false) => { message = text; messageError = error; };
  const validProof = file => Number.isSafeInteger(file?.revision) && file.revision >= 1 && typeof file.stateDigest === 'string' && /^[0-9a-f]{64}$/.test(file.stateDigest);
  const sameProof = (a, b) => validProof(a) && validProof(b) && a.revision === b.revision && a.stateDigest === b.stateDigest;
  const freshDraft = file => ({ visible:file.clientVisible === true, move:false, target:'', dirty:false, revision:file.revision, stateDigest:file.stateDigest, baseVisible:file.clientVisible === true, stale:!validProof(file) });
  const draftFor = file => {
    let draft = drafts.get(file.id);
    if (!draft) { draft = freshDraft(file); drafts.set(file.id, draft); }
    const edited = draft.visible !== draft.baseVisible || draft.move || draft.target !== '';
    if (!edited && !sameProof(draft, file)) { draft = freshDraft(file); drafts.set(file.id, draft); }
    draft.dirty = draft.visible !== draft.baseVisible;
    draft.stale = !sameProof(draft, file);
    return draft;
  };
  const expected = file => ({ expectedRevision:file.revision, expectedDigest:file.stateDigest });
  async function run(file, label, invoke, confirm, capability) {
    const fresh = authorizedFiles().find(item => item.id === file.id);
    if (!root.isConnected || !fresh || fresh[capability] !== true || busy.has(file.id) || destroyed) return;
    if (!sameProof(file, fresh)) { notice('El archivo cambió. Actualiza y revisa el borrador antes de guardar.', true); draw(); return; }
    const requestedProject = projectId();
    busy.add(file.id);
    notice(label);
    draw();
    try {
      const result = await invoke();
      if (destroyed || projectId() !== requestedProject) return;
      if (!result || result.ok !== true) throw new Error('Unconfirmed');
      if (confirm) confirm(result);
      notice('Operación confirmada.');
    } catch {
      if (!destroyed && projectId() === requestedProject) notice('No se pudo confirmar la operación. Revisa el estado e inténtalo de nuevo.', true);
    } finally {
      busy.delete(file.id);
      if (!destroyed) draw();
    }
  }
  async function upload(folder, selectedFiles) {
    const currentFolder = folders().find(item => item.companyId === folder.companyId);
    if (destroyed || uploadBusy || !selectedFiles.length || currentFolder?.canRead !== true || currentFolder?.canUpload !== true || typeof actions().onUpload !== 'function') return;
    const requestedProject = projectId();
    uploadBusy = true;
    notice('Guardando archivos como Solo equipo…');
    draw();
    try {
      const result = await actions().onUpload({ projectId:requestedProject, companyId:folder.companyId, files:selectedFiles, clientVisible:false });
      if (destroyed || projectId() !== requestedProject) return;
      if (result?.ok !== true || !Array.isArray(result.files) || result.files.length !== selectedFiles.length || new Set(result.files.map(file => file.id)).size !== result.files.length || result.files.some(file => !file.id || file.projectId !== requestedProject || (file.companyId ?? null) !== folder.companyId || file.clientVisible !== false)) throw new Error('Unconfirmed');
      result.files.forEach(replaceFile);
      notice('Archivos guardados. Visibilidad: Solo equipo.');
    } catch {
      if (!destroyed && projectId() === requestedProject) notice('No se pudo confirmar la carga completa. Revisa los archivos antes de volver a cargarlos.', true);
    } finally {
      uploadBusy = false;
      if (!destroyed) draw();
    }
  }
  function renderFile(file) {
    const row = make('article', 'pfv-file');
    row.setAttribute('aria-label', String(file.name || 'Archivo sin nombre'));
    const isBusy = busy.has(file.id);
    const draft = draftFor(file);
    const identity = make('div', 'pfv-file-identity');
    const icon = make('span', 'pfv-file-icon', fileIcon(file));
    icon.setAttribute('aria-hidden', 'true');
    const title = make('div', 'pfv-file-title');
    title.append(make('strong', 'pfv-file-name', file.name || 'Archivo sin nombre'));
    identity.append(icon, title);
    const added = make('div', 'pfv-file-added');
    added.append(make('span', 'pfv-mobile-label', 'Agregado'), make('span', '', dateLabel(file.createdAt)), make('small', '', file.addedByDisplayName || 'Sin registro de autor'));
    const visibility = make('div', 'pfv-visibility');
    const shared = file.clientVisible === true;
    visibility.append(make('span', 'pfv-share-state' + (shared ? ' is-shared' : ''), shared ? 'Visible para el cliente' : 'Solo equipo'));
    {
      const canSetVisibility = file.canSetVisibility === true && typeof actions().onSetVisibility === 'function';
      const label = make('label', 'pfv-share-control');
      const input = make('input');
      input.type = 'checkbox';
      input.checked = draft.visible;
      input.disabled = isBusy || !canSetVisibility || draft.stale;
      input.dataset.pfvFocus = file.id + ':visibility';
      input.addEventListener('change', () => { if (input.disabled || !input.isConnected) return; draft.visible = input.checked; draft.dirty = draft.visible !== draft.baseVisible; draw(); });
      label.append(input, make('span', '', 'Visible para el cliente'));
      const save = button(isBusy ? 'Guardando…' : 'Guardar visibilidad', 'pfv-btn pfv-btn-small', () => {
        const desired = draft.visible;
        void run(file, 'Guardando visibilidad…', () => actions().onSetVisibility({ projectId:projectId(), fileId:file.id, clientVisible:desired, ...expected(draft) }), result => {
          const confirmed = result.file;
          if (!confirmed || confirmed.id !== file.id || confirmed.projectId !== projectId() || confirmed.clientVisible !== desired || (confirmed.companyId ?? null) !== (file.companyId ?? null) || !validProof(confirmed) || confirmed.revision !== draft.revision + 1) throw new Error('Unconfirmed visibility');
          replaceFile(confirmed);
          drafts.delete(file.id);
        }, 'canSetVisibility');
      });
      save.dataset.pfvFocus = file.id + ':save';
      save.disabled = isBusy || !canSetVisibility || draft.stale || draft.visible === shared;
      visibility.append(label);
      if (draft.dirty) visibility.append(make('small', 'pfv-unsaved', 'Cambio sin guardar'));
      if (draft.stale) { const warning=make('small','pfv-unsaved','El archivo cambió. Conservamos tu borrador anterior; descártalo para usar la versión actual.');warning.setAttribute('role','alert');const discard=button('Descartar cambios locales','pfv-btn pfv-btn-small',()=>{drafts.delete(file.id);draw();});discard.disabled=isBusy;discard.dataset.pfvFocus=file.id+':discard';visibility.append(warning,discard); }
      visibility.append(save);
    }
    const controls = make('div', 'pfv-file-actions');
    const open = button('Abrir', 'pfv-btn pfv-btn-small', () => void run(file, 'Abriendo archivo…', () => actions().onOpen({ projectId:projectId(), fileId:file.id, ...expected(file) }), null, 'canOpen'));
    open.dataset.pfvFocus = file.id + ':open';
    open.disabled = isBusy || !validProof(file) || file.canOpen !== true || typeof actions().onOpen !== 'function';
    open.title = open.disabled ? 'Abrir no disponible con este acceso' : 'Abrir archivo';
    const download = button('Descargar', 'pfv-btn pfv-btn-small', () => void run(file, 'Preparando descarga…', () => actions().onDownload({ projectId:projectId(), fileId:file.id, ...expected(file) }), null, 'canDownload'));
    download.dataset.pfvFocus = file.id + ':download';
    download.disabled = isBusy || !validProof(file) || file.canDownload !== true || typeof actions().onDownload !== 'function';
    download.title = download.disabled ? 'Descargar no disponible con este acceso' : 'Descargar archivo';
    controls.append(open, download);
    const targets = folders().filter(folder => folder.canRead === true && (folder.canReceiveMoves === true || folder.canUpload === true) && folder.companyId !== (file.companyId ?? null));
    {
      const canMove = file.canMove === true && typeof actions().onMove === 'function';
      const move = button(draft.move ? 'Cancelar movimiento' : 'Mover…', 'pfv-btn pfv-btn-small', () => { draft.move = !draft.move; if (!draft.move) draft.target=''; draw(); });
      move.dataset.pfvFocus = file.id + ':move';
      move.disabled = isBusy || !canMove || draft.stale || !targets.length;
      controls.append(move);
      if (canMove && draft.move && targets.length) {
        const box = make('div', 'pfv-move');
        const select = make('select', 'pfv-select');
        select.setAttribute('aria-label', 'Carpeta de destino para ' + (file.name || 'archivo'));
        select.dataset.pfvFocus = file.id + ':target';
        select.append(new Option('Selecciona carpeta', ''));
        targets.forEach(folder => select.append(new Option(folder.name, folder.key)));
        select.value = draft.target;
        select.disabled = isBusy || draft.stale;
        select.addEventListener('change', () => { if(select.disabled || !select.isConnected)return;draft.target = select.value; draw(); });
        const confirm = button(isBusy ? 'Moviendo…' : 'Confirmar movimiento', 'pfv-btn pfv-btn-small', () => {
          const target = targets.find(folder => folder.key === draft.target);
          if (!target) return;
          const previousVisibility = file.clientVisible === true;
          void run(file, 'Moviendo archivo…', () => {
            const currentTarget = folders().find(folder => folder.key === target.key && folder.canRead === true && (folder.canReceiveMoves === true || folder.canUpload === true));
            if (!currentTarget) throw new Error('Unavailable folder');
            return actions().onMove({ projectId:projectId(), fileId:file.id, companyId:currentTarget.companyId, ...expected(draft) });
          }, result => {
            const confirmed = result.file;
            if (!confirmed || confirmed.id !== file.id || confirmed.projectId !== projectId() || (confirmed.companyId ?? null) !== target.companyId || confirmed.clientVisible !== previousVisibility || !validProof(confirmed) || confirmed.revision !== draft.revision + 1) throw new Error('Unconfirmed move');
            replaceFile(confirmed);
            drafts.delete(file.id);
          }, 'canMove');
        });
        confirm.dataset.pfvFocus = file.id + ':confirm';
        confirm.disabled = isBusy || draft.stale || !targets.some(folder => folder.key === draft.target);
        box.append(select, make('small', '', 'Mover conserva la visibilidad actual.'), confirm);
        controls.append(box);
      }
    }
    row.append(identity, added, visibility, controls);
    return row;
  }
  function draw() {
    if (destroyed) return;
    const active = document.activeElement;
    const focused = root.contains(active) ? active.dataset.pfvFocus : null;
    const caret = focused === 'search' ? active.selectionStart : null;
    root.replaceChildren();
    root.setAttribute('aria-busy', String(uploadBusy || busy.size > 0));
    const header = make('header', 'pfv-header');
    const intro = make('div');
    intro.append(make('span', 'pfv-eyebrow', props.project?.name || 'Proyecto'), make('h2', '', 'Archivos'));
    header.append(intro, make('p', 'pfv-intro', 'Organiza los archivos por carpeta y decide qué puede ver el cliente.'));
    root.append(header);
    const folderList = folders();
    if (!folderList.some(folder => folder.key === selected && folder.canRead === true)) {
      const nextFolder = folderList.find(folder => folder.canRead === true);
      if (nextFolder) selected = nextFolder.key;
      query = '';
    }
    const visibleFiles = authorizedFiles();
    const grid = make('nav', 'pfv-folders');
    grid.setAttribute('aria-label', 'Carpetas del proyecto');
    folderList.forEach(folder => {
      const readable = folder.canRead === true;
      const card = button('', 'pfv-folder' + (selected === folder.key ? ' is-selected' : ''), () => { selected = folder.key; query = ''; notice(''); draw(); });
      card.dataset.pfvFocus = 'folder:' + folder.key;
      card.disabled = !readable;
      card.setAttribute('aria-pressed', String(selected === folder.key));
      card.title = readable ? 'Abrir carpeta ' + folder.name : 'Sin acceso a esta carpeta';
      const symbol = make('span', 'pfv-folder-icon');
      symbol.setAttribute('aria-hidden', 'true');
      const label = make('span', 'pfv-folder-label');
      label.append(make('strong', '', folder.name));
      if (readable) {
        const count = visibleFiles.filter(file => (file.companyId ?? null) === folder.companyId).length;
        label.append(make('small', '', count === 1 ? '1 archivo' : count + ' archivos'));
      } else label.append(make('small', '', 'Sin acceso'));
      card.append(symbol, label);
      grid.append(card);
    });
    root.append(grid);
    const status = make('p', 'pfv-status' + (messageError ? ' is-error' : ''), message);
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    root.append(status);
    const current = folderList.find(folder => folder.key === selected) || folderList[0];
    const panel = make('section', 'pfv-panel');
    panel.setAttribute('aria-label', 'Carpeta ' + current.name);
    const bar = make('div', 'pfv-panel-bar');
    const heading = make('div');
    heading.append(make('span', 'pfv-breadcrumb', 'Archivos /'), make('h3', '', current.name));
    const input = make('input', 'pfv-file-input');
    input.type = 'file';
    input.accept = '.pdf,.png,.jpg,.jpeg,.docx,.xlsx';
    input.multiple = true;
    input.tabIndex = -1;
    input.setAttribute('aria-label', 'Seleccionar archivos para subir');
    input.disabled = current.canRead !== true || current.canUpload !== true || uploadBusy || typeof actions().onUpload !== 'function';
    input.addEventListener('change', () => { if (!input.disabled && input.isConnected) void upload(current, Array.from(input.files || [])); });
    const add = button(uploadBusy ? 'Subiendo…' : '+ Subir archivos', 'pfv-btn pfv-btn-primary', () => input.click());
    add.dataset.pfvFocus = 'upload';
    add.disabled = input.disabled;
    add.title = add.disabled ? 'Carga no disponible con este acceso' : 'Los archivos nuevos se guardan como Solo equipo';
    bar.append(heading, add, input);
    panel.append(bar);
    if (current.canRead !== true) {
      panel.append(make('div', 'pfv-empty pfv-locked', 'No tienes acceso a los archivos de esta carpeta.'));
    } else {
      const search = make('input', 'pfv-select');
      search.type = 'text';
      search.placeholder = 'Buscar archivo por nombre';
      search.setAttribute('aria-label', 'Buscar archivo en ' + current.name);
      search.dataset.pfvFocus = 'search';
      search.value = query;
      search.style.margin = '12px 20px';
      search.style.width = 'min(420px, calc(100% - 40px))';
      search.addEventListener('input', () => { query = search.value; draw(); });
      panel.append(search);
      const normalize = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');
      const matches = normalize(query.trim());
      const contents = visibleFiles.filter(file => (file.companyId ?? null) === current.companyId && normalize(file.name).includes(matches)).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'es'));
      if (!contents.length) panel.append(make('div', 'pfv-empty', matches ? 'No hay archivos que coincidan con la búsqueda.' : 'Esta carpeta todavía no tiene archivos.'));
      else {
        const labels = make('div', 'pfv-columns');
        labels.setAttribute('aria-hidden', 'true');
        ['Archivo', 'Agregado por', 'Visibilidad', 'Acciones'].forEach(text => labels.append(make('span', '', text)));
        panel.append(labels);
        contents.forEach(file => panel.append(renderFile(file)));
      }
    }
    panel.append(make('p', 'pfv-footnote', 'Los archivos nuevos son Solo equipo. Mover un archivo no cambia su visibilidad.'));
    root.append(panel);
    if (focused) {
      const target = Array.from(root.querySelectorAll('[data-pfv-focus]')).find(node => node.dataset.pfvFocus === focused);
      if (target && !target.disabled) {
        target.focus({ preventScroll:true });
        if (focused === 'search' && caret !== null) target.setSelectionRange(caret, caret);
      }
    }
  }
  root.update = (patch = {}) => {
    const previousProject = projectId();
    props = { ...props, ...patch };
    if (Object.prototype.hasOwnProperty.call(patch, 'files')) files = Array.isArray(patch.files) ? patch.files.slice() : [];
    if (projectId() !== previousProject) { selected = 'general'; query = ''; drafts.clear(); notice(''); }
    draw();
  };
  root.acknowledge = ({fileId,expectedRevision,expectedDigest}={}) => { const draft=drafts.get(fileId);if(draft&&draft.revision===expectedRevision&&draft.stateDigest===expectedDigest){drafts.delete(fileId);draw();return true;}return false; };
  root.destroy = () => { destroyed = true; drafts.clear(); busy.clear(); root.replaceChildren(); };
  draw();
  return root;
}
