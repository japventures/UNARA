import {FIRMS, STATUSES, progress, projectTasks, serviceTasks, nextTask} from './model.mjs';

const pending = task => !['completed', 'not_applicable'].includes(task.status);
const ordered = tasks => [...tasks].sort((a,b) => (a.due_on || '9999-12-31').localeCompare(b.due_on || '9999-12-31') || (a.position || 0) - (b.position || 0));
const progressText = result => result.percent === null ? 'Sin tareas aplicables' : `${result.percent}% · ${result.completed}/${result.total} completadas`;
const dateText = task => task.due_on || 'Sin fecha';
const ownerText = task => task.assignee_label || 'Sin responsable';

export function buildClientOverview(data, nowDate = new Date().toISOString().slice(0,10)) {
  const shares = new Map((data.taskShares || []).map(s => [s.task_id, s]));
  const describe = task => ({...task, requiresClientAction: shares.get(task.id)?.requires_client_action === true, overdue: Boolean(task.due_on && task.due_on < nowDate && pending(task))});
  const projects = data.projects.map(project => {
    const tasks = projectTasks(data, project.id).map(describe);
    const services = data.services.filter(s => s.project_id === project.id && s.active).map(service => {
      const ownTasks = serviceTasks(data, service.id).map(describe);
      const result = progress(ownTasks);
      return {...service, progress: result, completed: result.total > 0 && result.completed === result.total};
    });
    const clientTasks = ordered(tasks.filter(t => t.requiresClientAction && pending(t)));
    return {...project, services, tasks, progress: progress(tasks), next: nextTask(tasks), clientTasks,
      completedServices: services.filter(s => s.completed).length,
      documents: (data.documents || []).filter(d => d.project_id === project.id)};
  });
  return {projects, activeServices: projects.reduce((n,p) => n+p.services.length,0), clientTasks: ordered(projects.flatMap(p => p.clientTasks)), nowDate};
}

/** Renders only the already-authorized client snapshot. It performs no data or Auth requests. */
export function renderClientView({root, data, view = {}, onNavigate, onRefresh, onSignOut, onDownload, downloadState = {}, nowDate}) {
  const doc = root.ownerDocument;
  const el = (tag, props = {}, ...children) => {
    const node = doc.createElement(tag);
    for (const [name,value] of Object.entries(props)) {
      if (name === 'text') node.textContent = value;
      else if (name === 'class') node.className = value;
      else node.setAttribute(name, String(value));
    }
    for (const child of children.flat()) if (child != null) node.append(typeof child === 'string' ? doc.createTextNode(child) : child);
    return node;
  };
  const button = (label, action, secondary = true) => {
    const node = el('button', {type:'button', text:label, class:secondary?'secondary':''});
    node.addEventListener('click', action);
    return node;
  };
  const notice = (text, error = false) => el('p', {class:'notice'+(error?' error':''), role:error?'alert':'status', text});
  const overview = buildClientOverview(data, nowDate);
  const selected = overview.projects.find(p => p.id === view.projectId);
  const go = (next = {}) => onNavigate({projectId:null, serviceId:null, section:'overview', ...next});
  root.replaceChildren(el('div', {class:'toolbar'}, el('div', {}, el('p', {class:'muted',text:'Tu inversión'}), el('h1', {text:selected?selected.title:'Mis expedientes'})), el('div', {class:'row'}, button('Actualizar', onRefresh), button('Cerrar sesión', onSignOut))));

  const taskRow = task => el('article', {class:'task'}, el('div', {}, el('strong', {text:task.title}), el('p', {class:'muted', text:`${dateText(task)} · ${ownerText(task)}`}), task.requiresClientAction?el('p', {text:'Requiere tu acción'}):null), el('div', {}, el('span', {text:STATUSES[task.status] || 'Estado por confirmar'}), task.overdue?el('p', {class:'error',text:'Fecha objetivo vencida'}):null));

  if (!selected) {
    if (!overview.projects.length) {root.append(notice('Aún no tienes expedientes asignados. Contacta a UNARA para revisar tu acceso.')); return;}
    root.append(el('section', {class:'card'}, el('h2', {text:'Tu resumen'}), el('p', {text:`${overview.projects.length} expedientes · ${overview.activeServices} servicios activos · ${overview.clientTasks.length} tareas requieren tu acción`})), el('p', {class:'muted',text:'Consulta las tareas y los documentos que UNARA ha compartido contigo.'}));
    const list = el('div', {class:'project-list'});
    for (const project of overview.projects) list.append(el('article', {class:'card'}, el('h2', {text:project.title}), el('p', {text:`${project.services.length} servicios activos · ${project.completedServices} con tareas completadas`}), el('p', {text:`${project.clientTasks.length} tareas requieren tu acción`}), project.clientTasks[0]?el('p', {text:`Siguiente: ${project.clientTasks[0].title} · ${dateText(project.clientTasks[0])}`}):el('p', {class:'muted',text:'Sin tareas pendientes de tu parte.'}), button('Abrir expediente', () => go({projectId:project.id}), false)));
    root.append(list); return;
  }

  root.append(button('Todos mis expedientes', () => go()));
  const tabs = el('nav', {class:'folders','aria-label':'Secciones del expediente'});
  const section = ['overview','stages','documents'].includes(view.section)?view.section:'overview';
  for (const [key,label] of [['overview','Resumen'],['stages','Etapas y tareas'],['documents','Documentos']]) {
    const tab = button(label, () => go({projectId:selected.id, serviceId:view.serviceId || null, section:key}));
    tab.setAttribute('aria-pressed', String(section === key)); tabs.append(tab);
  }
  root.append(tabs);
  if (section === 'overview') {
    root.append(el('section', {class:'card'}, el('h2', {text:'Lo que sigue'}), selected.clientTasks.length?el('p', {text:`${selected.clientTasks.length} tareas requieren tu acción.`}):el('p', {text:'Por ahora no hay tareas pendientes de tu parte.'}), ...selected.clientTasks.slice(0,3).map(taskRow), selected.clientTasks.length>3?button('Ver todas las tareas',()=>go({projectId:selected.id, section:'stages'})):null));
    root.append(el('section', {class:'card'}, el('h2', {text:'Avance de las tareas compartidas'}), el('p', {text:progressText(selected.progress)}), el('p', {class:'muted',text:'El avance se calcula con las tareas completadas de esta vista. Las tareas marcadas «No aplica» quedan fuera del cálculo.'})));
    if (!selected.services.length) {root.append(notice('UNARA todavía no ha publicado servicios para este expediente.'));return;}
    const horizon = Math.min(36, Math.max(12,...selected.services.map(s => Math.ceil(Number(s.end_month)||0))));
    const timeline = el('section', {class:'card timeline', tabindex:'0', 'aria-label':'Cronograma por meses; puede desplazarse horizontalmente'}, el('h2', {text:'Cronograma por meses'}), el('p', {class:'muted',text:'Tramo previsto y avance de tareas compartidas. Sin plazo confirmado se muestra «Plazo por definir».'}));
    const columns = `180px minmax(${horizon*48}px,1fr) 80px`;
    const heading = el('div', {class:'timeline-row'}, el('span', {text:'Servicio'}), el('div', {class:'months'}, ...Array.from({length:horizon+1},(_,i)=>el('span',{text:'M'+i}))),el('span',{text:'Avance'})); heading.style.gridTemplateColumns = columns; timeline.append(heading);
    for (const service of selected.services) {
      const track = el('div', {class:'track'});
      const start = service.start_month === null?NaN:Number(service.start_month), end = service.end_month === null?NaN:Number(service.end_month);
      if (Number.isFinite(start) && Number.isFinite(end) && start>=0 && end>=start) {
        const bar = el('div',{class:'bar', 'aria-label':`${service.title}: ${progressText(service.progress)}`});bar.style.left=(Math.min(start,horizon)/horizon*100)+'%';bar.style.width=(Math.max(0,Math.min(end,horizon)-Math.min(start,horizon))/horizon*100)+'%';
        const fill=el('div',{class:'bar-fill'});fill.style.width=(service.progress.percent??0)+'%';bar.append(fill);track.append(bar);
      } else track.append(el('span',{class:'muted',text:'Plazo por definir'}));
      const row=el('div',{class:'timeline-row'},el('span',{text:service.title}),track,el('span',{text:service.progress.percent===null?'—':service.progress.percent+'%'}));row.style.gridTemplateColumns=columns;timeline.append(row);
    }
    root.append(timeline);return;
  }

  if (section === 'documents') {
    const box=el('section',{class:'card'},el('h2',{text:'Documentos compartidos'}));
    if (!selected.documents.length) box.append(notice('Todavía no hay documentos compartidos para este expediente.'));
    for (const document of selected.documents) {
      const state=downloadState[document.id]||{}, busy=state.status==='opening';
      const open=button(busy?'Preparando documento…':'Descargar documento',()=>onDownload(document),false);open.disabled=busy;
      box.append(el('article',{class:'task'},el('div',{},el('strong',{text:document.title}),el('p',{class:'muted',text:document.file_name})),open));
      if(state.status==='error')box.append(notice('No se pudo descargar el documento. Vuelve a intentarlo o contacta a UNARA.',true));
      if(state.status==='ready')box.append(notice('Documento preparado para descargar.'));
    }
    root.append(box);return;
  }

  const folders=el('nav',{class:'folders','aria-label':'Empresas y servicios'});
  const service=selected.services.find(s=>s.id===view.serviceId)||selected.services[0];
  for (const item of selected.services) {const b=button(`${FIRMS[item.firm_key]||'UNARA'} · ${item.title}`,()=>go({projectId:selected.id,serviceId:item.id,section:'stages'}));b.setAttribute('aria-pressed',String(service?.id===item.id));b.append(el('small',{text:progressText(item.progress)}));folders.append(b);}
  root.append(folders);
  if(!service){root.append(notice('UNARA todavía no ha publicado servicios para este expediente.'));return;}
  const box=el('section',{class:'card'},el('h2',{text:service.title}),el('p',{class:'muted',text:'Avance de tareas compartidas: '+progressText(service.progress)}));
  const stages=data.stages.filter(s=>s.service_id===service.id);
  if(!stages.length)box.append(notice('Las etapas de este servicio están pendientes de publicación.'));
  for(const stage of stages){box.append(el('h3',{text:stage.title}));const tasks=selected.tasks.filter(t=>t.stage_id===stage.id);if(!tasks.length)box.append(el('p',{class:'muted',text:'Sin tareas compartidas en esta etapa.'}));for(const task of tasks)box.append(taskRow(task));}
  root.append(box);
}
