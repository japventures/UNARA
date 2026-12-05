import {FIRMS} from '../1.3.0/model.mjs';

const STATUSES=Object.freeze([
 ['', 'Sin seleccionar'], ['undecided', 'Por definir'],
 ['contracted', 'Contratado'], ['active', 'Activo']
]);
const ALLOWED=new Set(STATUSES.map(([key])=>key));
const DEFAULTS=Object.freeze({
 vision_accounts:'Creación de empresa (NEF)',legalkey:'Visa E2',
 northreach:'Búsqueda de terreno',amplify:'Construcción de casa',
 umber:'Diseño interior',smartketing:'Marca / sitio web',
 casa_norte:'Administración de inmueble'
});
const MARKS=Object.freeze({
 vision_accounts:'VA',legalkey:'LK',northreach:'NR',amplify:'AM',
 umber:'UM',smartketing:'SM',casa_norte:'CN'
});
let nextSetupId=0;
const normalized=value=>({
 status:ALLOWED.has(value?.status)?value.status:'',
 title:typeof value?.title==='string'?value.title.trim():''
});
const same=(a,b)=>{const left=normalized(a),right=normalized(b);return left.status===right.status&&left.title===right.title;};
function rememberFocus(root,projectId){
 const active=root.ownerDocument.activeElement,previous=root.firstElementChild;
 if(!active||!root.contains(active)||previous?.getAttribute('data-project-id')!==projectId)return null;
 return {name:active.getAttribute('name'),action:active.getAttribute('data-ups-action'),heading:active.tagName==='H1',start:active.selectionStart,end:active.selectionEnd};
}
function restoreFocus(root,saved){
 if(!saved)return;
 let target=saved.name?[...root.querySelectorAll('[name]')].find(node=>node.name===saved.name):saved.action?[...root.querySelectorAll('[data-ups-action]')].find(node=>node.getAttribute('data-ups-action')===saved.action):saved.heading?root.querySelector('h1'):null;
 if(target?.matches(':disabled'))target=root.querySelector('h1');
 if(!target)return;target.focus();
 if(target.type==='text'&&Number.isInteger(saved.start)&&typeof target.setSelectionRange==='function')target.setSelectionRange(saved.start,saved.end);
}

/** Presentation only. The host owns the project, immutable baseline, revisions,
 * persistence and access checks. No reads or writes occur when this view mounts.
 */
export function renderProcessSetup({root,project,services=[],selections=[],draft=null,busy=false,message='',onDraft,onSave,onDone,onEditProject,onReset}={}){
 if(!root?.ownerDocument?.createElement||typeof root.replaceChildren!=='function')throw new TypeError('Falta el contenedor de procesos.');
 const doc=root.ownerDocument,projectId=typeof project?.id==='string'?project.id:'',focus=rememberFocus(root,projectId),prefix='ups-'+(++nextSetupId);
 const el=(tag,text,props={},...children)=>{
  const node=doc.createElement(tag);if(text!=null)node.textContent=String(text);
  for(const[key,value]of Object.entries(props)){if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}
  for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:doc.createTextNode(String(child)));
  return node;
 };
 const button=(text,action,props={})=>{
  const node=el('button',text,{type:'button',...props,disabled:busy||typeof action!=='function'});
  if(typeof action==='function')node.addEventListener('click',()=>{if(!node.disabled)action();});
  return node;
 };
 const firms=Object.entries(FIRMS),sourceIssues=[];
 const ownServices=(Array.isArray(services)?services:[]).filter(row=>row&&row.project_id===projectId&&Object.hasOwn(FIRMS,row.firm_key));
 const ownSelections=(Array.isArray(selections)?selections:[]).filter(row=>row&&row.project_id===projectId&&Object.hasOwn(FIRMS,row.firm_key));
 const baseline=new Map(),records=new Map();
 for(const[firm]of firms){
  const matching=ownSelections.filter(row=>row.firm_key===firm),legacy=ownServices.filter(row=>row.firm_key===firm);
  if(matching.length>1)sourceIssues.push('Hay más de una decisión registrada para '+FIRMS[firm]+'. Actualiza la información antes de guardar.');
  if(legacy.length>1)sourceIssues.push('Hay más de un servicio de '+FIRMS[firm]+' en este proyecto. Revisa la información antes de guardar.');
  const selection=matching.length===1?matching[0]:null,service=legacy.length===1?legacy[0]:null;
  if(selection&&(!ALLOWED.has(selection.status)||!selection.status))sourceIssues.push('El estado registrado de '+FIRMS[firm]+' necesita revisión.');
  const status=selection&&ALLOWED.has(selection.status)?selection.status:service?.active===true?'active':'';
  const title=selection?typeof selection.title==='string'?selection.title:'':service?typeof service.title==='string'?service.title:'':DEFAULTS[firm];
  baseline.set(firm,{status,title});
  records.set(firm,{selection:selection?{...selection}:null,service:service?{...service}:null});
 }
 const section=el('section',null,{class:'unara-process-setup','aria-label':'Procesos del proyecto','data-project-id':projectId});
 const steps=el('nav',null,{class:'ups-steps','aria-label':'Pasos de alta del proyecto'}),stepList=el('ol');
 const dataStep=button('1 · Datos del proyecto'+(projectId?' · Guardado':''),onEditProject,{'data-ups-action':'edit-project-step'});
 stepList.append(el('li',null,{},dataStep),el('li','2 · Procesos',{'aria-current':'step'}));steps.append(stepList);section.append(steps);
 const heading=el('header',null,{class:'ups-heading'});
 heading.append(el('div',null,{},el('h1','Activa los procesos del proyecto',{tabIndex:-1}),el('p',typeof project?.title==='string'&&project.title.trim()?project.title:'Proyecto')));
 heading.append(button('Editar datos',onEditProject,{class:'ups-edit secondary','data-ups-action':'edit-project'}));section.append(heading);
 section.append(el('p','Selecciona los procesos y su estado. No se guardan cambios hasta pulsar Guardar procesos.',{class:'ups-help'}));
 section.append(el('p','Por definir y Contratado registran la decisión y dejan el servicio inactivo. Activo habilita el servicio; las etapas y tareas se agregan después.',{class:'ups-status-help'}));
 if(message)section.append(el('p',message,{class:'ups-message',role:'status'}));
 if(!projectId)section.append(el('p','Guarda primero los datos del proyecto para elegir sus procesos.',{class:'ups-notice',role:'status'}));
 if(sourceIssues.length){
  const issues=el('div',null,{class:'ups-validation-summary',role:'alert'});
  for(const issue of sourceIssues)issues.append(el('p',issue));section.append(issues);
 }
 const form=el('form',null,{class:'ups-form'}),grid=el('div',null,{class:'ups-grid'}),controls=new Map();
 for(const[firm,name]of firms){
  const base=baseline.get(firm),incoming=draft&&typeof draft==='object'?draft[firm]:null;
  const value={
   status:incoming&&ALLOWED.has(incoming.status)?incoming.status:base.status,
   title:incoming&&typeof incoming.title==='string'?incoming.title:base.title
  };
  // This screen does not remove persisted decisions or services. Their state
  // can be changed explicitly to Por definir or Contratado instead.
  if(base.status&&!value.status)value.status=base.status;
  const card=el('section',null,{class:'ups-card','data-firm':firm});
  const labelId=prefix+'-'+firm+'-company',helpId=prefix+'-'+firm+'-help',errorId=prefix+'-'+firm+'-validation';
  card.setAttribute('aria-labelledby',labelId);
  card.append(el('div',null,{class:'ups-company-heading'},el('span',MARKS[firm],{class:'ups-company-mark','aria-hidden':'true'}),el('h2',name,{class:'ups-company-name',id:labelId})));
  const select=el('select',null,{name:'process_status_'+firm,'aria-label':'Estado del proceso de '+name,'aria-describedby':helpId+' '+errorId,disabled:busy||!projectId});
  for(const[key,text]of STATUSES)select.append(el('option',text,{value:key,selected:key===value.status,disabled:key===''&&Boolean(base.status)}));select.value=value.status;
  const title=el('input',null,{name:'process_title_'+firm,type:'text',maxLength:240,value:value.title,placeholder:DEFAULTS[firm],'aria-label':'Nombre del proceso de '+name,'aria-describedby':errorId,disabled:busy||!projectId});
  card.append(el('label',null,{class:'ups-field'},el('span','Estado'),select),el('label',null,{class:'ups-field'},el('span','Nombre del proceso'),title));
  const record=records.get(firm);
  if(record.service)card.append(el('p','Servicio existente: '+(record.service.active===true?'activo':'inactivo')+'.',{class:'ups-card-help'}));
  const help=el('p',null,{class:'ups-card-help',id:helpId}),validation=el('p',null,{class:'ups-card-validation',id:errorId});
  const edit=button('Editar datos del proyecto',onEditProject,{class:'ups-edit secondary','data-ups-action':'edit-project-'+firm});edit.hidden=true;
  card.append(help,validation,edit);grid.append(card);
  controls.set(firm,{card,select,title,help,validation,edit});
 }
 form.append(grid);
 const feedback=el('p',null,{class:'ups-dirty-state',role:'status'});form.append(feedback);
 const actions=el('div',null,{class:'ups-actions'});
 const save=el('button',busy?'Guardando…':'Guardar procesos',{type:'submit',class:'ups-save','data-ups-action':'save-processes'});
 const reset=button('Descartar cambios',onReset,{class:'ups-reset secondary','data-ups-action':'reset-processes'});
 const done=button('Ver proyecto',onDone,{class:'ups-done secondary','data-ups-action':'done-processes'});
 done.disabled=done.disabled||!projectId;actions.append(save,reset,done);form.append(actions);section.append(form);
 const capture=()=>Object.fromEntries([...controls].map(([firm,c])=>[firm,{status:c.select.value,title:c.title.value}]));
 function updateControls(){
  const values=capture(),entries=[];let changes=0,invalid=0;
  for(const[firm,c]of controls){
   const value=normalized(values[firm]),selected=Boolean(value.status),errors=[];
   if(selected){
    if(!value.title)errors.push('Escribe el nombre del proceso.');
    if(value.title.length>240||/[\u0000-\u001f\u007f]/.test(value.title))errors.push('El nombre debe tener hasta 240 caracteres y no contener saltos de línea.');
    if(value.status==='active'&&firm==='northreach'&&!['shovel_ready','from_scratch'].includes(project?.development_route))errors.push('Define Shovel Ready o Desde cero en los datos del proyecto antes de activar Northreach.');
    if(['contracted','active'].includes(value.status)&&firm==='casa_norte'&&project?.disposition!=='retain')errors.push('Para contratar o activar Casa Norte, selecciona Conservar como destino del inmueble en los datos del proyecto.');
    if(!same(value,baseline.get(firm)))changes++;
    entries.push({firm_key:firm,status:value.status,title:value.title,expected_revision:records.get(firm).selection?.revision||0});
   }
   if(errors.length)invalid++;
   c.card.setAttribute('data-selected',String(selected));c.card.setAttribute('data-invalid',String(errors.length>0));
   c.select.setAttribute('aria-invalid',String(errors.length>0));c.title.setAttribute('aria-invalid',String(selected&&(!value.title||value.title.length>240||/[\u0000-\u001f\u007f]/.test(value.title))));
   c.validation.textContent=errors.join(' ');
   c.help.textContent=value.status==='undecided'?'Registra que el proceso está por definir y deja su servicio inactivo.':value.status==='contracted'?'Registra el proceso como contratado y deja su servicio inactivo. No crea tareas.':value.status==='active'?'Habilita el servicio. No se crean etapas ni tareas automáticamente.':'Selecciona un estado para incluir este proceso.';
   c.edit.hidden=!((value.status==='active'&&firm==='northreach'&&!['shovel_ready','from_scratch'].includes(project?.development_route))||(['contracted','active'].includes(value.status)&&firm==='casa_norte'&&project?.disposition!=='retain'));
  }
  save.disabled=busy||!projectId||!entries.length||!changes||Boolean(invalid)||Boolean(sourceIssues.length)||typeof onSave!=='function';
  feedback.textContent=!entries.length?'Ningún proceso seleccionado.':invalid?'Revisa los datos indicados antes de guardar.':changes?entries.length+' procesos seleccionados · cambios sin guardar.':entries.length+' procesos seleccionados · sin cambios por guardar.';
  return {entries,changes,invalid};
 }
 for(const c of controls.values()){
  const changed=()=>{if(busy)return;onDraft?.(capture());updateControls();};
  c.select.addEventListener('change',changed);c.title.addEventListener('input',changed);
 }
 form.addEventListener('submit',event=>{
  event.preventDefault();const result=updateControls();
  if(save.disabled)return;
  onSave?.(result.entries.map(entry=>({...entry})));
 });
 updateControls();root.replaceChildren(section);restoreFocus(root,focus);
}
