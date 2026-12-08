import {FIRMS,STATUSES} from '../1.5.43/model.mjs';
import {createCompanyFolderMark} from '../1.5.7/company-folder-marks.mjs';
import {projectOverviewModel,overviewGanttRows} from './project-overview-model.mjs';

const text=value=>typeof value==='string'?value.trim():'';
const label=text,rows=value=>Array.isArray(value)?value:[];
const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim();
function factory(document){
 if(!document?.createElement)throw TypeError('Falta el documento de Overview.');
 return (tag,props={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:document.createTextNode(String(c)));return n;};
}
const dateText=value=>value?new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z')):'Sin fecha';
/** Consolidated presentation only. Every supplied dataset must already be
 * authorized by its reader. No fetch, Auth operation, or provider integration. */
export function renderProjectOverview({document,project=null,services=[],loadState={status:'loading'},busy=false,onRefresh,onChangeProject,details=null,allowedFirmKeys=null,nowDate,activeTab='summary',onTabChange,permissions={},panels={}}={}){
 const el=factory(document),status=loadState?.status||'loading',root=el('section',{class:'unara-project-overview po55','aria-label':'Overview del proyecto','aria-busy':busy||status==='loading'||status==='idle'?'true':'false'});
 const button=(title,fn,disabled=false)=>{const n=el('button',{type:'button',class:'po-button',text:title,disabled:busy||disabled||typeof fn!=='function'});n.addEventListener('click',()=>{if(!n.disabled)fn();});return n;};
 const notice=(title,error=false)=>el('p',{class:'po-notice'+(error?' po-notice--error':''),role:error?'alert':'status',text:title});
 const heading=el('header',{class:'po-heading'},el('div',{class:'po-heading-copy'},el('h2',{text:'Overview'}),el('p',{class:'po-muted',text:project?.title||'Todos los servicios del proyecto en un solo lugar.'}))),actions=el('div',{class:'po-actions'});
 if(typeof onChangeProject==='function')actions.append(button('Cambiar proyecto',onChangeProject));
 if(typeof onRefresh==='function')actions.append(button('Actualizar',onRefresh,status==='loading'||status==='idle'));
 if(actions.children.length)heading.append(actions);root.append(heading);
 const tabs=[['summary','Resumen'],['services','Servicios'],['tasks','Tareas'],['gantt','Gantt']];
 if(permissions.billing===true)tabs.push(['billing','Billing']);
 tabs.push(['notes','Notas'],['files','Archivos']);
 let selected=tabs.some(([key])=>key===activeTab)?activeTab:'summary';
 const nav=el('nav',{class:'po55-menu','aria-label':'Menú 2 · Overview'}),body=el('div',{class:'po55-panel'});
 const buttons=new Map();
 for(const [key,title]of tabs){const tab=button(title,()=>{selected=key;if(typeof onTabChange==='function')onTabChange(key);draw();});tab.classList.add('po55-tab');tab.disabled=busy||status!=='ready';nav.append(tab);buttons.set(key,tab);}
 root.append(nav,body);
 let model=null,errorMessage='';
 if(status==='ready'&&project){try{model=projectOverviewModel({project,services,details,allowedFirmKeys,...(nowDate?{nowDate}:{})});}catch{errorMessage='No se pudo confirmar el detalle del proyecto. Actualiza la lectura antes de continuar.';}}
 function empty(title,description){return el('div',{class:'po-empty'},el('h3',{text:title}),el('p',{class:'po-muted',text:description}));}
 function renderServices(){
  if(!model.services.length)return empty('Sin servicios para mostrar','Los servicios disponibles del proyecto aparecerán aquí.');
  const grid=el('div',{class:'po-service-grid'});
  for(const s of model.services){
   const mark=createCompanyFolderMark(document,s.firm_key),identity=el('header',{class:'po-service-heading'}),art=el('span',{class:'po-company-mark','aria-hidden':'true'});
   if(mark)art.append(mark);identity.append(art,el('div',{class:'po-service-titles'},el('p',{class:'po-muted',text:FIRMS[s.firm_key]}),el('h3',{text:s.title})));
   const card=el('article',{class:'po-service-card'},identity,el('div',{class:'po-progress-label'},el('span',{text:s.total_tasks?s.completed_tasks+'/'+s.total_tasks+' tareas completadas':'Sin tareas aplicables'}),el('strong',{text:s.percent===null?'—':s.percent+'%'})));
   if(s.percent!==null)card.append(el('progress',{class:'po-progress',max:100,value:s.percent,'aria-label':'Avance de '+s.title}));
   const meta=el('div',{class:'po-service-meta'});
   if(s.stage_count!==null)meta.append(el('span',{text:s.completed_stage_count+'/'+s.stage_count+' etapas completadas'}));
   meta.append(el('span',{class:s.overdue_count?'po-overdue':'po-no-overdue',text:s.overdue_count?s.overdue_count+' tareas atrasadas':'Sin tareas atrasadas'}));
   if(s.start_on||s.end_on)meta.append(el('span',{text:dateText(s.start_on)+' → '+dateText(s.end_on)}));
   card.append(meta);grid.append(card);
  }return grid;
 }
 function renderSummary(){
  const s=model.summary,grid=el('div',{class:'po55-metrics'});
  for(const [title,value]of [['Servicios activos',s.services],['Empresas / equipos',s.companies],['Tareas aplicables',s.total_tasks],['Tareas pendientes',s.pending_tasks],['Tareas atrasadas',s.overdue_count]])grid.append(el('section',{class:'po55-metric'},el('span',{text:title}),el('strong',{text:value})));
  const section=el('section',{},grid,el('h3',{text:'Avance consolidado'}),el('p',{class:'po-summary',text:s.total_tasks?s.completed_tasks+'/'+s.total_tasks+' tareas completadas · '+s.percent+'%':'Todavía no hay tareas aplicables.'}));
  if(s.percent!==null)section.append(el('progress',{class:'po-progress',max:100,value:s.percent,'aria-label':'Avance consolidado del proyecto'}));
  section.append(renderServices());return section;
 }
 function renderTasks(){
  if(!model.details_available)return empty('Detalle de tareas no disponible','Esta lectura contiene el avance consolidado. El detalle de tareas todavía no está disponible en esta vista.');
  const section=el('section',{},el('h3',{text:'Tareas de todos los equipos'})),filters=el('div',{class:'po55-filters'}),query=el('input',{type:'search',maxLength:240,placeholder:'Buscar tarea, etapa o responsable','aria-label':'Buscar tareas del proyecto'}),company=el('select',{'aria-label':'Empresa o equipo de la tarea'}),state=el('select',{'aria-label':'Estado de las tareas'}),list=el('div',{class:'po55-task-list'}),result=el('p',{class:'po-muted',role:'status','aria-live':'polite'}),pages=el('nav',{class:'po-actions','aria-label':'Páginas de tareas'});
  company.append(el('option',{value:'all',text:'Todos los equipos'}));
  for(const key of new Set(model.services.map(s=>s.firm_key)))company.append(el('option',{value:key,text:FIRMS[key]}));
  for(const [value,title]of [['all','Todas'],['pending','Pendientes'],['overdue','Atrasadas'],['completed','Completadas']])state.append(el('option',{value,text:title}));
  filters.append(query,company,state);section.append(filters,result,list,pages);let page=1;
  function redraw(){
   const term=fold(query.value),filtered=model.tasks.filter(t=>(company.value==='all'||t.firm_key===company.value)&&(state.value==='all'||state.value==='pending'&&!['completed','not_applicable'].includes(t.status)||state.value==='overdue'&&t.overdue||state.value==='completed'&&t.status==='completed')&&(!term||fold([t.title,t.stage_title,t.service_title,t.assignee_label].join(' ')).includes(term))),totalPages=Math.max(1,Math.ceil(filtered.length/30));page=Math.min(page,totalPages);
   list.replaceChildren();pages.replaceChildren();result.textContent=filtered.length+' tarea'+(filtered.length===1?'':'s');pages.hidden=totalPages===1;
   if(!filtered.length){list.append(empty(model.tasks.length?'Sin tareas para este filtro':'Sin tareas disponibles',model.tasks.length?'Prueba con otro equipo, estado o búsqueda.':'Las tareas disponibles del proyecto aparecerán aquí.'));return;}
   for(const t of filtered.slice((page-1)*30,page*30)){
    const card=el('article',{class:'po55-task'+(t.overdue?' po55-task--overdue':'')},el('p',{class:'po-muted',text:FIRMS[t.firm_key]+' · '+t.service_title+' · '+t.stage_title}),el('h4',{text:t.title}),el('p',{text:STATUSES[t.status]+(t.overdue?' · Atrasada':'')}),el('p',{class:'po-muted',text:'Inicio: '+dateText(t.starts_on)+' · Entrega: '+dateText(t.due_on)}));
    if(t.assignee_label)card.append(el('p',{class:'po-muted',text:'Responsable: '+t.assignee_label}));
    if(t.dependency_blocked)card.append(notice('En espera de la tarea anterior.'));
    else if(t.predecessor_id){const parent=model.tasks.find(v=>v.id===t.predecessor_id);if(parent)card.append(el('p',{class:'po-muted',text:'Depende de: '+parent.title}));}
    list.append(card);
   }
   if(totalPages>1)pages.append(button('Anterior',()=>{page--;redraw();},page===1),el('span',{text:'Página '+page+' de '+totalPages}),button('Siguiente',()=>{page++;redraw();},page===totalPages));
  }
  for(const control of [query,company,state])control.addEventListener(control===query?'input':'change',()=>{page=1;redraw();});redraw();return section;
 }
 function renderGantt(){
  const section=el('section',{},el('h3',{text:'Gantt del proyecto'}),el('p',{class:'po-muted',text:'Servicios y tareas de todos los equipos disponibles, organizados por sus fechas programadas.'})),source=overviewGanttRows(model);
  if(!source.length){section.append(empty('Sin fechas programadas','Configura las fechas de los servicios o tareas para ver el Gantt. Las tareas en espera de una dependencia conservan sus fechas pendientes.'));return section;}
  const min=Math.min(...source.map(r=>Date.parse(r.start+'T00:00:00Z'))),max=Math.max(...source.map(r=>Date.parse(r.end+'T00:00:00Z'))),span=Math.max(86400000,max-min+86400000);
  section.append(el('p',{class:'po55-gantt-range',text:dateText(new Date(min).toISOString().slice(0,10))+' → '+dateText(new Date(max).toISOString().slice(0,10))}));
  const table=el('div',{class:'po55-gantt','aria-label':'Gantt por fechas del proyecto'});
  for(const row of source){
   const item=el('article',{class:'po55-gantt-row po55-gantt-row--'+row.kind},el('div',{},el('strong',{text:row.title}),el('span',{class:'po-muted',text:FIRMS[row.firm_key]+' · '+dateText(row.start)+' → '+dateText(row.end)}))),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 1000 22');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('role','img');svg.setAttribute('aria-label',row.title+': '+dateText(row.start)+' a '+dateText(row.end));
   const addRect=(x,width,className)=>{const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');rect.setAttribute('x',String(x));rect.setAttribute('y','3');rect.setAttribute('width',String(width));rect.setAttribute('height','16');rect.setAttribute('rx','4');rect.setAttribute('class',className);svg.append(rect);};
   addRect(0,1000,'po55-gantt-track');const x=Math.round((Date.parse(row.start+'T00:00:00Z')-min)*1000/span),width=Math.max(2,Math.round((Date.parse(row.end+'T00:00:00Z')-Date.parse(row.start+'T00:00:00Z')+86400000)*1000/span));
   addRect(x,width,'po55-gantt-bar po55-gantt-bar--'+row.firm_key);if(row.percent!==null&&row.percent>0)addRect(x,Math.max(1,Math.round(width*row.percent/100)),'po55-gantt-complete');item.append(svg);table.append(item);
  }section.append(table);
  const undated=model.tasks.filter(t=>!t.starts_on||!t.due_on);if(undated.length)section.append(notice(undated.length+' tarea'+(undated.length===1?' tiene':'s tienen')+' fechas pendientes y no se dibuja'+(undated.length===1?'':'n')+' todavía.'));return section;
 }
 function renderPanel(key){
  if(permissions[key]===true&&typeof panels[key]==='function'){
   try{const panel=panels[key]({document,project:model.project,services:model.services,busy});if(panel?.nodeType)return panel;}catch{return notice('No se pudo mostrar esta sección. Actualiza para intentarlo de nuevo.',true);}
  }
  if(key==='billing')return empty('Billing no disponible','La información de Billing de este proyecto todavía no está disponible en esta vista.');
  if(key==='notes')return empty('Notas del proyecto','Esta vista todavía no incluye notas del proyecto para tu acceso.');
  return empty('Archivos del proyecto','Esta vista todavía no incluye los archivos disponibles del proyecto.');
 }
 function draw(){
  for(const [key,n]of buttons){n.setAttribute('aria-current',key===selected?'page':'false');n.classList.toggle('is-active',key===selected);}
  body.replaceChildren();
  if(status==='loading'||status==='idle'){body.append(notice('Consultando el proyecto…'));return;}
  if(status!=='ready'){body.append(notice(text(loadState?.message)||'No se pudo consultar Overview. Actualiza para intentarlo de nuevo.',true));return;}
  if(!project){body.append(empty('Selecciona un proyecto','Elige un proyecto disponible para consultar su información consolidada.'));return;}
  if(errorMessage||!model){body.append(notice(errorMessage||'No se pudo confirmar el proyecto.',true));return;}
  if(loadState.message)body.append(notice(loadState.message));
  body.append(selected==='summary'?renderSummary():selected==='services'?renderServices():selected==='tasks'?renderTasks():selected==='gantt'?renderGantt():renderPanel(selected));
 }
 draw();return root;
}

/** Staff picker: only project IDs/titles. No directory or cover data is read. */
export function renderOverviewProjectPicker({document,projects=[],onSelectProject,busy=false,message='',requestedCompany=null}={}){
 const el=factory(document),root=el('section',{class:'unara-overview-project-picker','aria-label':'Seleccionar proyecto','aria-busy':busy?'true':'false'}),company=Object.hasOwn(FIRMS,requestedCompany)?FIRMS[requestedCompany]:null;
 root.append(el('header',{class:'opp-heading'},el('h2',{text:'Selecciona un proyecto'}),el('p',{class:'opp-muted',text:company?'Elige un proyecto para el espacio de '+company+'.':'Elige un proyecto disponible para continuar.'})));
 if(message)root.append(el('p',{class:'opp-notice',role:'status',text:message}));
 const source=rows(projects),valid=Array.isArray(projects)&&source.every(row=>row&&typeof row.id==='string'&&row.id&&label(row.title)),unique=new Map(source.map(row=>[row?.id,row]));
 if(!valid||unique.size!==source.length){root.append(el('p',{class:'opp-notice opp-notice--error',role:'alert',text:'No se pudieron confirmar los proyectos disponibles. Actualiza la lectura.'}));return root;}
 const search=el('input',{type:'search',name:'overview_project_search',class:'opp-search',maxLength:240,placeholder:'Buscar proyecto','aria-label':'Buscar proyecto',autocomplete:'off',disabled:busy}),results=el('p',{class:'opp-results',role:'status','aria-live':'polite'}),grid=el('div',{class:'opp-project-grid'}),pagination=el('nav',{class:'opp-pagination','aria-label':'Páginas de proyectos'});
 const ordered=[...unique.values()].sort((a,b)=>a.title.localeCompare(b.title,'es',{numeric:true,sensitivity:'base'}));let page=1;
 root.append(search,results,grid,pagination);
 const button=(text,fn,disabled=false)=>{const node=el('button',{type:'button',class:'opp-page-button',text,disabled:busy||disabled});node.addEventListener('click',()=>{if(!node.disabled)fn();});return node;};
 function draw(){
  const term=fold(search.value),filtered=ordered.filter(project=>!term||fold(project.title).includes(term)),pages=Math.max(1,Math.ceil(filtered.length/24));page=Math.min(page,pages);const start=(page-1)*24,visible=filtered.slice(start,start+24);grid.replaceChildren();pagination.replaceChildren();pagination.hidden=pages<=1;
  results.textContent=busy?'Consultando proyectos…':filtered.length+' proyecto'+(filtered.length===1?'':'s');
  if(!ordered.length&&label(message)&&!busy){results.textContent='';pagination.hidden=true;return;}
  if(!filtered.length){grid.append(el('div',{class:'opp-empty'},el('h3',{text:busy?'Consultando proyectos…':ordered.length?'Sin resultados':'No hay proyectos disponibles'}),el('p',{class:'opp-muted',text:busy?'Estamos comprobando los proyectos disponibles para tu acceso.':ordered.length?'Prueba con otro nombre de proyecto.':'Los proyectos disponibles aparecerán aquí cuando estén asignados a tu acceso.'})));return;}
  for(const project of visible){const node=el('button',{type:'button',class:'opp-project',disabled:busy||typeof onSelectProject!=='function','aria-label':'Abrir proyecto: '+project.title},el('strong',{text:project.title}),el('span',{text:'Ver proyecto','aria-hidden':'true'}));node.addEventListener('click',()=>{if(!node.disabled)onSelectProject(project.id);});grid.append(node);}
  if(pages>1)pagination.append(button('Anterior',()=>{page--;draw();grid.querySelector('.opp-project')?.focus();},page<=1),el('span',{text:'Página '+page+' de '+pages}),button('Siguiente',()=>{page++;draw();grid.querySelector('.opp-project')?.focus();},page>=pages));
 }
 search.addEventListener('input',()=>{if(busy)return;page=1;draw();});draw();return root;
}
