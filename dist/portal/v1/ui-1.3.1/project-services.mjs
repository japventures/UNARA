import {createCompanyFolderMark} from '../1.5.14/company-folder-marks.mjs';
import {formatServiceDuration} from '../1.5.35/duration-weeks.mjs';
import {FIRMS,progress,serviceTasks} from '../1.3.0/model.mjs';
const SHORT={vision_accounts:'VA',legalkey:'LK',northreach:'NR',amplify:'AM',smartketing:'SM',umber:'UMBER',casa_norte:'Casa Norte'};
const VISIBLE_FIRMS=Object.freeze(Object.fromEntries(Object.entries(FIRMS).filter(([key])=>key!=='casa_norte')));
const STATES={undecided:'Por definir',contracted:'Contratado',active:'Activo'};
const counts=t=>({stages:t.stages.length,tasks:t.stages.reduce((n,s)=>n+s.tasks.length,0)});
export function renderProjectServices({document,project,templates=[],instances=[],services=[],stages=[],tasks=[],incomplete=false,view={},busy=false,message='',onViewChange,onAdd,onUpdate,onTasks,onEditProject,onCatalog,onRequestAdd,onManageService,canManageService,allowedFirmKeys=null}={}){
 const availableFirms=Object.fromEntries(Object.entries(VISIBLE_FIRMS).filter(([key])=>!Array.isArray(allowedFirmKeys)||allowedFirmKeys.includes(key)));templates=templates.filter(row=>Object.hasOwn(availableFirms,row.firm_key));
 if(view.firm!=='all'&&view.firm&&!Object.hasOwn(availableFirms,view.firm)||view.draft?.firm_key&&!Object.hasOwn(availableFirms,view.draft.firm_key))view={...view,firm:'all',draft:{}};
 const el=(tag,props={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:document.createTextNode(String(c)));return n;};
 const button=(label,fn,cls='ps-secondary')=>{const n=el('button',{type:'button',text:label,class:cls,disabled:busy||typeof fn!=='function'});n.addEventListener('click',()=>{if(!n.disabled)fn();});return n;};
 const local={firm:view.firm||'all',addOpen:typeof onAdd==='function'&&view.addOpen===true,draft:{firm_key:'',template_id:'',state:'',start_on:'',...view.draft},edits:structuredClone(view.edits||{})};
 const remember=()=>onViewChange?.(structuredClone(local));
 const root=el('section',{class:'unara-project-services','aria-label':'Servicios del proyecto'});
 const header=el('header',{class:'ps-header'},el('div',{},el('h2',{text:'Servicios'}),el('p',{text:project.title+' · Elige una empresa y un servicio del catálogo.',class:'ps-muted'})),el('div',{class:'ps-header-actions'},button('Editar proyecto',onEditProject),button('Configurar catálogo',typeof onCatalog==='function'?()=>onCatalog(null):undefined),button('Agregar servicio',typeof onRequestAdd==='function'?onRequestAdd:typeof onAdd==='function'?toggleAddPanel:undefined,'ps-primary')));root.append(header);
 if(message)root.append(el('p',{role:'status',class:'ps-message',text:message}));
 const folders=el('nav',{'aria-label':'Filtrar servicios por empresa',class:'ps-folders'}),list=el('div',{class:'ps-list'});
 const own=services.filter(s=>s.project_id===project.id&&s.firm_key!=='casa_norte'),ownInstances=new Map(instances.map(x=>[x.service_id,x]));
 for(const[key,label]of [['all','Todos'],...Object.entries(VISIBLE_FIRMS)]){const allowed=key==='all'||Object.hasOwn(availableFirms,key),n=button(label,allowed?()=>{local.firm=key;remember();renderList();for(const b of folders.children)b.setAttribute('aria-pressed',String(b===n));}:undefined,'ps-folder');n.title=allowed?label:label+' · Sin acceso';n.setAttribute('aria-pressed',String(local.firm===key));n.setAttribute('aria-label',n.title);const mark=createCompanyFolderMark(document,key);if(mark){n.replaceChildren(mark);if(key!=='umber')n.append(el('span',{text:label}));}folders.append(n);}
 const addPanel=el('section',{class:'ps-add-panel',hidden:!local.addOpen,'aria-label':'Agregar un servicio del catálogo'}),form=el('form',{class:'ps-add-form'});form.noValidate=true;
 const field=(label,node)=>el('label',{class:'ps-field'},el('span',{text:label}),node);
 const company=el('select',{'aria-label':'Empresa del servicio',disabled:busy}),template=el('select',{'aria-label':'Servicio del catálogo',disabled:true});company.append(el('option',{value:'',text:'Selecciona una empresa'}));for(const[key,name]of Object.entries(VISIBLE_FIRMS))company.append(el('option',{value:key,text:SHORT[key]+' · '+name,disabled:!Object.hasOwn(availableFirms,key)}));company.value=local.draft.firm_key;
 const state=el('select',{'aria-label':'Estado del servicio',disabled:busy},el('option',{value:'',text:'Selecciona un estado'}),...Object.entries(STATES).map(([value,text])=>el('option',{value,text})));state.value=local.draft.state;
 const start=el('input',{type:'date','aria-label':'Fecha de inicio del servicio',value:local.draft.start_on,disabled:busy});
 const preview=el('div',{class:'ps-preview'}),feedback=el('p',{role:'alert',class:'ps-error',hidden:true}),submit=el('button',{type:'submit',class:'ps-primary',text:'Agregar al proyecto',disabled:busy});
 const configure=button('Configurar esta plantilla',typeof onCatalog==='function'?()=>onCatalog(template.value||null):undefined,'ps-text-button');configure.hidden=true;
 function toggleAddPanel(){
  local.addOpen=!local.addOpen;
  if(local.addOpen){
   const firm=Object.hasOwn(availableFirms,local.firm)?local.firm:'';
   if(local.draft.firm_key!==firm){
    local.draft.firm_key=firm;
    local.draft.template_id='';
   }
   company.value=firm;
   syncTemplateOptions();
  }
  addPanel.hidden=!local.addOpen;
  remember();
  if(local.addOpen)company.focus();
 }
 function syncTemplateOptions(){const options=templates.filter(x=>x.active!==false&&x.firm_key===company.value);template.replaceChildren(el('option',{value:'',text:options.length?'Selecciona un servicio':'No hay servicios configurados'}),...options.map(x=>el('option',{value:x.id,text:x.title+(x.published?'':' · Borrador')})));template.value=options.some(x=>x.id===local.draft.template_id)?local.draft.template_id:'';local.draft.template_id=template.value;template.disabled=busy||!options.length;syncPreview();}
 function syncPreview(){const selected=templates.find(x=>x.id===template.value);preview.replaceChildren();configure.hidden=!selected;if(selected){const n=counts(selected);preview.append(el('strong',{text:selected.code+' · '+selected.title}),el('p',{text:n.stages+' etapas · '+n.tasks+' tareas · '+formatServiceDuration(selected.duration_days)}));if(!selected.published)preview.append(el('p',{class:'ps-muted',text:'Esta base está en borrador. Revísala y publícala en Configuración antes de agregarla al proyecto.'}));preview.append(el('p',{class:'ps-muted',text:'Las fechas se calculan sólo cuando están configurados el inicio y los plazos de cada etapa y tarea.'}));}submit.disabled=busy||!selected?.published;feedback.hidden=true;}
 company.addEventListener('change',()=>{if(!Object.hasOwn(availableFirms,company.value))return;local.draft.firm_key=company.value;local.draft.template_id='';syncTemplateOptions();remember();});template.addEventListener('change',()=>{local.draft.template_id=template.value;syncPreview();remember();});state.addEventListener('change',()=>{local.draft.state=state.value;feedback.hidden=true;remember();});start.addEventListener('change',()=>{local.draft.start_on=start.value;remember();});
 form.append(el('h3',{text:'Agregar servicio'}),el('div',{class:'ps-form-grid'},field('Empresa',company),field('Servicio',template),field('Estado',state),field('Inicio · opcional',start)),preview,configure,feedback,el('div',{class:'ps-form-actions'},button('Cancelar',()=>{local.addOpen=false;remember();addPanel.hidden=true;}),submit));
 form.addEventListener('submit',event=>{event.preventDefault();if(busy||typeof onAdd!=='function')return;const picked=templates.find(x=>x.id===template.value&&x.firm_key===company.value&&x.active!==false);let error=!picked?'Selecciona empresa y servicio.':!Object.hasOwn(STATES,state.value)?'Selecciona el estado del servicio.':!picked.published?'Publica la plantilla en Configuración antes de agregar este servicio.':state.value==='active'&&!project.client_id?'Vincula un cliente al proyecto antes de activar sus servicios.':null;if(error){feedback.textContent=error;feedback.hidden=false;return;}remember();onAdd?.(picked,{state:state.value,start_on:start.value||null});});addPanel.append(form);syncTemplateOptions();root.append(addPanel,folders,list);
 function renderList(){list.replaceChildren();const rows=own.filter(x=>local.firm==='all'||x.firm_key===local.firm).sort((a,b)=>Number(b.active)-Number(a.active)||a.title.localeCompare(b.title,'es'));
  if(!rows.length&&incomplete)return;
  if(!rows.length){list.append(el('div',{class:'ps-empty'},el('h3',{text:'Todavía no hay servicios en esta selección'}),el('p',{text:'Agrega los servicios contratados o déjalos por definir.'})));return;}
  for(const service of rows){const instance=ownInstances.get(service.id),templateSource=instance?.snapshot||templates.find(x=>x.id===service.template_id),stateLabel=instance?.state||(service.active?'active':'inactive'),serviceStages=stages.filter(x=>x.service_id===service.id),serviceRows=serviceTasks({services,stages,tasks},service.id),p=progress(serviceRows);
   const card=el('article',{class:'ps-service-card'},el('div',{class:'ps-service-heading'},el('div',{},el('p',{class:'ps-kicker',text:FIRMS[service.firm_key]}),el('h3',{text:service.title})),el('span',{class:'ps-state ps-state--'+stateLabel,text:STATES[stateLabel]||'Inactivo · alcance sin definir'})),el('p',{class:'ps-muted',text:instance?.materialized===false?(instance.planned?instance.planned.stages+' etapas · '+instance.planned.tasks+' tareas previstas. ':'')+'Se generan al activar el servicio.':serviceStages.length+' etapas · '+serviceRows.length+' tareas'+(p.percent===null?'':' · '+p.percent+'% completado')}));
   const dates=[service.start_on && 'Inicio '+service.start_on,service.end_on && 'Fin '+service.end_on].filter(Boolean).join(' · ');card.append(el('p',{class:'ps-muted',text:dates||'Sin programación de fechas'}));
   const controls=el('div',{class:'ps-service-actions'},button('Ver tareas',service.active&&typeof onTasks==='function'?()=>onTasks(service.id):undefined,'ps-text-button'));
   if(typeof onManageService==='function')controls.append(button('✎ Editar servicio',(typeof canManageService!=='function'||canManageService(service)===true)?()=>onManageService(service):undefined,'ps-text-button'));
   else if(instance&&templateSource){const details=el('details',{class:'ps-manage'}),summary=el('summary',{class:'ps-edit-service'},el('span',{'aria-hidden':'true',text:'✎'}),el('span',{text:'Editar servicio'}));details.append(summary);const edit=local.edits[service.id]||{state:stateLabel,start_on:service.start_on||'',revision:service.revision};local.edits[service.id]=edit;
    const pick=el('select',{'aria-label':'Estado de '+service.title,disabled:busy},...Object.entries(STATES).map(([value,text])=>el('option',{value,text})));pick.value=edit.state;
    const date=el('input',{type:'date','aria-label':'Inicio de '+service.title,value:edit.start_on,disabled:busy||instance.materialized===true});pick.addEventListener('change',()=>{edit.state=pick.value;remember();});date.addEventListener('change',()=>{edit.start_on=date.value;remember();});
    details.append(field('Estado',pick),field('Fecha de inicio',date));if(instance.materialized)details.append(el('p',{class:'ps-muted',text:'La plantilla ya se cargó. Sus etapas y tareas se conservan; las fechas de tareas se ajustan desde Tareas.'}));
    details.append(button('Guardar cambios',()=>onUpdate?.({...service,revision:edit.revision},{...templateSource,id:instance.template_id,revision:instance.template_revision},{state:pick.value,start_on:date.value||null}), 'ps-primary'));controls.append(details);
   }else controls.append(button('✎ Editar servicio',typeof onManageService==='function'&&(typeof canManageService!=='function'||canManageService(service)===true)?()=>onManageService(service):undefined,'ps-text-button'));card.append(controls);list.append(card);
  }
 }
 renderList();return root;
}
