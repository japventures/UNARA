import {FIRMS, STATUSES, progress, serviceTasks, nextTask} from '../1.5.43/model.mjs';
import {timelineRows} from '../1.3.0/timeline.mjs';
import {createCompanyFolderMark} from '../1.5.14/company-folder-marks.mjs';
import {installClientStyles} from './client-styles.mjs';

const pending = task => !['completed', 'not_applicable'].includes(task.status);
const ordered = tasks => [...tasks].sort((a,b) => (a.due_on || '9999-12-31').localeCompare(b.due_on || '9999-12-31') || (a.position || 0) - (b.position || 0));
const progressText = result => result.percent === null ? 'Sin tareas aplicables' : result.percent + '% · ' + result.completed + '/' + result.total + ' completadas';
const dateText = task => task.dependency_blocked === true ? 'En espera de la tarea anterior' : task.due_on || 'Sin fecha';
const ownerText = task => task.assignee_label || 'Por asignar';
const firmText = service => Object.hasOwn(FIRMS,service.firm_key)?FIRMS[service.firm_key]:'Empresa por confirmar';

// Presentation only. The server binds an approved upload to a Drive folder by ID.
function serviceSection(record){
 if(['Service Agreements','Proposals','Invoices & Payments'].includes(record.section))return record.section;
 const text=[record.title,record.file_name].join(' ').replaceAll('_',' ').toLowerCase();
 if(/\b(service agreements?|service contracts?|contratos? de (prestación de |prestacion de )?servicios?)\b/.test(text))return 'Service Agreements';
 if(/\b(proposals?|propuestas?)\b/.test(text))return 'Proposals';
 if(/\b(invoice|factura|pago|payment)\b/.test(text))return 'Invoices & Payments';
 return '';
}
export function documentCategory(record){
 const folders=["01 Company Documents","02 Personal Documents","03 Legal","04 Banking & Financing","05 Accounting & Taxes","06 Real Estate & Construction","07 Branding & Marketing","08 Service Documents"];
 const tag=record.category;
 if(typeof tag==='string'&&/^0[1-8]$/.test(tag))return folders[Number(tag)-1];
 const text=[record.title,record.file_name].join(' ').replaceAll('_',' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 if(/\b(passport|pasaporte|ine|personal|identificacion|domicilio)\b/.test(text))return folders[1];
 if(['Service Agreements','Proposals'].includes(serviceSection(record)))return folders[7];
 if(/\b(construccion|construction|obra|planos|permisos|arquitectura|engineering|interior|real estate|propiedad|inmueble|architecture)\b/.test(text))return folders[5];
 if(/\b(banco|bank|bancario|banking|hipoteca|mortgage|financiamiento|loan|prestamo|credito)\b/.test(text))return folders[3];
 if(/\b(branding|marketing|logotipo|logo|marca|campaign|website|campana)\b/.test(text))return folders[6];
 if(/\b(company|empresa|corporativo|constitucion|ein|llc|formation|registration|acta)\b/.test(text))return folders[0];
 if(/\b(factura|invoice|tax|taxes|accounting|fiscal|impuestos|contabilidad|balances?)\b/.test(text))return folders[4];
 if(/\b(legal|contrato|agreement|contract|poder|litigio|immigration|migracion)\b/.test(text))return folders[2];
 return '';
}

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

/** Presentation of the authorized client snapshot only; all actions remain host callbacks. */
export function renderClientView({root,data,view={},onNavigate,onRefresh,onSignOut,onDownload,onRequest,downloadState={},nowDate,showSessionActions=true,projectOnly=false,onOpenWorkspace}) {
 const doc=root.ownerDocument;
 installClientStyles(doc);
 const el=(tag,props={},...children)=>{const node=doc.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')node.textContent=String(v??'');else if(k==='class')node.className=v;else node.setAttribute(k,String(v));}for(const child of children.flat())if(child!=null)node.append(typeof child==='string'?doc.createTextNode(child):child);return node;};
 const paths={grid:['M3 3h7v7H3z','M14 3h7v7h-7z','M3 14h7v7H3z','M14 14h7v7h-7z'],check:['m5 12 4 4L19 6'],clock:['M12 8v5l3 2'],file:['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z','M14 2v6h6','M8 13h8','M8 17h5'],layers:['m12 3 10 5-10 5L2 8z','m2 12 10 5 10-5','m2 16 10 5 10-5'],calendar:['M8 2v4','M16 2v4','M3 10h18','M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'],download:['M12 3v12','m7 10 5 5 5-5','M5 16v5h14v-5'],refresh:['M20 7a9 9 0 1 0 1 8','M20 2v6h-6'],back:['m14 6-6 6 6 6'],search:['m21 21-5-5'],shield:['m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z','m8 12 3 3 5-6'],folder:['M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z']};
 const icon=(name)=>{const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');for(const[k,v]of Object.entries({viewBox:'0 0 24 24',width:20,height:20,fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(k,String(v));if(name==='clock'||name==='search'){const c=doc.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('cx',name==='clock'?'12':'10.5');c.setAttribute('cy',name==='clock'?'12':'10.5');c.setAttribute('r',name==='clock'?'9':'7.5');svg.append(c);}for(const d of paths[name]||paths.folder){const path=doc.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);svg.append(path);}return svg;};
 const button=(label,action,kind='quiet',glyph)=>{const b=el('button',{type:'button',class:'ucp-btn ucp-btn--'+kind},glyph?icon(glyph):null,el('span',{text:label}));b.addEventListener('click',()=>{if(!b.disabled&&typeof action==='function')action();});return b;};
 const badge=(text,tone='neutral')=>el('span',{class:'ucp-badge ucp-badge--'+tone,text});
 const empty=(glyph,title,text)=>el('div',{class:'ucp-empty'},el('span',{class:'ucp-empty-icon'},icon(glyph)),el('h3',{text:title}),el('p',{text}));
 const civilDate=value=>{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;const d=new Date(value+'T12:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)return null;return new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(d);};
 const overview=buildClientOverview(data,nowDate);
 // A single project opens directly, without changing the approved navigation contract.
 const autoProject=!view.projectId&&!projectOnly&&overview.projects.length===1&&(!view.section||view.section==='overview')?overview.projects[0]:null;
 const selected=overview.projects.find(p=>p.id===view.projectId)||autoProject;
 const service=selected?.services.find(s=>s.id===view.serviceId);
 const visibleFirm=(key,items)=>Object.hasOwn(FIRMS,key)&&items.some(item=>item.firm_key===key)?key:null;
 const firm=visibleFirm(view.firmKey,selected?.services||overview.services);
 const go=(next={})=>onNavigate({projectId:null,serviceId:null,firmKey:null,section:'overview',...next});
 const scope=selected?{projectId:selected.id}:{};
 const location={...view,...scope,firmKey:firm};delete location.returnTo;
 const openService=item=>go({projectId:item.project_id,serviceId:item.id,firmKey:item.firm_key,section:'stages',returnTo:location});
 const openTask=task=>go({projectId:task.projectId,serviceId:task.serviceId,firmKey:task.firmKey,section:'stages',returnTo:location});
 const detailGo=(section,extra={})=>go({projectId:selected.id,serviceId:service.id,firmKey:service.firm_key,section,returnTo:view.returnTo,...extra});
 const section=service?(['stages','documents','timeline','signatures'].includes(view.section)?view.section:'stages'):selected?(['overview','actions','services','stages','timeline','documents'].includes(view.section)?view.section:'overview'):(['overview','projects','services','company','actions','billing','files','timeline'].includes(view.section)?view.section:'overview');
 const source=selected||overview;
 const viewKey=JSON.stringify([selected?.id||null,service?.id||null,section]);
 const previousPage=root.querySelector('.ucp'),focused=doc.activeElement;
 const sameView=previousPage?.getAttribute('data-client-view-key')===viewKey;
 const previousDocument=sameView&&root.contains(focused)?focused?.closest?.('[data-document-id]'):null;
 const restoreDocumentId=previousDocument?.getAttribute('data-document-id')||null;
 const previousSearch=sameView?previousPage.querySelector('input[type="search"]'):null;
 const restoreSearchFocus=Boolean(previousSearch&&previousSearch===focused),searchQuery=previousSearch?.value||'';
 const page=el('div',{class:'ucp','data-client-design':'1.6.0','data-client-view-key':viewKey});
 let announcer=Array.from(root.children).find(node=>node.hasAttribute('data-client-announcer'));
 if(announcer){for(const child of Array.from(root.childNodes))if(child!==announcer)child.remove();root.insertBefore(page,announcer);}
 else{announcer=el('div',{'data-client-announcer':'',class:'ucp-sr-only',role:'status','aria-live':'polite','aria-atomic':'true'});root.replaceChildren(page,announcer);}

 const previousDownloadStates=announcer.__unaraClientDownloadStates||{};
 const entries=Object.entries(downloadState).filter(([,state])=>['opening','ready','error'].includes(state?.status));
 const nextDownloadStates=Object.fromEntries(entries.map(([id,state])=>[id,state.status]));
 const changed=entries.filter(([id,state])=>previousDownloadStates[id]!==state.status);
 announcer.__unaraClientDownloadStates=nextDownloadStates;
 const announcements=changed.map(([id,state])=>({record:(data.documents||[]).find(record=>record.id===id),state:state.status})).filter(item=>item.record);
 if(announcements.length){announcer.__unaraClientAnnouncedIds=announcements.map(item=>item.record.id);announcer.textContent=announcements.map(({record,state})=>(record.title||record.file_name)+': '+({opening:'Preparando documento.',ready:'Documento preparado para descargar.',error:'No se pudo descargar. Inténtalo de nuevo.'}[state])).join(' ');}
 else if((announcer.__unaraClientAnnouncedIds||[]).some(id=>!Object.hasOwn(nextDownloadStates,id)||!(data.documents||[]).some(record=>record.id===id))){announcer.textContent='';announcer.__unaraClientAnnouncedIds=[];}
 const restoreDocumentFocus=()=>{if(!restoreDocumentId)return;const row=Array.from(page.querySelectorAll('[data-document-id]')).find(node=>node.getAttribute('data-document-id')===restoreDocumentId);if(!row)return;const control=row.querySelector('button:not(:disabled)');if(control)control.focus({preventScroll:true});else{row.tabIndex=-1;row.focus({preventScroll:true});}};
 function popup(title,wide=false){
  const dialog=el('dialog',{class:'uf-modal'+(wide?' uf-wide':''),'aria-label':title});
  const close=button(wide?'Salir de pantalla completa':'Cerrar',()=>dialog.close(),'outline');
  dialog.append(el('div',{class:'uf-bar'},el('h2',{text:title}),close));
  page.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.showModal();
  return dialog;
 }
 function tutorials(){
  const dialog=popup('Tutoriales / Tutorials');
  const nav=el('div',{class:'uf-bar'}),body=el('div',{class:'uf-help'});
  const es=button('Español',()=>draw(false),'outline'),en=button('English',()=>draw(true),'outline');
  nav.append(es,en);dialog.append(nav,body);
  function draw(english){
   es.disabled=!english;en.disabled=english;
   body.setAttribute('lang',english?'en':'es');body.replaceChildren();
   const topics=english?[
    ['What do I need to do?','Open Mis pendientes. Choose Ver tareas to see the service and the steps shared with you. A step marked En espera depends on an earlier task.'],
    ['How do I read the timeline?','Open Cronograma. Each color represents a company. Open a service for details. Use + to zoom in and Ajustar to return to the whole project.'],
    ['Where are my files?','Open Documentos. Use Por carpetas for topics or Por servicios for the company and service. Search by name, open the folder and select Descargar. Nuevo marks the last seven days.'],
    ['How do I ask for help?','Choose Contactar al equipo. Copy the message into your usual conversation or select the recipient in your email app.']
   ]:[
    ['¿Qué tengo pendiente?','Abre Mis pendientes y elige Ver tareas para consultar el servicio y los pasos compartidos contigo. Una tarea en espera depende de una anterior.'],
    ['¿Cómo leo el cronograma?','Abre Cronograma. Cada color corresponde a una empresa. Despliega un servicio para ver sus tareas. Usa + para acercar y Ajustar para volver al proyecto completo.'],
    ['¿Cómo descargo un archivo?','Abre Documentos. Elige Por carpetas para buscar por tema o Por servicios para elegir empresa y servicio. Busca por nombre, abre la carpeta y pulsa Descargar. Nuevo identifica archivos de los últimos siete días.'],
    ['¿Cómo pido ayuda?','Pulsa Contactar al equipo. Copia el mensaje en tu conversación habitual o elige al destinatario en tu aplicación de correo.']
   ];
   for(const [name,copy] of topics)body.append(el('details',{},el('summary',{text:name}),el('p',{text:copy})));
   body.firstElementChild.open=true;
  }
  draw(false);
 }
 function contact(){
  const dialog=popup('Contactar al equipo');
  const msg=el('textarea',{'aria-label':'Mensaje al equipo',maxlength:'1200'});
  msg.value='Hola, equipo de '+(service?firmText(service):'UNARA')+'. Tengo una consulta sobre '+(service?.title||selected?.title||'mi proyecto')+'. ';
  const actions=el('div',{class:'uf-bar'}),feedback=el('p',{role:'status'});
  const copy=button('Copiar mensaje',async()=>{
   try{await doc.defaultView.navigator.clipboard.writeText(msg.value);feedback.textContent='Mensaje copiado.';}
   catch{msg.focus();msg.select();feedback.textContent='Copia el texto seleccionado y pégalo en tu conversación.';}
  },'outline');
  actions.append(copy);
  if(!projectOnly){
   const link=el('a',{class:'ucp-btn ucp-btn--outline',text:'Abrir correo'});
   const update=()=>{link.href='mailto:?subject=UNARA&body='+encodeURIComponent(msg.value);};
   msg.addEventListener('input',update);update();actions.append(link);
  }
  dialog.append(el('p',{text:projectOnly?'En esta vista previa puedes preparar y copiar un mensaje.':'Elige el correo de tu asesor al abrir tu aplicación de correo o copia el mensaje a tu conversación habitual.'}),msg,actions,feedback);
 }
 const topActions=el('div',{class:'ucp-top-actions'});
 if(showSessionActions){topActions.append(button('Actualizar',onRefresh,'quiet','refresh'));if(typeof onOpenWorkspace==='function')topActions.append(button('Todas las tareas',onOpenWorkspace,'quiet'));topActions.append(button('Cerrar sesión',onSignOut,'quiet'));}
 topActions.append(button('Tutoriales',tutorials,'quiet'),button('Contactar al equipo',contact,'quiet'));
 const context=el('div',{class:'ucp-context'},el('span',{class:'ucp-context-mark'},icon('layers')),el('span',{text:'TU ESPACIO UNARA'}));
 const top=el('div',{class:'ucp-top'},context,topActions);page.append(top);
 const title=service?service.title:selected?selected.title:section==='projects'?'Mis proyectos':overview.projects.length>1?'Tus proyectos, en un solo lugar':'Tu proyecto, en un solo lugar';
 const descriptions={overview:'Lo importante, a la vista. Consulta el avance y los próximos pasos.',actions:'Estos son los próximos pasos que requieren tu participación.',services:'Los servicios compartidos contigo y su avance.',company:'Los servicios compartidos contigo y su avance.',projects:'Elige el proyecto que quieres consultar.',files:'Todos los documentos que se han compartido contigo.',documents:'Documentos compartidos para este proyecto.',timeline:'Consulta los plazos previstos de tus servicios.',stages:'Sigue cada etapa y conoce qué está pendiente.'};
 const heading=el('div',{class:'ucp-heading'},el('div',{class:'ucp-heading-copy'},service?button(selected.title,()=>go({projectId:selected.id}),'text','back'):null,el('h1',{id:'client-page-title',tabindex:'-1',text:title}),el('p',{text:descriptions[section]||'Información compartida contigo por UNARA.'})));
 if(!projectOnly&&overview.projects.length>1){const select=el('select',{id:'ucp-project-switch','aria-label':'Seleccionar proyecto'});select.append(el('option',{value:'',text:'Todos mis proyectos'}));for(const p of overview.projects)select.append(el('option',{value:p.id,text:p.title}));select.value=selected?.id||'';select.addEventListener('change',()=>go({projectId:select.value||null,section:select.value?'overview':'projects'}));heading.append(el('label',{class:'ucp-switch'},el('span',{text:'Proyecto'}),select));}
 if(service&&view.returnTo)heading.append(button('Volver a la vista anterior',()=>go(view.returnTo),'text','back'));
 page.append(heading);
 if(!overview.projects.length){page.append(empty('folder','Tu espacio está listo','Cuando UNARA comparta un proyecto contigo, aparecerá aquí. Si esperabas encontrarlo, contacta al equipo.'));return;}
 const tabs=(items,active,onSelect,label,className='ucp-tabs')=>{const nav=el('nav',{class:className,'aria-label':label});for(const[key,text,glyph]of items){const b=button(text,()=>onSelect(key),'tab',glyph);if(active===key)b.setAttribute('aria-current','page');nav.append(b);}return nav;};
 const mainItems=[['overview','Resumen','grid'],['actions','Mis pendientes','check'],['services','Servicios','layers'],[selected?'documents':'files','Documentos','file'],['timeline','Cronograma','calendar']];
 const primaryNav=service?tabs([['stages','Etapas y tareas','check'],['documents','Documentos','file'],['timeline','Cronograma','calendar']],section,key=>detailGo(key),'Secciones del servicio'):tabs(mainItems,section==='company'||section==='stages'?'services':section,key=>go({...scope,section:key}),'Secciones de tu proyecto');page.append(primaryNav);
 const activeTab=primaryNav.querySelector('[aria-current=page]');if(activeTab&&primaryNav.scrollWidth>primaryNav.clientWidth){const left=activeTab.offsetLeft,right=left+activeTab.offsetWidth;if(left<primaryNav.scrollLeft)primaryNav.scrollLeft=left;else if(right>primaryNav.scrollLeft+primaryNav.clientWidth)primaryNav.scrollLeft=right-primaryNav.clientWidth;}
 const content=el('div',{class:'ucp-content'});page.append(content);
 const progressBar=(result,label='Avance de tareas compartidas')=>{const wrap=el('div',{class:'ucp-progress'});if(result.percent!==null){const bar=el('progress',{max:100,value:result.percent,'aria-label':label});wrap.append(bar);}else wrap.append(el('div',{class:'ucp-progress-unknown','aria-hidden':'true'}));return wrap;};
 const status=task=>task.dependency_blocked===true?['Esperando tarea anterior','neutral']:task.status==='completed'?['Completada','success']:task.status==='not_applicable'?['No aplica','neutral']:task.status==='in_progress'?['En curso','info']:task.status==='blocked'?['Bloqueada','warning']:['Por iniciar','neutral'];
 const taskRow=(task,navigate=false)=>{const [text,tone]=status(task);const due=task.dependency_blocked===true?'La fecha se calculará al terminar la tarea anterior.':civilDate(task.due_on);const row=el('article',{class:'ucp-task','data-task-id':task.id},el('span',{class:'ucp-task-symbol ucp-task-symbol--'+tone},icon(task.status==='completed'?'check':'clock')),el('div',{class:'ucp-task-copy'},el('strong',{text:task.title}),navigate?el('p',{text:(FIRMS[task.firmKey]||'UNARA')+' · '+(!selected?task.projectTitle+' · ':'')+task.serviceTitle}):null,el('p',{class:'ucp-task-meta',text:(task.dependency_blocked===true?due:(due?'Fecha objetivo: '+due:'Sin fecha definida'))+(task.assignee_label?' · '+task.assignee_label:'')})),el('div',{class:'ucp-task-aside'},badge(text,tone),task.overdue&&civilDate(task.due_on)?badge('Fecha objetivo vencida','danger'):null,navigate?button('Ver tareas',()=>openTask(task),'text'):null));return row;};
 const panelHeading=(title,description,action)=>el('div',{class:'ucp-panel-heading'},el('div',{},el('h2',{text:title}),description?el('p',{text:description}):null),action);
 const actionsPanel=(tasks,preview=false)=>{const box=el('section',{class:'ucp-panel ucp-actions'},panelHeading(preview?'Tu próximo paso':'Pendientes contigo',tasks.length?'Tu participación ayuda a continuar el proceso.':null,preview&&tasks.length?badge(tasks.length===1?'1 pendiente':tasks.length+' pendientes','info'):null));if(!tasks.length)box.append(empty('check',requests.length?'Sin otras tareas pendientes':'Por ahora no necesitas hacer nada','Aquí aparecerán los próximos pasos que requieran tu participación.'));else{for(const task of (preview?tasks.slice(0,1):tasks))box.append(taskRow(task,true));if(preview&&tasks.length>1)box.append(el('div',{class:'ucp-panel-footer'},button('Ver todos mis pendientes',()=>go({...scope,section:'actions'}),'text')));}return box;};
 const serviceCard=item=>{const mark=createCompanyFolderMark(doc,item.firm_key);if(mark)mark.setAttribute('aria-hidden','true');const b=button('Ver servicio',()=>openService(item),'outline');b.setAttribute('data-service-id',item.id);return el('article',{class:'ucp-service'},el('div',{class:'ucp-service-brand'},mark,el('span',{text:firmText(item)})),el('div',{class:'ucp-service-main'},el('h3',{text:item.title}),!selected?el('p',{text:item.projectTitle}):null),badge(item.completed?'Tareas compartidas completadas':'Servicio activo',item.completed?'success':'neutral'),el('div',{class:'ucp-service-progress'},el('div',{},el('strong',{text:item.progress.percent===null?'—':item.progress.percent+'%'}),el('span',{text:item.progress.completed+' de '+item.progress.total+' tareas'})),progressBar(item.progress)),el('div',{class:'ucp-service-footer'},el('span',{text:item.clientTasks.length?item.clientTasks.length+' pendiente'+(item.clientTasks.length===1?'':'s')+' contigo':'Sin pendientes de tu parte'}),b));};
 const serviceCards=(items,filter='all')=>{const list=el('div',{class:'ucp-services'});const shown=items.filter(s=>filter==='completed'?s.completed:filter==='active'?!s.completed:true);for(const s of shown)list.append(serviceCard(s));if(!shown.length)list.append(empty('layers','Sin servicios en esta vista','Los servicios que se compartan contigo aparecerán aquí.'));return list;};
 const documentRow=record=>{const state=downloadState[record.id]||{},busy=state.status==='opening';const b=button(busy?'Preparando…':state.status==='error'?'Reintentar':'Descargar',()=>onDownload?.(record),'quiet','download');b.disabled=busy||typeof onDownload!=='function';b.setAttribute('aria-label',(busy?'Preparando: ':'Descargar: ')+(record.title||record.file_name));const date=typeof record.created_at==='string'?civilDate(record.created_at.slice(0,10)):null;return el('article',{class:'ucp-document','data-document-id':record.id},el('span',{class:'ucp-file-icon'},icon('file')),el('div',{class:'ucp-document-copy'},el('strong',{text:record.title||record.file_name}),el('p',{text:record.file_name+(date?' · '+date:'')}),!selected?el('p',{text:overview.projects.find(p=>p.id===record.project_id)?.title||'Proyecto compartido'}):null,state.status==='error'?el('p',{class:'ucp-download-error',role:'alert',text:'No se pudo descargar. Inténtalo de nuevo.'}):state.status==='ready'?el('p',{role:'status',text:'Documento preparado para descargar.'}):null),b);};
 const filterTabs=(items,active,onSelect,label)=>tabs(items,active,onSelect,label,'ucp-filters');
 const serviceList=items=>{const filter=['active','completed','all'].includes(view.serviceFilter)?view.serviceFilter:'active';const firms=Object.entries(FIRMS).filter(([key])=>items.some(s=>s.firm_key===key));const select=el('select',{'aria-label':'Filtrar servicios por equipo'});select.append(el('option',{value:'',text:'Todos los equipos'}));for(const[key,label]of firms)select.append(el('option',{value:key,text:label}));select.value=firm||'';select.addEventListener('change',()=>go({...scope,section:selected?'services':select.value?'company':'services',firmKey:select.value||null,serviceFilter:filter}));content.append(el('div',{class:'ucp-section-heading'},el('h2',{text:firm?FIRMS[firm]:'Tus servicios'}),select),filterTabs([['active','En seguimiento'],['completed','Tareas completas'],['all','Todos']],filter,key=>go({...scope,section:'services',firmKey:firm,serviceFilter:key}),'Estado de los servicios'),serviceCards(firm?items.filter(s=>s.firm_key===firm):items,filter),el('p',{class:'ucp-footnote',text:'El avance corresponde a tareas compartidas contigo. Completar estas tareas no indica un cierre contractual.'}));};
 const timelineBox=items=>{
  const {rows}=timelineRows(items,s=>s.progress);
  const box=el('section',{class:'ucp-panel uf-chart'});
  if(!rows.length){box.append(empty('calendar','Sin servicios en esta vista','Cuando haya servicios compartidos aparecerán aquí.'));return box;}
  const horizon=Math.max(1,...rows.map(r=>Math.ceil(r.endMonth||0)));
  const controls=el('div',{class:'uf-bar'}),viewport=el('div',{class:'uf-viewport',tabindex:'0',role:'region','aria-label':'Cronograma por empresa y servicio'});
  const grid=el('div',{class:'uf-grid'}),ticks=el('div',{class:'uf-ticks'});
  const axis=el('div',{class:'uf-row'},el('strong',{text:'Mes del proyecto'}),ticks);
  grid.append(axis);viewport.append(grid);
  let zoom=1;
  function scale(value){
   zoom=Math.max(1,Math.min(value,8));
   grid.style.width=(zoom*100)+'%';
   if(zoom===1)viewport.scrollLeft=0;
   plus.disabled=zoom===8;minus.disabled=zoom===1;
   ticks.replaceChildren();
   const n=Math.min(horizon,3*zoom);
   for(let i=0;i<=n;i++)ticks.append(el('span',{text:String(Math.round(i*horizon/n))}));
   status.textContent=zoom===1?'Vista completa':zoom+'×';
  }
  const minus=button('−',()=>scale(zoom/2),'outline'),plus=button('+',()=>scale(zoom*2),'outline'),status=el('span',{role:'status'});
  minus.setAttribute('aria-label','Alejar');plus.setAttribute('aria-label','Acercar');
  const full=button('Pantalla completa',()=>{
   const anchor=el('div');box.before(anchor);
   const modal=popup('Cronograma del proyecto',true);full.hidden=true;modal.append(box);
   modal.addEventListener('close',()=>{anchor.replaceWith(box);full.hidden=false;full.focus({preventScroll:true});},{once:true});
  },'outline');
  controls.append(full,button('Ajustar',()=>scale(1),'text'),minus,status,plus);
  box.append(el('div',{class:'uf-bar'},el('h2',{text:'Cronograma'}),controls),viewport);
  for(const row of rows){
   const s=row.service;
   const detail=el('details',{class:'uf-service'});
   const label=el('div',{class:'uf-label'},el('small',{text:row.firmName}),el('strong',{text:s.title}),!selected?el('small',{text:s.projectTitle}):null);
   const track=el('div',{class:'uf-track'});
   const duration=row.hasWindow?'Mes '+row.startMonth+' – '+row.endMonth:'Plazo por definir';
   if(row.hasWindow){
    const bar=el('span',{class:'uf-span',title:duration,'aria-label':duration,role:'img'});
    bar.style.backgroundColor=row.color;
    bar.style.left='min(calc(100% - 6px), '+100*row.startMonth/horizon+'%)';
    bar.style.width=100*(row.endMonth-row.startMonth)/horizon+'%';
    track.append(bar);
   }else track.append(el('small',{text:duration}));
   const head=el('summary',{class:'uf-row'},label,track);
   const info=el('div',{class:'uf-detail'},el('p',{text:duration+' · '+progressText(s.progress)}),button('Ver tareas',()=>openService(s),'text'));
   if(s.tasks.length){
    const list=el('ul');
    for(const task of ordered(s.tasks))list.append(el('li',{text:task.title+' · '+(task.dependency_blocked?'En espera':civilDate(task.due_on)||'Sin fecha')}));
    info.append(list);
   }
   detail.append(head,info);grid.append(detail);
  }
  box.append(el('p',{class:'ucp-footnote',text:'Abre un servicio para ver sus tareas. Los plazos se cuentan desde el inicio de cada proyecto.'}));
  scale(1);return box;
 };
 // Only an authenticated client host can bind the request capability.
 // The read-only staff preview never receives it, even with a forged request list.
 const failedInbox=!projectOnly&&data.requestsUnavailable===true;
 if(failedInbox&&['overview','actions','documents','files'].includes(section)){
  const warning=el('div',{class:'ucp-project-callout'},
   el('p',{role:'status',text:'No pudimos consultar tus solicitudes. Puedes seguir viendo los documentos compartidos.'}));
  if(typeof onRefresh==='function')warning.append(button('Reintentar',onRefresh,'outline','refresh'));
  content.append(warning);
 }
 const requests=failedInbox||projectOnly||typeof onRequest!=='function'?[]:(data.clientRequests||[]).filter(r=>
   (r.kind!=='sign'||Object.hasOwn(FIRMS,r.firm)) && ['upload','sign'].includes(r.kind) && typeof r.id==='string' && r.id &&
   source.services.some(s=>s.id===r.service && s.project_id===r.project && s.firm_key===r.firm) &&
   (!service||service.id===r.service));
 function requestPanel(){
  const panel=el('section',{class:'ucp-panel ur-panel','aria-label':'Solicitudes del equipo'});
  panel.append(el('h2',{text:'Documentos y firmas'}));
  for(const r of requests){
   const s=source.services.find(item=>item.id===r.service);
   const status=el('p',{role:'status'});
   const upload=r.kind==='upload';
   const row=el('article',{class:'ur-row'});
   const info=el('div',{},el('p',{class:'ucp-eyebrow',text:firmText(s)+' · '+s.title}),
    el('strong',{text:r.title}),el('p',{text:s.projectTitle+' · '+(upload?'PDF, JPG o PNG de hasta 5 MB':'Empresa prestadora · '+firmText(s))}),status);
   const act=button(upload?'Subir archivo':'Revisar y firmar',()=>upload?picker.click():run(),'outline',upload?'file':'shield');
   const picker=el('input',{type:'file',hidden:'',accept:'application/pdf,image/png,image/jpeg','aria-label':'Adjuntar '+r.title});
   const run=async file=>{
    if(!page.isConnected||act.disabled)return;
    if(upload&&(!file||file.size<8||file.size>5000000||!['application/pdf','image/png','image/jpeg'].includes(file.type))){
     status.textContent='Elige un PDF, JPG o PNG de hasta 5 MB.';return;
    }
    act.disabled=true;status.textContent=upload?'Preparando archivo…':'Abriendo documento…';
    try{
     const result=await onRequest(r.id,r.kind,file);
     if(!page.isConnected)return;
     if(upload&&result?.state==='received'){status.textContent='Recibido para revisión.';return;}
     if(!upload&&result?.state==='opened')status.textContent='';
     else throw Error();
    }catch(error){
     if(!page.isConnected)return;
     if(upload&&error?.code==='CHECK_RECEIPT'){
      status.textContent='No pudimos confirmar la recepción. Actualiza las solicitudes antes de volver a subir el archivo.';
      if(typeof onRefresh==='function')info.append(button('Actualizar solicitudes',onRefresh,'outline','refresh'));
      return;
     }
     status.textContent=upload&&error?.code==='INVALID_FILE'?'El contenido del archivo no coincide con su formato. Elige otro archivo.':'No pudimos completar el paso. Actualiza el portal e inténtalo de nuevo.';
    }
    act.disabled=false;
   };
   if(upload){
    picker.addEventListener('change',()=>{const file=picker.files[0];picker.value='';if(file)run(file);});
    row.append(picker);
    row.addEventListener('dragover',e=>{e.preventDefault();row.classList.add('ur-over');});
    row.addEventListener('dragleave',()=>row.classList.remove('ur-over'));
    row.addEventListener('drop',e=>{
     e.preventDefault();row.classList.remove('ur-over');
     if(e.dataTransfer.files.length!==1){status.textContent='Agrega un archivo a la vez.';return;}
     run(e.dataTransfer.files[0]);
    });
   }
   row.append(info,act);panel.append(row);
  }
  return panel;
 }
 function documentFolders(docs){
  const box=el('section',{class:'ucp-panel uf-files'}),nav=el('div',{class:'uf-bar'}),tree=el('div',{class:'uf-tree'});
  const input=el('input',{type:'search',placeholder:'Buscar archivo, empresa o servicio','aria-label':'Buscar documentos compartidos'});
  const count=el('p',{class:'ucp-search-count',role:'status'});
  let mode=sameView&&previousPage?.querySelector('.uf-files')?.dataset.mode==='service'?'service':'folder';
  const byService=button('Por servicios',()=>draw('service'),'outline','layers'),byFolder=button('Por carpetas',()=>draw('folder'),'outline','folder');
  nav.append(byFolder,byService);
  box.append(nav,el('div',{class:'ucp-document-search'},icon('search'),input,count),tree);
  const services=new Map(source.services.map(s=>[s.id,s]));
  const projects=new Map(overview.projects.map(p=>[p.id,p]));
  const normalize=text=>text.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[_-]/g,' ');
  function draw(next){
   mode=next;box.dataset.mode=mode;
   byService.setAttribute('aria-pressed',String(mode==='service'));
   byFolder.setAttribute('aria-pressed',String(mode==='folder'));
   const old=tree.childElementCount?tree:sameView?previousPage:null;
   const opened=new Set(Array.from(old?.querySelectorAll('.uf-tree details[open],details[open][data-folder]')||[]).map(n=>n.dataset.folder));
   tree.replaceChildren();
   const folders=new Map();
   function folder(parent,key,title,expand=false){
    if(!folders.has(key)){
     const n=el('details',{'data-folder':key},el('summary',{},icon('folder'),el('span',{text:title})));
     n.open=expand||opened.has(key)||!!input.value.trim();
     const after=mode==='folder'&&parent!==tree?[...parent.children].find(child=>child.tagName==='DETAILS'&&child.firstElementChild.textContent.localeCompare(title)>0):null;
     parent.insertBefore(n,after||null);folders.set(key,n);
    }
    return folders.get(key);
   }
   const terms=normalize(input.value).split(/\s+/).filter(Boolean);
   let total=0;
   for(const r of docs){
    const project=projects.get(r.project_id);
    if(!project)continue;
    const candidate=services.get(r.service_id);
    const s=candidate?.project_id===project.id?candidate:null;
    const categoryName=documentCategory(r);
    const text=normalize([r.title,r.file_name,project.client_name,project.title,categoryName,s?.title,s?firmText(s):'Generales del proyecto'].join(' '));
    if(!terms.every(term=>text.includes(term)))continue;
    const root=folder(tree,project.id,project.title||project.client_name,true);
    let group;
    if(mode==='service'&&s){
     const firm=folder(root,project.id+'/firm/'+s.firm_key,firmText(s));
     group=folder(firm,project.id+'/service/'+s.id,s.title);
    }else{
     const name=mode==='service'?'Generales del proyecto':categoryName;
     group=name?folder(root,project.id+'/'+name,name):root;
     if(name==='08 Service Documents'){
      const section=serviceSection(r);
      if(section)group=folder(group,group.dataset.folder+'/'+section,section);
      if(s&&Object.hasOwn(FIRMS,s.firm_key))group=folder(group,group.dataset.folder+'/'+s.firm_key,firmText(s));
     }
    }
    if(!group.querySelector('.uf-path')){
     const path=el('nav',{class:'uf-path','aria-label':'Ruta de la carpeta'});
     const chain=[];
     for(let n=group;n&&n!==tree;n=n.parentElement)chain.unshift(n);
     for(const node of chain){
      if(path.childElementCount)path.append(el('span',{'aria-hidden':'true',text:'›'}));
      const summary=node.firstElementChild;
      const jump=el('button',{type:'button',text:summary.querySelector('span').textContent});
      jump.addEventListener('click',()=>{summary.focus();summary.scrollIntoView({block:'center'});});
      path.append(jump);
     }
     group.append(path);
    }
    const row=documentRow(r);
    const age=Date.parse(nowDate+'T00:00:00Z')-Date.parse(String(r.created_at||'').slice(0,10)+'T00:00:00Z');
    if(age>=0&&age<7*86400000)row.querySelector('.ucp-document-copy').prepend(el('span',{class:'uf-new',text:'Nuevo',title:'Agregado en los últimos siete días'}));
    group.append(row);total++;
    if(restoreDocumentId===r.id)for(let n=group;n&&n!==tree;n=n.parentElement)n.open=true;
   }
   for(const node of folders.values()){
    const n=node.querySelectorAll('.ucp-document').length;
    node.firstElementChild.append(el('small',{'aria-label':n===1?'1 archivo':n+' archivos',text:String(n)}));
   }
   count.textContent=total===1?'1 documento':total+' documentos';
   if(!total)tree.append(empty('folder',docs.length?'Sin coincidencias':'Sin documentos compartidos',docs.length?'Prueba con otro nombre.':'Los documentos compartidos aparecerán aquí.'));
  }
  input.value=searchQuery;
  input.addEventListener('input',()=>draw(mode));
  draw(mode);content.append(box);if(restoreSearchFocus)input.focus({preventScroll:true});
 }

 const unavailable=label=>el('section',{class:'ucp-panel'},empty('folder',label+' aún no está disponible','Cuando esta función esté habilitada podrás consultarla desde tu proyecto.'));
 if(section==='billing'||section==='signatures'){content.append(unavailable(section==='billing'?'Billing':'Firmas'));return;}
 if(section==='projects'){
  content.append(panelHeading('Mis proyectos','Información compartida contigo por el equipo UNARA.'));
  const list=el('div',{class:'ucp-projects'});for(const p of overview.projects){const b=button('Abrir proyecto',()=>go({projectId:p.id}),'primary');b.setAttribute('data-project-id',p.id);list.append(el('article',{class:'ucp-panel ucp-project'},el('span',{class:'ucp-project-icon'},icon('folder')),el('h2',{text:p.title}),el('p',{text:p.activeServices+' servicios activos · '+p.documents.length+' documentos'}),progressBar(p.progress),b));}content.append(list);return;
 }
 if(section==='files'||section==='documents'){
  const docs=service?service.documents:selected?selected.documents:overview.projects.flatMap(p=>p.documents);
  if(requests.length)content.append(requestPanel());
  documentFolders(docs);
  if(service&&selected.documents.some(d=>d.service_id==null))content.append(button('Documentos generales del proyecto',()=>go({projectId:selected.id,section:'documents'}),'text'));
  restoreDocumentFocus();return;
 }
 if(section==='actions'){if(requests.length)content.append(requestPanel());content.append(actionsPanel(source.clientTasks));return;}
 if(section==='timeline'){
  let items=service?[service]:source.services;
  if(!selected){const filter=['active','pending','completed','all'].includes(view.serviceFilter)?view.serviceFilter:'all';content.append(filterTabs([['all','Todos'],['active','En seguimiento'],['pending','Pendientes contigo'],['completed','Tareas completas']],filter,key=>go({section:'timeline',serviceFilter:key}),'Servicios del cronograma'));items=items.filter(s=>filter==='active'?!s.completed:filter==='completed'?s.completed:filter==='pending'?s.clientTasks.length>0:true);}
  content.append(timelineBox(items));return;
 }
 if(!service&&(section==='services'||section==='company'||section==='stages')){serviceList(source.services);return;}
 if(service){
  const filter=['pending','completed','all'].includes(view.taskFilter)?view.taskFilter:'pending';
  content.append(el('div',{class:'ucp-service-summary'},el('div',{},el('p',{class:'ucp-eyebrow',text:firmText(service)}),el('strong',{text:service.progress.percent===null?'Avance por definir':service.progress.percent+'% de tareas completadas'}),el('p',{text:service.progress.completed+' de '+service.progress.total+' tareas aplicables compartidas'})),progressBar(service.progress)),filterTabs([['pending','Pendientes'],['completed','Completadas'],['all','Todas']],filter,key=>detailGo('stages',{taskFilter:key}),'Estado de las tareas'));
  const box=el('section',{class:'ucp-panel ucp-stages'});const stages=data.stages.filter(s=>s.service_id===service.id).sort((a,b)=>a.position-b.position);let shown=0;
  for(const stage of stages){const tasks=service.tasks.filter(t=>t.stage_id===stage.id).filter(t=>filter==='pending'?pending(t):filter==='completed'?t.status==='completed':true);if(!tasks.length)continue;shown+=tasks.length;const details=el('details',{class:'ucp-stage',open:''},el('summary',{},el('span',{class:'ucp-stage-number',text:String(stages.indexOf(stage)+1).padStart(2,'0')}),el('h2',{text:stage.title}),el('span',{class:'ucp-stage-count',text:tasks.length===1?'1 tarea':tasks.length+' tareas'})));for(const task of tasks)details.append(taskRow(task));box.append(details);}
  if(!shown)box.append(empty('check',stages.length?'Sin tareas en esta vista':'Etapas pendientes de publicación',stages.length?'Prueba otro filtro para consultar el resto de las tareas.':'Las etapas compartidas de este servicio aparecerán aquí.'));content.append(box,el('p',{class:'ucp-footnote',text:'Este avance incluye únicamente las tareas que se han compartido contigo.'}));return;
 }
 // Summary: one next step and shared progress.
 if(requests.length)content.append(el('div',{class:'ucp-project-callout'},
  el('div',{},el('h2',{text:'Documentos y firmas'}),el('p',{text:requests.length===1?'Tienes una solicitud pendiente.':'Tienes '+requests.length+' solicitudes pendientes.'})),
  button('Ver solicitudes',()=>go({...scope,section:'actions'}),'primary')));
 const p=source.progress;
 const progressPanel=el('section',{class:'ucp-panel ucp-progress-panel'},el('div',{class:'ucp-progress-heading'},el('h2',{text:'Avance compartido'}),icon('layers')),el('div',{class:'ucp-progress-value'},el('strong',{text:p.percent===null?'—':String(p.percent)}),p.percent!==null?el('span',{text:'%'}):null),progressBar(p),el('p',{text:p.total?p.completed+' de '+p.total+' tareas completadas':'Sin tareas aplicables compartidas'}),el('div',{class:'ucp-progress-stats'},el('div',{},el('strong',{text:String(source.activeServices)}),el('span',{text:'Servicios activos'})),el('div',{},el('strong',{text:String(source.completedServices)}),el('span',{text:'Con tareas completas'}))),el('p',{class:'ucp-footnote',text:'Calculado sobre las tareas compartidas contigo.'}));
 content.append(el('div',{class:'ucp-summary-grid'},actionsPanel(source.clientTasks,true),progressPanel));
 if(!selected&&overview.projects.length>1)content.append(el('div',{class:'ucp-project-callout'},el('div',{},el('h2',{text:'Tus proyectos'}),el('p',{text:'Consulta el detalle de cada proyecto en su propio espacio.'})),button('Ver mis proyectos ('+overview.projects.length+')',()=>go({section:'projects'}),'outline')));
 content.append(el('div',{class:'uf-bar'},button('Ver cronograma',()=>go({...scope,section:'timeline'}),'outline','calendar'),button('Abrir documentos',()=>go({...scope,section:selected?'documents':'files'}),'outline','folder')));
 page.append(el('footer',{class:'ucp-footer'},icon('shield'),el('span',{text:'Tu espacio muestra únicamente la información que UNARA ha compartido contigo.'})));
 restoreDocumentFocus();
}
