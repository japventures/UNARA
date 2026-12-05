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
let nextSetupId=0;
const normalized=value=>({
 status:ALLOWED.has(value?.status)?value.status:'',
 title:typeof value?.title==='string'?value.title.trim():''
});
const same=(a,b)=>{const left=normalized(a),right=normalized(b);return left.status===right.status&&left.title===right.title;};
function rememberFocus(root,projectId){
 const active=root.ownerDocument.activeElement,previous=root.firstElementChild;
 if(previous?.getAttribute('data-project-id')!==projectId)return null;
 const inside=Boolean(active&&root.contains(active));
 return {inside,name:inside?active.getAttribute('name'):null,action:inside?active.getAttribute('data-ups-action'):null,value:inside?active.value:null,heading:inside&&active.tagName==='H1',start:inside?active.selectionStart:null,end:inside?active.selectionEnd:null,details:[...previous.querySelectorAll('[data-ups-details][open]')].map(node=>node.getAttribute('data-ups-details'))};
}
function restoreFocus(root,saved){
 if(!saved)return;
 for(const details of root.querySelectorAll('[data-ups-details]'))details.open=saved.details.includes(details.getAttribute('data-ups-details'));
 if(!saved.inside)return;
 let target=saved.name?[...root.querySelectorAll('[name]')].find(node=>node.name===saved.name&&(node.type!=='radio'||node.value===saved.value)):saved.action?[...root.querySelectorAll('[data-ups-action]')].find(node=>node.getAttribute('data-ups-action')===saved.action):saved.heading?root.querySelector('h1'):null;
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
 const dataStep=button('✓ Datos del proyecto',onEditProject,{'data-ups-action':'edit-project-step'});
 stepList.append(el('li',null,{},dataStep),el('li','2 · Procesos',{'aria-current':'step'}));steps.append(stepList);section.append(steps);
 const heading=el('header',null,{class:'ups-heading'});
 heading.append(el('div',null,{},el('p',typeof project?.title==='string'&&project.title.trim()?project.title:'Proyecto',{class:'ups-kicker'}),el('h1','Elige los procesos',{tabIndex:-1}),el('p','¿Qué trabajaremos con este cliente? Elige un estado por empresa.',{class:'ups-help'})));
 heading.append(button('Editar proyecto',onEditProject,{class:'ups-edit secondary','data-ups-action':'edit-project'}));section.append(heading);
 const guide=el('details',null,{class:'ups-guide','data-ups-details':'guide'},el('summary','¿Qué significa cada estado?',{'data-ups-action':'guide'}));
 guide.append(el('div',null,{class:'ups-guide-content'},el('p',null,{},el('strong','Por definir. '),'Aún estás evaluando el proceso.'),el('p',null,{},el('strong','Contratado. '),'Ya está acordado, pero su servicio sigue inactivo.'),el('p',null,{},el('strong','Activo. '),'Habilita el servicio. Las etapas y tareas se agregan después.')));section.append(guide);
 if(message)section.append(el('p',message,{class:'ups-message',role:'status'}));
 if(!projectId)section.append(el('p','Guarda primero los datos del proyecto para elegir sus procesos.',{class:'ups-notice',role:'status'}));
 if(sourceIssues.length){
  const issues=el('div',null,{class:'ups-validation-summary',role:'alert'});
  for(const issue of sourceIssues)issues.append(el('p',issue));section.append(issues);
 }
 const brands={
  vision_accounts:{src:'/logos/vision-accounts.png',box:'95 85 370 375',width:1201,height:601},
  legalkey:{src:'/logos/legal-key.png',box:'-2 -2 46 56',width:169,height:52},
  northreach:{src:'/logos/northreach.png',box:'0 0 160 120',width:843,height:120},
  amplify:{src:'/logos/amplify.png',box:'0 0 320 300',width:956,height:300},
  smartketing:{src:new URL('../1.3.2/smartketing.png',import.meta.url).href,box:'45 43 265 315',width:831,height:392}
 };
 const mark=firm=>{
  const holder=el('span',null,{class:'ups-company-mark','aria-hidden':'true'}),brand=brands[firm];
  if(!brand){holder.append(el('img',null,{src:'/logos/normalized-'+(firm==='casa_norte'?'casa-norte':firm)+'.svg',alt:'',width:28,height:28}));return holder;}
  const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),image=doc.createElementNS(ns,'image');
  svg.setAttribute('viewBox',brand.box);svg.setAttribute('width','28');svg.setAttribute('height','28');svg.setAttribute('focusable','false');
  for(const[key,value]of Object.entries({href:brand.src,width:brand.width,height:brand.height}))image.setAttribute(key,String(value));
  if(firm==='legalkey'){
   const defs=doc.createElementNS(ns,'defs'),filter=doc.createElementNS(ns,'filter'),tint=doc.createElementNS(ns,'feColorMatrix'),id=prefix+'-lk-blue';
   filter.setAttribute('id',id);filter.setAttribute('color-interpolation-filters','sRGB');tint.setAttribute('type','matrix');tint.setAttribute('values','0 0 0 0 0.070588 0 0 0 0 0.2 0 0 0 0 0.294118 0 0 0 1 0');filter.append(tint);defs.append(filter);svg.append(defs);image.setAttribute('filter','url(#'+id+')');
  }
  svg.append(image);holder.append(svg);return holder;
 };
 const form=el('form',null,{class:'ups-form'}),grid=el('div',null,{class:'ups-grid'}),controls=new Map();
 for(const[firm,name]of firms){
  const base=baseline.get(firm),incoming=draft&&typeof draft==='object'?draft[firm]:null;
  const value={status:incoming&&ALLOWED.has(incoming.status)?incoming.status:base.status,title:incoming&&typeof incoming.title==='string'?incoming.title:base.title};
  if(base.status&&!value.status)value.status=base.status;
  const card=el('section',null,{class:'ups-card','data-firm':firm});
  const labelId=prefix+'-'+firm+'-company',helpId=prefix+'-'+firm+'-help',errorId=prefix+'-'+firm+'-validation';card.setAttribute('aria-labelledby',labelId);
  const clear=button('Quitar',()=>{
   if(busy||base.status)return;value.status='';for(const radio of radios)radio.checked=false;details.open=false;onDraft?.(capture());updateControls();radios[0]?.focus();
  },{class:'ups-clear','aria-label':'Quitar selección de '+name,'data-ups-action':'clear-'+firm});clear.hidden=!value.status||Boolean(base.status);
  card.append(el('div',null,{class:'ups-company-heading'},mark(firm),el('h2',name,{class:'ups-company-name',id:labelId}),clear));
  const titlePreview=el('p',value.title||DEFAULTS[firm],{class:'ups-process-title'});card.append(titlePreview);
  const group=el('fieldset',null,{class:'ups-statuses','aria-describedby':helpId+' '+errorId});group.append(el('legend','Estado del proceso de '+name,{class:'ups-sr-only'}));const radios=[];
  for(const[key,text]of STATUSES.filter(([key])=>key)){
   const radio=el('input',null,{type:'radio',name:'process_status_'+firm,value:key,checked:key===value.status,disabled:busy||!projectId});
   radio.addEventListener('change',()=>{if(busy||!radio.checked)return;value.status=key;onDraft?.(capture());updateControls();});radios.push(radio);
   group.append(el('label',null,{class:'ups-status-option'},radio,el('span',text)));
  }
  card.append(group);
  const help=el('p',null,{class:'ups-card-help',id:helpId}),validation=el('p',null,{class:'ups-card-validation',id:errorId});
  const details=el('details',null,{class:'ups-personalize','data-ups-details':firm});
  const title=el('input',null,{name:'process_title_'+firm,type:'text',maxLength:240,value:value.title,placeholder:DEFAULTS[firm],'aria-label':'Nombre del proceso de '+name,'aria-describedby':errorId,disabled:busy||!projectId});
  details.append(el('summary','Personalizar nombre',{'data-ups-action':'personalize-'+firm}),el('label',null,{class:'ups-field'},el('span','Nombre del proceso'),title));
  const edit=button('Editar datos del proyecto',onEditProject,{class:'ups-edit ups-inline-link secondary','data-ups-action':'edit-project-'+firm});edit.hidden=true;
  card.append(help,validation,edit,details);grid.append(card);
  controls.set(firm,{card,value,radios,title,titlePreview,help,validation,edit,details,clear});
 }
 form.append(grid);
 const actions=el('div',null,{class:'ups-actions'}),feedback=el('div',null,{class:'ups-feedback',role:'status','aria-live':'polite'}),count=el('strong'),feedbackText=el('p');feedback.append(count,feedbackText);
 const actionButtons=el('div',null,{class:'ups-action-buttons'});
 const save=el('button',busy?'Procesando…':'Guardar procesos',{type:'submit',class:'ups-save','data-ups-action':'save-processes'});
 const reset=button('Descartar',onReset,{class:'ups-reset secondary','data-ups-action':'reset-processes'});
 const done=button('Ver proyecto',onDone,{class:'ups-done secondary','data-ups-action':'done-processes'});
 done.disabled=done.disabled||!projectId;actionButtons.append(reset,done,save);actions.append(feedback,actionButtons);form.append(actions);section.append(form);
 const capture=()=>Object.fromEntries([...controls].map(([firm,c])=>[firm,{status:c.value.status,title:c.title.value}]));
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
   c.card.setAttribute('data-status',value.status);for(const radio of c.radios)radio.setAttribute('aria-invalid',String(errors.length>0));c.title.setAttribute('aria-invalid',String(selected&&(!value.title||value.title.length>240||/[\u0000-\u001f\u007f]/.test(value.title))));
   c.validation.textContent=errors.join(' ');
   c.help.textContent=value.status==='undecided'?'Pendiente de decidir.':value.status==='contracted'?'Acordado · servicio aún inactivo.':value.status==='active'?(records.get(firm).service?.active===true&&baseline.get(firm).status==='active'?'Servicio activo.':'Se habilitará el servicio al guardar.'):'Elige un estado para incluirlo.';
   c.clear.hidden=!selected||Boolean(baseline.get(firm).status);c.details.hidden=!selected;c.titlePreview.textContent=values[firm].title.trim()||DEFAULTS[firm];
   c.edit.hidden=!((value.status==='active'&&firm==='northreach'&&!['shovel_ready','from_scratch'].includes(project?.development_route))||(['contracted','active'].includes(value.status)&&firm==='casa_norte'&&project?.disposition!=='retain'));
  }
  save.disabled=busy||!projectId||!entries.length||!changes||Boolean(invalid)||Boolean(sourceIssues.length)||typeof onSave!=='function';
  const totals={active:0,contracted:0,undecided:0};for(const entry of entries)totals[entry.status]++;
  count.textContent=!entries.length?'Tu selección':entries.length+(entries.length===1?' proceso seleccionado':' procesos seleccionados');
  feedbackText.textContent=busy?'Consultando y confirmando datos…':sourceIssues.length?'Actualiza la información antes de guardar.':!entries.length?'Elige al menos un estado para continuar.':invalid?'Revisa los datos indicados en las tarjetas.':changes?totals.active+' activos · '+totals.contracted+' contratados · '+totals.undecided+' por definir. Cambios sin guardar.':'Todo al día. No hay cambios por guardar.';
  return {entries,changes,invalid};
 }
 for(const c of controls.values()){
  const changed=()=>{if(busy)return;onDraft?.(capture());updateControls();};
  c.title.addEventListener('input',changed);
 }
 form.addEventListener('submit',event=>{
  event.preventDefault();const result=updateControls();
  if(save.disabled)return;
  onSave?.(result.entries.map(entry=>({...entry})));
 });
 updateControls();root.replaceChildren(section);restoreFocus(root,focus);
}
