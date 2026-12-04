const FIRMS = Object.freeze({
  vision_accounts: ['Vision Accounts', '#177747'],
  legalkey: ['LegalKey', '#274bc8'],
  northreach: ['Northreach', '#87664e'],
  amplify: ['Amplify', '#3e4448'],
  umber: ['UMBER', '#a55339'],
  smartketing: ['Smartketing', '#956f25'],
  casa_norte: ['Casa Norte', '#49776a'],
});

function month(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  return Number(value);
}

/** Pure model; getProgress(service) returns completed and applicable total counts. */
export function timelineRows(services, getProgress) {
  if (!Array.isArray(services) || typeof getProgress !== 'function') {
    throw new TypeError('Faltan los servicios o el cálculo de avance.');
  }
  const rows = services.map(service => {
    const start = month(service.start_month), end = month(service.end_month);
    const hasWindow = Number.isFinite(start) && Number.isFinite(end)
      && start >= 0 && end >= start && end <= 36;
    const counts = getProgress(service) || {};
    const valid = Number.isInteger(counts.total) && counts.total >= 0
      && Number.isInteger(counts.completed) && counts.completed >= 0
      && counts.completed <= counts.total;
    const total = valid ? counts.total : null;
    const completed = valid ? counts.completed : null;
    const percent = total > 0 ? Math.round(completed * 100 / total) : null;
    const firmKey = String(service.firm_key || ''), firm = FIRMS[firmKey];
    return {
      service, firmKey, firmName: firm?.[0] || firmKey || 'Servicio',
      color: firm?.[1] || '#173b46', hasWindow,
      startMonth: hasWindow ? start : null, endMonth: hasWindow ? end : null,
      completed, total, percent,
    };
  });
  const horizon = Math.min(36, Math.max(12,
    ...rows.filter(row => row.hasWindow).map(row => Math.ceil(row.endMonth))));
  return { horizon, months: Array.from({ length: horizon + 1 }, (_, index) => index), rows };
}

/** Both callbacks receive the original service object. No data is changed here. */
export function renderTimeline({ document, services, getProgress, onSelectService,
  heading = 'Cronograma por meses', scopeNote = '' }) {
  if (!document?.createElement) throw new TypeError('Falta el documento del portal.');
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const model = timelineRows(services, getProgress);
  const section = make('section', 'card timeline-section');
  section.style.minWidth = '0';
  section.append(make('h2', '', heading), make('p', 'muted',
    'Los meses indican el plazo previsto. El relleno muestra tareas completadas sobre tareas aplicables; no mide avance físico.'));
  if (scopeNote) section.append(make('p', 'muted', scopeNote));
  const scroll = make('div', 'timeline');
  scroll.tabIndex = 0;
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', heading + '; desplazamiento horizontal');
  scroll.style.overflowX = 'auto';
  scroll.style.maxWidth = '100%';
  section.append(scroll);
  if (!model.rows.length) {
    scroll.append(make('p', 'muted', 'Todavía no hay procesos para mostrar en el cronograma.'));
    return section;
  }
  const table = make('div', 'timeline-grid');
  table.setAttribute('role', 'table');
  table.setAttribute('aria-label', heading);
  scroll.append(table);
  const rowNode = () => {
    const node = make('div', 'timeline-row');
    node.setAttribute('role', 'row');
    node.style.gridTemplateColumns = `180px minmax(${model.horizon * 48}px,1fr) 112px`;
    return node;
  };
  const cell = (tag, className, text, role = 'cell') => {
    const node = make(tag, className, text);
    node.setAttribute('role', role);
    return node;
  };
  const header = rowNode(), months = cell('div', 'months', undefined, 'columnheader');
  months.setAttribute('aria-label', 'Meses desde el inicio');
  months.style.display = 'flex';
  months.style.justifyContent = 'space-between';
  for (const index of model.months) months.append(make('span', '', 'M' + index));
  header.append(cell('span', '', 'Servicio', 'columnheader'), months,
    cell('span', '', 'Avance', 'columnheader'));
  table.append(header);
  for (const row of model.rows) {
    const line = rowNode();
    line.dataset.firm = row.firmKey;
    line.style.setProperty('--firm-color', row.color);
    const serviceCell = cell('div', 'timeline-service');
    const label = typeof onSelectService === 'function'
      ? make('button', 'timeline-service-link', row.service.title || row.firmName)
      : make('span', '', row.service.title || row.firmName);
    if (typeof onSelectService === 'function') {
      label.type = 'button';
      label.setAttribute('aria-label', 'Abrir proceso: ' + (row.service.title || row.firmName+(row.service.projectTitle?' · '+row.service.projectTitle:'')));
      label.addEventListener('click', () => onSelectService(row.service));
    }
    serviceCell.append(label, make('small', 'muted', row.firmName+(row.service.projectTitle?' · '+row.service.projectTitle:'')));
    const track = cell('div', 'track');
    track.style.backgroundImage = 'linear-gradient(90deg,var(--line) 1px,transparent 1px)';
    track.style.backgroundSize = (100 / model.horizon) + '% 100%';
    const progressText = row.percent !== null
      ? row.percent + '% · ' + row.completed + '/' + row.total + ' completadas'
      : row.total === 0 ? 'Sin tareas aplicables' : 'Avance por definir';
    if (row.hasWindow) {
      track.setAttribute('aria-label', 'Mes ' + row.startMonth + ' a mes ' + row.endMonth + '; ' + progressText);
      const bar = make('div', 'bar'), fill = make('div', 'bar-fill');
      bar.setAttribute('aria-hidden', 'true');
      bar.title = 'M' + row.startMonth + '–M' + row.endMonth + ' · ' + progressText;
      bar.style.left = (row.startMonth / model.horizon * 100) + '%';
      bar.style.width = ((row.endMonth - row.startMonth) / model.horizon * 100) + '%';
      bar.style.minWidth = '2px';
      bar.style.borderColor = row.color;
      bar.style.backgroundColor = row.color + '22';
      if (row.startMonth === model.horizon && row.endMonth === row.startMonth) {
        bar.style.transform = 'translateX(-100%)';
      }
      fill.style.width = (row.percent ?? 0) + '%';
      fill.style.backgroundColor = row.color;
      bar.append(fill);
      track.append(bar);
    } else {
      track.append(make('span', 'muted', 'Plazo por definir'));
    }
    line.append(serviceCell, track, cell('span', 'timeline-progress', progressText));
    table.append(line);
  }
  return section;
}
