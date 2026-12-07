import {FIRMS, STATUSES, progress, serviceTasks, nextTask} from './model.mjs';
import {renderTimeline} from '../1.3.0/timeline.mjs';
import {renderProjectOverview} from './client-project-overview.mjs';
import {createCompanyFolderMark} from '../1.5.14/company-folder-marks.mjs';

const pending = task => !['completed', 'not_applicable'].includes(task.status);
const ordered = tasks => [...tasks].sort((a,b) => (a.due_on || '9999-12-31').localeCompare(b.due_on || '9999-12-31') || (a.position || 0) - (b.position || 0));
const progressText = result => result.percent === null ? 'Sin tareas aplicables' : result.percent + '% · ' + result.completed + '/' + result.total + ' completadas';
const dateText = task => task.dependency_blocked === true ? 'Waiting for predecessor' : task.due_on || 'Sin fecha';
const ownerText = task => task.assignee_label || 'Por asignar';
const firmText = service => FIRMS[service.firm_key] || 'UNARA';

export function buildClientOverview(data, nowDate = new Date().toISOString().slice(0,10)) {
  const shares = new Map((data.taskShares || []).filter(s => s.active !== false).map(s => [s.task_id, s]));
  const projects = data.projects.map(project => {
    const documents = (data.documents || []).filter(d => d.project_id === project.id);
    const services = data.services.filter(s => s.project_id === project.id && s.active).map(service => {
      const tasks = serviceTasks(data, service.id).map(task => ({
        ...task, projectId:project.id, projectTitle:project.title, serviceId:service.id,
        serviceTitle:service.title, firmKey:service.firm_key,
        requiresClientAction:task.dependency_blocked !== true && shares.get(task.id)?.requires_client_action === true,
        overdue:Boolean(task.dependency_blocked !== true && task.due_on && task.due_on < nowDate && pending(task))
      }));
      const result = progress(tasks);
      return {...service, projectTitle:project.title, tasks, progress:result,
        completed:result.total > 0 && result.completed === result.total,
        clientTasks:ordered(tasks.filter(t => t.requiresClientAction && pending(t))),
        documents:documents.filter(d => d.service_id === service.id)};
    });
    const tasks = services.flatMap(s => s.tasks);
    return {...project, services, tasks, documents, progress:progress(tasks), next:nextTask(tasks),
      clientTasks:ordered(tasks.filter(t => t.requiresClientAction && pending(t))),
      activeServices:services.filter(s => !s.completed).length,
      completedServices:services.filter(s => s.completed).length};
  });
  const services = projects.flatMap(p => p.services);
  const companies = Object.entries(FIRMS).map(([key,label]) => {
    const own = services.filter(s => s.firm_key === key);
    return {key,label,services:own,activeServices:own.filter(s => !s.completed).length,
      completedServices:own.filter(s => s.completed).length,
      clientTasks:ordered(own.flatMap(s => s.clientTasks))};
  }).filter(c => c.services.length);
  return {projects,services,companies,progress:progress(services.flatMap(s=>s.tasks)),activeServices:services.filter(s => !s.completed).length,
    completedServices:services.filter(s => s.completed).length,
    clientTasks:ordered(projects.flatMap(p => p.clientTasks)),nowDate};
}

/** Only presents the already-authorized snapshot. No data, Auth or provider requests. */
export function renderClientView({root,data,view={},onNavigate,onRefresh,onSignOut,onDownload,downloadState={},nowDate,showSessionActions=true,projectOnly=false}) {
  const doc = root.ownerDocument;
  const el = (tag,props={},...children) => {
    const node = doc.createElement(tag);
    for (const [name,value] of Object.entries(props)) {
      if (name === 'text') node.textContent = value;
      else if (name === 'class') node.className = value;
      else node.setAttribute(name,String(value));
    }
    for (const child of children.flat()) if (child != null) node.append(typeof child === 'string' ? doc.createTextNode(child) : child);
    return node;
  };
  const button = (label,action,secondary=true) => {
    const node = el('button',{type:'button',text:label,class:secondary?'secondary':''});
    node.addEventListener('click',action); return node;
  };
  const notice = (text,error=false) => el('p',{class:'notice'+(error?' error':''),role:error?'alert':'status',text});
  const overview = buildClientOverview(data,nowDate);
  const selected = overview.projects.find(p => p.id === view.projectId);
  const service = selected?.services.find(s => s.id === view.serviceId);
  const visibleFirm=(key,items)=>Object.hasOwn(FIRMS,key)&&items.some(item=>item.firm_key===key)?key:null;
  const firm=visibleFirm(view.firmKey,selected?.services||overview.services);
  const go = (next={}) => onNavigate({projectId:null,serviceId:null,firmKey:null,section:'overview',...next});
  const location = {...view,firmKey:firm}; delete location.returnTo;
  const openService = item => go({projectId:item.project_id,serviceId:item.id,firmKey:item.firm_key,section:'stages',returnTo:location});
  const detailGo = (section,extra={}) => go({projectId:selected.id,serviceId:service.id,firmKey:service.firm_key,section,returnTo:view.returnTo,...extra});
  const scope = selected ? {projectId:selected.id} : {};
  const heading = service ? service.title : selected ? selected.title : 'Inicio';
  root.replaceChildren(el('div',{class:'toolbar'},el('div',{},
    el('p',{class:'muted',text:service?firmText(service):'Tu inversión'}),
    el('h1',{id:'client-page-title',tabindex:'-1',text:heading})),showSessionActions?el('div',{class:'row'},
    button('Actualizar',onRefresh),button('Cerrar sesión',onSignOut)):null));
  if (!overview.projects.length) {
    root.append(notice('Aún no tienes expedientes asignados. Contacta a UNARA para revisar tu acceso.')); return;
  }
  const tabs = (items,active,onSelect,label) => {
    const nav = el('nav',{class:label==='Navegación principal del portal'?'portal-nav':'section-tabs','aria-label':label});
    for (const [key,labelText] of items) {
      const b = button(labelText,()=>onSelect(key));
      b.setAttribute('aria-pressed',String(active === key)); nav.append(b);
    }
    return nav;
  };
  if(!projectOnly)root.append(tabs([['overview','Inicio'],['billing','Billing'],['actions','To Do'],['files','Files'],['timeline','Gantt']],
    selected?'':(view.section||'overview'),key=>go({section:key}),'Navegación principal del portal'));
  const taskRow = (task,navigate=false) => {
    const row = el('article',{class:'task'},el('div',{},
      el('strong',{text:task.title}),
      navigate?el('p',{class:'muted',text:(FIRMS[task.firmKey]||'UNARA')+' · '+task.projectTitle}):null,
      el('p',{class:'muted',text:dateText(task)+' · '+ownerText(task)}),
      task.requiresClientAction?el('p',{text:'Requiere tu acción'}):null),
      el('div',{},el('span',{text:task.dependency_blocked===true?'Waiting for predecessor':STATUSES[task.status]||'Estado por confirmar'}),
        task.overdue?el('p',{class:'error',text:'Fecha objetivo vencida'}):null));
    if (navigate) {
      const b=button('Ver proceso',()=>go({projectId:task.projectId,serviceId:task.serviceId,firmKey:task.firmKey,section:'stages',returnTo:location}));
      b.setAttribute('data-task-id',task.id); row.append(b);
    }
    return row;
  };
  const actionBox = (tasks,preview=false) => {
    const box=el('section',{class:'card'},el('h2',{text:'Pendientes contigo'}));
    if (!tasks.length) box.append(el('p',{text:'Por ahora no hay tareas pendientes de tu parte.'}));
    for (const task of (preview?tasks.slice(0,3):tasks)) box.append(taskRow(task,true));
    if (preview && tasks.length>3) box.append(button('Ver todos los pendientes ('+tasks.length+')',()=>go({...scope,section:'actions'})));
    return box;
  };
  const summary = source => {
    const grid=el('div',{class:'metric-grid'});
    for (const [label,count,section,filter] of [
      ['Procesos activos',source.activeServices,'services','active'],
      ['Procesos completados',source.completedServices,'services','completed'],
      ['Pendientes contigo',source.clientTasks.length,'actions',null]
    ]) {
      const b=button(label,()=>go({...scope,section,serviceFilter:filter}));
      b.className='summary-card client-metric';
      b.replaceChildren(el('span',{class:'metric-label',text:label}),el('strong',{class:'metric-value',text:String(count)})); grid.append(b);
    }
    const box=el('div',{},grid);if(source.progress){const p=source.progress;const bar=el('progress',{max:100,value:p.percent??0,'aria-label':'Avance de tareas compartidas'});box.append(el('p',{class:'muted',text:'Avance por tareas compartidas: '+progressText(p)}));if(p.percent!==null)box.append(bar);}return box;
  };
  const serviceCards = (items,filter='all') => {
    const list=el('div',{class:'project-list'});
    const shown=items.filter(s=>filter==='completed'?s.completed:filter==='active'?!s.completed:true);
    for (const item of shown) {
      const b=button('Ver proceso',()=>openService(item),false); b.setAttribute('data-service-id',item.id);
      list.append(el('article',{class:'card'},
        el('p',{class:'muted',text:firmText(item)}),el('h3',{text:item.title}),
        !selected?el('p',{class:'muted',text:item.projectTitle}):null,
        el('p',{text:item.completed?'Tareas compartidas completadas':'Proceso activo'}),
        el('p',{text:progressText(item.progress)}),
        el('p',{class:'muted',text:item.clientTasks.length?item.clientTasks.length+' pendientes contigo':'Sin pendientes de tu parte.'}),b));
    }
    if (!shown.length) list.append(notice(filter==='completed'?'Todavía no hay procesos con todas sus tareas compartidas completadas.':'No hay procesos en esta sección.'));
    return list;
  };
  const navigateFirm=(key,status='all')=>go({...scope,section:selected||!key?'services':'company',firmKey:key,serviceFilter:status});
  const companyFolderNav = (items,firmKey,filter='all') => {
    const activeFirm=visibleFirm(firmKey,items),firms=Object.entries(FIRMS).filter(([key])=>items.some(item=>item.firm_key===key));
    const folders=el('nav',{class:'ps-folders client-service-folders','aria-label':selected?'Empresas del expediente':'Empresas de tus expedientes'});
    for(const [key,label]of [['all','Todos'],...firms]){
      const chosen=key==='all'?activeFirm===null:activeFirm===key;
      const folder=button(label,()=>navigateFirm(key==='all'?null:key,filter));folder.className='ps-folder';
      folder.setAttribute('data-company',key);folder.setAttribute('aria-pressed',String(chosen));folder.setAttribute('aria-label',label);folder.title=label;
      const mark=key==='all'?null:createCompanyFolderMark(doc,key);
      if(mark){folder.replaceChildren(mark);if(key!=='umber')folder.append(el('span',{text:label}));}
      folders.append(folder);
    }
    return folders;
  };
  const serviceList = (items,firmKey=null) => {
    const filter=['active','completed','all'].includes(view.serviceFilter)?view.serviceFilter:'active',activeFirm=visibleFirm(firmKey,items);
    root.append(el('h2',{text:activeFirm?FIRMS[activeFirm]:'Mis procesos'}),companyFolderNav(items,activeFirm,filter),
      tabs([['active','Activos'],['completed','Completados'],['all','Todos']],filter,
        key=>navigateFirm(activeFirm,key),'Estado de los procesos'),
      el('p',{class:'muted',text:'Completado significa que se terminaron todas las tareas aplicables compartidas contigo; no indica un cierre contractual.'}),
      serviceCards(activeFirm?items.filter(item=>item.firm_key===activeFirm):items,filter));
  };
  const documentsBox = (documents,serviceScope=false) => {
    const box=el('section',{class:'card'},el('h2',{text:'Documentos compartidos'}));
    if (!documents.length) box.append(notice(serviceScope?'Todavía no hay documentos compartidos en este proceso.':'Todavía no hay documentos compartidos para este expediente.'));
    for (const document of documents) {
      const state=downloadState[document.id]||{},busy=state.status==='opening';
      const open=button(busy?'Preparando documento…':'Descargar documento',()=>onDownload(document),false); open.disabled=busy;
      box.append(el('article',{class:'task'},el('div',{},el('strong',{text:document.title}),el('p',{class:'muted',text:document.file_name})),open));
      if (state.status==='error') box.append(notice('No se pudo descargar el documento. Vuelve a intentarlo o contacta a UNARA.',true));
      if (state.status==='ready') box.append(notice('Documento preparado para descargar.'));
    }
    return box;
  };
  const timelineBox = items => renderTimeline({
    document:doc,services:items,getProgress:item=>item.progress,onSelectService:openService,
    scopeNote:'El relleno representa tareas compartidas completadas; el tramo muestra el plazo previsto, no el avance físico de obra.'
  });

  if (!selected) {
    const section=['overview','projects','services','company','actions','billing','files','timeline'].includes(view.section)?view.section:'overview';
    if (section!=='overview') root.append(button('Inicio',()=>go()));
    if (section==='billing') {
      root.append(el('section',{class:'card'},el('h2',{text:'Billing'}),notice('Aún no disponible'),
        el('p',{text:'Las facturas y los pagos todavía no se gestionan desde UNARA. Cuando se habiliten, podrás consultarlos aquí.'})));return;
    }
    if (section==='files') {
      root.append(el('h2',{text:'Files'}),el('p',{class:'muted',text:'Documentos que UNARA ha compartido contigo, agrupados por expediente.'}));
      if (!overview.projects.some(p=>p.documents.length)) {root.append(notice('Todavía no tienes documentos compartidos.'));return;}
      for (const project of overview.projects.filter(p=>p.documents.length)) {
        root.append(el('h3',{text:project.title}),documentsBox(project.documents),
          button('Ver expediente',()=>go({projectId:project.id,section:'documents'})));
      }
      return;
    }
    if (section==='timeline') {
      const filter=['active','pending','completed','all'].includes(view.serviceFilter)?view.serviceFilter:'all';
      root.append(el('h2',{text:'Gantt consolidado'}),
        tabs([['all','Todos'],['active','Activos'],['pending','Pendientes contigo'],['completed','Completados']],filter,
          key=>go({section:'timeline',serviceFilter:key}),'Procesos del Gantt'));
      const items=overview.services.filter(s=>filter==='active'?!s.completed:filter==='completed'?s.completed:filter==='pending'?s.clientTasks.length>0:true);
      root.append(timelineBox(items),el('p',{class:'muted',text:'Los procesos completados se identifican por sus tareas aplicables compartidas; no se incluyen expedientes archivados.'}));return;
    }
    if (section==='actions') {root.append(actionBox(overview.clientTasks));return;}
    if (section==='company'||section==='services') {
      serviceList(overview.services,firm);return;
    }
    if (section==='projects') {
      root.append(el('h2',{text:'Mis expedientes'}));
      const list=el('div',{class:'project-list'});
      for (const project of overview.projects) list.append(el('article',{class:'card'},
        el('h3',{text:project.title}),
        el('p',{text:project.activeServices+' procesos activos · '+project.completedServices+' completados'}),
        button('Abrir expediente',()=>go({projectId:project.id}),false)));
      root.append(list);return;
    }
    root.append(summary(overview),actionBox(overview.clientTasks,true),
      el('h2',{text:'Tus empresas'}),el('p',{class:'muted',text:'Entra a una empresa para consultar sus tareas y documentos.'}));
    const companies=el('div',{class:'company-grid'});
    for (const company of overview.companies) {
      const b=button(company.label,()=>{
        if (company.services.length===1) openService(company.services[0]);
        else go({section:'company',firmKey:company.key,serviceFilter:'all'});
      });
      b.className='company-card';b.setAttribute('data-company',company.key);b.setAttribute('data-firm',company.key);
      b.append(el('small',{text:company.activeServices+' activos · '+company.completedServices+' completados'}),
        el('small',{text:company.clientTasks.length+' pendientes contigo'}));companies.append(b);
    }
    if (!overview.companies.length) companies.append(notice('UNARA todavía no ha publicado procesos para tus expedientes.'));
    root.append(companies,button('Mis expedientes ('+overview.projects.length+')',()=>go({section:'projects'})),
      el('p',{class:'muted',text:'El resumen incluye únicamente los procesos y las tareas compartidas contigo.'}));return;
  }

  if(!projectOnly||service)root.append(el('nav',{class:'row','aria-label':'Ruta de navegación'},button(projectOnly?'Resumen del proyecto':'Inicio',()=>go()),
    service?button(selected.title,()=>go({projectId:selected.id})):null,
    service&&view.returnTo?button('Volver a la vista anterior',()=>go(view.returnTo)):null));
  const section=service?(['stages','documents','timeline','signatures'].includes(view.section)?view.section:'stages'):
    (['overview','actions','services','stages','timeline','documents'].includes(view.section)?view.section:'overview');
  if (service) {
    root.append(companyFolderNav(selected.services,service.firm_key),tabs([['stages','Tareas'],['documents','Documentos'],['timeline','Cronograma'],['signatures','Firmas']],section,
      key=>detailGo(key),'Secciones del proceso'));
  } else {
    root.append(tabs([['overview','Resumen'],['actions','Pendientes contigo'],['services','Empresas'],['timeline','Cronograma'],['documents','Documentos']],section==='stages'?'services':section,
      key=>go({projectId:selected.id,firmKey:key==='services'?firm:null,section:key}),'Secciones del expediente'));
  }
  if (section==='overview') {
    root.append(renderProjectOverview({document:doc,data,projectId:selected.id,role:'client',nowDate:overview.nowDate,downloadState,
      onService:openService,
      onTask:(task,scope)=>go({projectId:scope.projectId,serviceId:scope.serviceId,firmKey:selected.services.find(item=>item.id===scope.serviceId)?.firm_key??null,section:'stages',returnTo:location}),
      onDocuments:()=>go({projectId:selected.id,section:'documents'}),
      onTimeline:()=>go({projectId:selected.id,section:'timeline'}),
      onDocument:onDownload
    }));return;
  }
  if (section==='actions') {root.append(actionBox(selected.clientTasks));return;}
  if (section==='signatures') {
    root.append(el('section',{class:'card'},el('h2',{text:'Firmas'}),notice('Aún no disponible'),
      el('p',{text:'La firma electrónica todavía no está habilitada en este proceso. Aquí podrás consultar las solicitudes y los documentos firmados cuando esté disponible.'})));return;
  }
  if (section==='timeline') {root.append(timelineBox(service?[service]:selected.services));return;}
  if (section==='documents') {
    root.append(documentsBox(service?service.documents:selected.documents,Boolean(service)));
    if (service && selected.documents.some(d=>d.service_id==null))
      root.append(button('Ver documentos generales del expediente',()=>go({projectId:selected.id,section:'documents'})));
    return;
  }
  if (!service) {serviceList(selected.services,firm);return;}
  const filter=['pending','completed','all'].includes(view.taskFilter)?view.taskFilter:'pending';
  root.append(el('p',{class:'muted',text:'Avance de tareas compartidas: '+progressText(service.progress)}),
    tabs([['pending','Pendientes'],['completed','Completadas'],['all','Todas']],filter,
      key=>detailGo('stages',{taskFilter:key}),'Estado de las tareas'));
  const box=el('section',{class:'card'},el('h2',{text:'Etapas y tareas'}));
  const stages=data.stages.filter(s=>s.service_id===service.id).sort((a,b)=>a.position-b.position);
  let shown=0;
  for (const stage of stages) {
    const tasks=service.tasks.filter(t=>t.stage_id===stage.id).filter(t=>filter==='pending'?pending(t):filter==='completed'?t.status==='completed':true);
    if (!tasks.length) continue;
    shown+=tasks.length; box.append(el('h3',{text:stage.title}));
    for (const task of tasks) box.append(taskRow(task));
  }
  if (!shown) box.append(notice(!stages.length?'Las etapas de este proceso están pendientes de publicación.':
    filter==='pending'?'No hay tareas compartidas pendientes en este proceso.':
    filter==='completed'?'Todavía no hay tareas compartidas completadas.':'Todavía no hay tareas compartidas en este proceso.'));
  root.append(box);
}
