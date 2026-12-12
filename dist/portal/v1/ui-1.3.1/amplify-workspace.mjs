export const AMPLIFY_GROUPS=Object.freeze([
 {key:'summary',label:'Summary',items:[{key:'summary',label:'Summary'}]},
 {key:'job_details',label:'Job Details',items:[{key:'job_details',label:'Job Details'}]},
 {key:'schedule',label:'Schedule',items:[{key:'schedule',label:'Schedule'}]},
 {key:'daily_logs',label:'Daily Logs',items:[{key:'daily_logs',label:'Daily Logs'}]},
 {key:'tasks',label:'Tasks',items:[{key:'tasks',label:'Tasks'}]},
 {key:'plans_specs',label:'Plans and Specs',items:[{key:'plans_specs',label:'Plans and Specs'}]},
 {key:'client_updates',label:'Client Updates',items:[{key:'client_updates',label:'Client Updates'}]},
 {key:'documents',label:'Documents',items:[{key:'documents',label:'Documents'}]},
 {key:'files',label:'Files',items:[{key:'photos',label:'Photos'},{key:'videos',label:'Videos'}]},
 {key:'notification_history',label:'Notification History',items:[{key:'notification_history',label:'Notification History'}]},
 {key:'invoices',label:'Billing',items:[{key:'invoices',label:'Billing'}]}
].map(group=>Object.freeze({...group,items:Object.freeze(group.items.map(item=>Object.freeze(item)))})));

const STATUS={pending:'Por iniciar',in_progress:'En curso',blocked:'Bloqueada',waiting:'En espera',waiting_on_client:'En espera del cliente',completed:'Completada',not_applicable:'No aplica'};
const ROUTE={shovel_ready:'Shovel Ready',from_scratch:'Desde cero'};
const DISPOSITION={undecided:'Por decidir',sell:'Vender',retain:'Conservar'};
const list=value=>Array.isArray(value)?value:[];
const labelFor=key=>AMPLIFY_GROUPS.flatMap(group=>group.items).find(item=>item.key===key)?.label||'Summary';
const terminal=task=>task.status==='completed'||task.status==='not_applicable';
const validDay=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const dayNumber=value=>Math.floor(Date.parse(value+'T00:00:00Z')/86400000);
function today(){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const part=type=>parts.find(item=>item.type===type)?.value;return part('year')+'-'+part('month')+'-'+part('day');}
function dayLabel(value){if(!validDay(value))return 'Sin fecha';return new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'));}
function timestampLabel(value){const date=typeof value==='string'?new Date(value):null;return date&&Number.isFinite(date.getTime())?new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'America/Mexico_City'}).format(date):'Sin fecha';}
function taskStatus(task,asOf){if(terminal(task))return STATUS[task.status];if(validDay(task.due_on)&&task.due_on<asOf)return 'Atrasada';if(task.status==='in_progress'||validDay(task.starts_on)&&task.starts_on<=asOf&&task.status==='pending')return 'En curso';return STATUS[task.status]||'Estado no disponible';}

export function renderAmplifyWorkspace({document,section='summary',data={},workspaceInfo={},view={projectId:null},busy=false,onSection,onChangeProject,onProjectSelect,onOpenProject,onOpenFiles,onOpenTasks}={}){
 if(!document?.createElement)throw new TypeError('Falta el documento de Amplify.');
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=String(value??'');else if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const button=(text,callback,primary=false)=>{const node=el('button',{type:'button',class:primary?'amw-button amw-button--primary':'amw-button',text,disabled:busy||typeof callback!=='function'});node.addEventListener('click',()=>{if(!node.disabled)callback();});return node;};
 const projects=list(data.projects).filter(project=>project&&typeof project.id==='string');
 const projectMap=new Map(projects.map(project=>[project.id,project]));
 const selected=projectMap.get(view?.projectId)||null;
 const ownServices=list(data.services).filter(service=>service.firm_key==='amplify'&&projectMap.has(service.project_id));
 const services=ownServices.filter(service=>!selected||service.project_id===selected.id);
 const serviceMap=new Map(services.map(service=>[service.id,service]));
 const stages=list(data.stages).filter(stage=>serviceMap.has(stage.service_id));
 const stageMap=new Map(stages.map(stage=>[stage.id,stage]));
 const tasks=list(data.tasks).filter(task=>stageMap.has(task.stage_id));
 const scopeProjects=selected?[selected]:projects;
 const scopeProjectIds=new Set(scopeProjects.map(project=>project.id));
 const rawDocuments=Array.isArray(data.sharing?.documents)?data.sharing.documents:Array.isArray(data.documents)?data.documents:null;
 const documents=(rawDocuments||[]).filter(row=>row.active===true&&scopeProjectIds.has(row.project_id)&&(row.service_id==null||serviceMap.get(row.service_id)?.project_id===row.project_id));
 const info=workspaceInfo&&typeof workspaceInfo==='object'?workspaceInfo:{};
 const clients=new Map(list(info.clients).map(client=>[client.id,client]));
 const contacts=list(info.contacts);
 const asOf=today();
 const currentSection=AMPLIFY_GROUPS.some(group=>group.items.some(item=>item.key===section))?section:'summary';
 const root=el('section',{class:'unara-amplify-workspace','aria-label':'Amplify · '+labelFor(currentSection)});
 const picker=el('select',{'aria-label':'Proyecto de Amplify',disabled:busy||typeof onProjectSelect!=='function'},el('option',{value:'',text:'Todos los proyectos'}));
 for(const project of [...projects].sort((a,b)=>String(a.title||'').localeCompare(String(b.title||''),'es')))picker.append(el('option',{value:project.id,text:project.title||'Proyecto sin nombre'}));
 picker.value=selected?.id||'';
 picker.addEventListener('change',()=>{if(!busy)onProjectSelect?.(picker.value||null);});
 root.append(el('header',{class:'amw-header'},el('div',{},el('p',{class:'amw-kicker',text:'Amplify'}),el('h2',{text:labelFor(currentSection)})),typeof onChangeProject==='function'?button((selected?.title||'Elegir proyecto')+' ▾',onChangeProject):el('label',{class:'amw-project-picker'},el('span',{text:'Proyecto'}),picker)));
 const projectName=id=>projectMap.get(id)?.title||'Proyecto';
 const serviceName=task=>serviceMap.get(stageMap.get(task.stage_id)?.service_id)?.title||'Servicio';
 const openFiles=()=>onOpenFiles?.(selected?.id||null);
 const openTasks=()=>onOpenTasks?.(selected?.id||null);
 const card=(title,...children)=>el('article',{class:'amw-card'},el('h3',{text:title}),...children);
 const empty=(title,text)=>el('div',{class:'amw-empty'},el('strong',{text:title}),el('p',{text,class:'amw-muted'}));
 const pending=(title,text,action)=>{const panel=card(title,el('span',{class:'amw-badge amw-badge--pending',text:'Pendiente de conexión'}),el('p',{text,class:'amw-muted'}));if(action)panel.append(action);root.append(panel);};
 function taskRows(rows,limit=8){
  if(!rows.length)return empty('Sin tareas en esta selección','Las tareas aparecerán cuando actives un servicio con su proceso configurado.');
  const ul=el('ul',{class:'amw-list'});
  for(const task of rows.slice(0,limit)){const service=serviceMap.get(stageMap.get(task.stage_id)?.service_id);ul.append(el('li',{},el('div',{},el('strong',{text:task.title}),el('p',{class:'amw-muted',text:serviceName(task)+' · '+projectName(service?.project_id)})),el('div',{class:'amw-list-side'},el('span',{class:'amw-badge'+(taskStatus(task,asOf)==='Atrasada'?' amw-badge--late':''),text:taskStatus(task,asOf)}),el('small',{text:validDay(task.due_on)?'Vence '+dayLabel(task.due_on):'Sin vencimiento'}))));}
  return ul;
 }
 function summary(){
  const activeServices=services.filter(service=>service.active===true);
  const activeIds=new Set(activeServices.map(service=>service.id));
  const activeTasks=tasks.filter(task=>activeIds.has(stageMap.get(task.stage_id)?.service_id));
  const pendingTasks=activeTasks.filter(task=>!terminal(task));
  const stats=el('div',{class:'amw-stats'});
  for(const[label,value]of [['Proyectos',scopeProjects.length],['Servicios activos',activeServices.length],['Tareas pendientes',pendingTasks.length],['Tareas atrasadas',pendingTasks.filter(task=>validDay(task.due_on)&&task.due_on<asOf).length]])stats.append(el('article',{class:'amw-stat'},el('span',{text:label}),el('strong',{text:value})));
  root.append(stats);
  const grid=el('div',{class:'amw-grid'}),servicePanel=card('Servicios de construcción');
  if(!services.length)servicePanel.append(empty('Todavía no hay servicios de Amplify','Los proyectos aparecerán aquí al agregar un servicio de Amplify desde Servicios del proyecto.'));
  for(const service of services){const serviceStages=new Set(stages.filter(stage=>stage.service_id===service.id).map(stage=>stage.id)),rows=tasks.filter(task=>serviceStages.has(task.stage_id)&&task.status!=='not_applicable'),done=rows.filter(task=>task.status==='completed').length;const item=el('div',{class:'amw-service-row'},el('div',{},el('strong',{text:service.title}),el('p',{class:'amw-muted',text:projectName(service.project_id)})),el('div',{class:'amw-list-side'},el('span',{class:'amw-badge',text:service.active?'Activo':'Inactivo'}),el('small',{text:rows.length?done+' de '+rows.length+' tareas completadas':'Sin tareas aplicables'})));servicePanel.append(item);}
  const queue=pendingTasks.slice().sort((a,b)=>(a.due_on||'9999').localeCompare(b.due_on||'9999'));
  const filters=el('div',{class:'ui-site-filters','aria-label':'Fechas de tareas',role:'group'});
  const list=el('div',{'aria-live':'polite'}),controls=[];
  const ranges=[
   ['Pendientes',queue],
   ['Atrasadas',queue.filter(t=>validDay(t.due_on)&&t.due_on<asOf)],
   ['Hoy',queue.filter(t=>t.due_on===asOf)],
   ['Siguientes 7 días',queue.filter(t=>validDay(t.due_on)&&t.due_on>asOf&&dayNumber(t.due_on)-dayNumber(asOf)<=7)]
  ];
  function display(index){
   const items=ranges[index][1];
   controls.forEach((node,i)=>node.setAttribute('aria-pressed',String(i===index)));
   list.replaceChildren(items.length?taskRows(items,items.length):el('p',{class:'amw-muted',text:'Sin tareas en este periodo.'}));
  }
  ranges.forEach(([name,items],index)=>{
   const control=button(name+' · '+items.length,()=>display(index));
   controls.push(control);filters.append(control);
  });
  display(0);
  const taskPanel=card('Agenda de obra',filters,list,button('Ver tareas',openTasks));
  if(typeof onSection==='function'){
   const actions=el('div',{class:'ui-site-actions'},button('Cronograma',()=>onSection('schedule')));
   if(selected)actions.append(button('Bitácora de obra',()=>onSection('daily_logs'),true));
   root.append(actions);
  }
  grid.append(servicePanel,taskPanel);root.append(grid);
  if(selected)root.append(button('Abrir proyecto',()=>onOpenProject?.(selected.id)));
 }
 function jobDetails(){
  if(!selected){const panel=card('Selecciona un proyecto',el('p',{class:'amw-muted',text:'Elige un proyecto de Amplify para consultar sus datos.'}));const rows=el('div',{class:'amw-project-list'});if(onChangeProject)rows.append(button('Elegir proyecto',onChangeProject));else for(const project of projects)rows.append(button(project.title||'Proyecto',()=>onProjectSelect?.(project.id)));panel.append(rows);root.append(panel);return;}
  const client=clients.get(selected.client_id),contact=contacts.find(row=>row.id===selected.contact_id&&row.client_id===selected.client_id);
  const dl=el('dl',{class:'amw-details'});
  for(const[label,value]of [['Proyecto',selected.title],['Estado',selected.status==='active'?'Activo':selected.status==='archived'?'Archivado':selected.status||'Sin definir'],['Cliente',client?.display_name||'Sin cliente asignado'],['Contacto',contact?.display_name||'Sin contacto asignado'],['Modalidad Northreach',ROUTE[selected.development_route]||'Por definir'],['Destino del inmueble',DISPOSITION[selected.disposition]||'Por decidir'],['Alta',timestampLabel(selected.created_at)],['Servicios de Amplify',services.length]])dl.append(el('dt',{text:label}),el('dd',{text:value}));
  root.append(card(selected.title||'Datos del proyecto',dl,button('Abrir proyecto',()=>onOpenProject?.(selected.id),true)));
 }
 function schedule(){
  const panel=card('Cronograma de Amplify',el('p',{class:'amw-muted',text:'Fechas registradas de los servicios y sus tareas. El avance de tareas no representa avance físico de obra.'}));
  const rows=services.filter(service=>service.active===true).map(service=>{
   const stageIds=new Set(stages.filter(stage=>stage.service_id===service.id).map(stage=>stage.id));
   const serviceTasks=tasks.filter(task=>stageIds.has(task.stage_id)&&task.status!=='not_applicable');
   const fromTasks=serviceTasks.flatMap(task=>[task.starts_on,task.due_on]).filter(validDay).sort();
   const start=validDay(service.start_on)?service.start_on:fromTasks[0]||null;
   const end=validDay(service.end_on)?service.end_on:fromTasks.at(-1)||null;
   return {service,start,end,taskRange:!validDay(service.start_on)||!validDay(service.end_on)};
  });
  const scheduled=rows.filter(row=>validDay(row.start)&&validDay(row.end)&&row.end>=row.start);
  if(!scheduled.length)panel.append(empty('Sin programación de fechas','Configura una fecha de inicio y los plazos del proceso para ver el cronograma.'));
  else{
   const first=Math.min(...scheduled.map(row=>dayNumber(row.start))),last=Math.max(...scheduled.map(row=>dayNumber(row.end))),span=Math.max(1,last-first+1);
   const legend=el('div',{class:'amw-gantt-scale'},el('span',{text:dayLabel(new Date(first*86400000).toISOString().slice(0,10))}),el('span',{text:dayLabel(new Date(last*86400000).toISOString().slice(0,10))}));panel.append(legend);
   const chart=el('div',{class:'amw-gantt','aria-label':'Gantt de servicios de Amplify'});
   for(const row of scheduled){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 1000 40');svg.setAttribute('role','img');svg.setAttribute('aria-label',row.service.title+': '+dayLabel(row.start)+' a '+dayLabel(row.end));const track=document.createElementNS(ns,'rect');track.setAttribute('x','0');track.setAttribute('y','12');track.setAttribute('width','1000');track.setAttribute('height','16');track.setAttribute('rx','8');track.setAttribute('class','amw-gantt-track');const bar=document.createElementNS(ns,'rect');bar.setAttribute('x',String((dayNumber(row.start)-first)/span*1000));bar.setAttribute('y','10');bar.setAttribute('width',String(Math.max(2,(dayNumber(row.end)-dayNumber(row.start)+1)/span*1000)));bar.setAttribute('height','20');bar.setAttribute('rx','7');bar.setAttribute('class','amw-gantt-bar');svg.append(track,bar);chart.append(el('div',{class:'amw-gantt-row'},el('div',{},el('strong',{text:row.service.title}),el('small',{text:projectName(row.service.project_id)})),el('div',{},svg,el('small',{text:dayLabel(row.start)+' → '+dayLabel(row.end)+(row.taskRange?' · Rango de fechas registradas':''),class:'amw-muted'}))));}
   panel.append(chart);
  }
  const unplanned=rows.filter(row=>!scheduled.includes(row));if(unplanned.length){panel.append(el('h4',{text:'Sin fechas completas'}));for(const row of unplanned)panel.append(el('p',{class:'amw-muted',text:row.service.title+' · '+projectName(row.service.project_id)}));}
  root.append(panel);
 }
 function files(kind){
  if(rawDocuments===null){pending(labelFor(kind),'No se pudo consultar la fuente de archivos. Vuelve a actualizar la información del portal.');return;}
  const photos=kind==='photos',rows=documents.filter(row=>photos?['image/png','image/jpeg'].includes(row.media_type):row.media_type==='application/pdf');
  const panel=card(photos?'Fotos registradas':'Documentos registrados',el('p',{class:'amw-muted',text:'Archivos autorizados de esta selección. Los archivos generales conservan su contexto de proyecto.'}));
  if(!rows.length)panel.append(empty(photos?'Todavía no hay fotos':'Todavía no hay documentos',photos?'Las imágenes PNG o JPEG que registres aparecerán aquí.':'Los documentos PDF que registres aparecerán aquí.'));
  else{const ul=el('ul',{class:'amw-list'});for(const row of rows){const general=row.service_id==null?'General del proyecto':'Amplify';ul.append(el('li',{},el('div',{},el('strong',{text:row.title||row.file_name||'Archivo'}),el('p',{class:'amw-muted',text:(row.file_name||'')+' · '+projectName(row.project_id)+' · '+general})),el('div',{class:'amw-list-side'},el('span',{class:'amw-badge',text:row.shared_with_client?'Compartido':'Interno'}),el('small',{text:timestampLabel(row.created_at)}))));}panel.append(ul);}
  panel.append(button('Ver archivos',openFiles));root.append(panel);
 }
 function clientContacts(){
  const linkedIds=[...new Set(scopeProjects.map(project=>project.client_id).filter(Boolean))];
  const panel=card('Clientes y contactos',el('p',{class:'amw-muted',text:'Personas y empresas vinculadas mediante los datos del proyecto. Esta lista no concede acceso al portal.'}));
  if(!linkedIds.length)panel.append(empty('Sin clientes vinculados','Asigna un cliente al proyecto para consultar aquí sus contactos.'));
  for(const id of linkedIds){const client=clients.get(id);if(!client)continue;const ownedProjects=scopeProjects.filter(project=>project.client_id===id),item=el('section',{class:'amw-contact'},el('h4',{text:client.display_name||'Cliente'}),el('p',{class:'amw-muted',text:[client.email,client.phone].filter(Boolean).join(' · ')||'Sin correo ni teléfono registrados'}),el('p',{class:'amw-muted',text:'Proyectos: '+ownedProjects.map(project=>project.title).join(', ')}));
   const rows=contacts.filter(contact=>contact.client_id===id);if(!rows.length)item.append(el('p',{class:'amw-muted',text:'Sin contactos adicionales registrados.'}));
   for(const contact of rows)item.append(el('div',{class:'amw-contact-row'},el('strong',{text:contact.display_name||'Contacto'}),el('span',{class:'amw-muted',text:[contact.role_label,contact.email,contact.phone].filter(Boolean).join(' · ')||'Sin datos adicionales'})));
   panel.append(item);
  }
  root.append(panel);
 }
 if(currentSection==='summary')summary();
 else if(currentSection==='job_details')jobDetails();
 else if(currentSection==='schedule')schedule();
 else if(currentSection==='tasks')root.append(card('Tareas de Amplify',el('p',{class:'amw-muted',text:'Tareas registradas en los servicios de Amplify de esta selección.'}),taskRows([...tasks].sort((a,b)=>(a.due_on||'9999').localeCompare(b.due_on||'9999')),12),button('Abrir tareas',openTasks,true)));
 else if(currentSection==='documents'||currentSection==='photos')files(currentSection);
 else if(currentSection==='client_contacts')clientContacts();
 else{
  const descriptions={
   daily_logs:'La bitácora diaria de obra aún no está conectada. Aquí se registrarán los reportes diarios cuando se habilite.',
   plans_specs:'Aún no existe una clasificación de planos y especificaciones. Consulta los archivos registrados del proyecto mientras se conecta esta sección.',
   client_updates:'Las actualizaciones al cliente todavía no están conectadas. Los cambios de tareas no se publican como actualizaciones automáticas.',
   videos:'La carga y reproducción de videos todavía no están habilitadas.',
   notification_history:'El historial de notificaciones todavía no está conectado.',
   invoices:'La consulta de facturas todavía no está conectada.',
   internal_users:'El directorio de usuarios internos todavía no está conectado.',
   subs_vendors:'El directorio de subcontratistas y proveedores todavía no está conectado.'
  };
  pending(labelFor(currentSection),descriptions[currentSection]||'Esta sección todavía no está conectada.',currentSection==='plans_specs'?button('Ver archivos',openFiles):null);
 }
 return root;
}
