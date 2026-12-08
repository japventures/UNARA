import {renderClientPicker} from '../1.5.47/client-picker.mjs';
import {title} from '../1.3.0/model.mjs';

const ROUTES=[['','Por definir','Aún no se ha elegido la modalidad.'],['shovel_ready','Shovel Ready','Terreno preparado para iniciar.'],['from_scratch','Desde cero','Desarrollo del terreno desde el inicio.']];
const DESTINATIONS=[['undecided','Por decidir','El destino se decidirá más adelante.'],['sell','Vender','El proyecto se orienta a la venta.'],['retain','Conservar','El inmueble permanecerá en propiedad.']];
const initialValues=project=>({title:project.title??'',development_route:project.development_route??'',disposition:project.disposition??'undecided',client_id:project.client_id||'',contact_id:project.contact_id||''});

/** Project metadata editor. The host owns the draft, write and navigation. */
export function renderProjectEditor({document,project,values={},busy=false,clients=[],contacts=[],clientDraft={},onClientDraft,onCreateClient,onCreateContact,onStartCreateClient,onDraft,onSubmit,onBack,onDiscard,message='',renderBinding,onCanonicalSelectionChange,initialSelection=null}={}){
 if(!document?.createElement||!project||typeof project!=='object')throw new TypeError('Faltan los datos del proyecto.');
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const [key,value]of Object.entries(props)){if(key==='text')node.textContent=String(value??'');else if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const canonical=initialValues(project);
 // Presentation baseline is supplied from the confirmed canonical picker.
 // Keep the actual raw project untouched for the controller's tuple/CAS proof.
 if(initialSelection&&typeof initialSelection==='object'&&Object.hasOwn(initialSelection,'client_id')&&Object.hasOwn(initialSelection,'contact_id')){
  const client_id=initialSelection.client_id||'',contact_id=initialSelection.contact_id||'';
  const known=clients.some(row=>row.id===client_id)&&(!contact_id||contacts.some(row=>row.id===contact_id&&row.client_id===client_id));
  const unassigned=project.client_id===null&&project.contact_id===null&&!client_id&&!contact_id;
  if(known||unassigned)Object.assign(canonical,{client_id,contact_id});
 }
 const draft={...canonical,...Object.fromEntries(Object.keys(canonical).filter(key=>Object.hasOwn(values??{},key)).map(key=>[key,values[key]??'']))};
 const root=el('section',{class:'unara-project-editor','aria-label':'Datos del proyecto','aria-busy':busy?'true':'false'});
 const form=el('form',{class:'pe-form'});form.noValidate=true;
 const step=(number,label,current)=>el('li',{'aria-current':current?'step':'false'},el('span',{class:'pe-step-number',text:number,'aria-hidden':'true'}),el('span',{text:label}));
 const steps=el('nav',{class:'pe-steps','aria-label':'Configuración del expediente'},el('ol',{},step('1','Datos',true),step('2','Servicios',false)));
 const heading=el('header',{class:'pe-header'},el('div',{},el('p',{class:'pe-kicker',text:'Configurar expediente'}),el('h1',{text:'Datos del proyecto'}),el('p',{class:'pe-muted',text:'Actualiza la información general antes de revisar los procesos.'})));
 const feedback=el('p',{class:'pe-feedback',role:'alert',hidden:true});
 const input=el('input',{type:'text',name:'title',id:'pe-project-title',value:String(draft.title??''),required:true,maxLength:240,autocomplete:'off',disabled:busy,'aria-describedby':'pe-name-help'});
 const nameHelp=el('p',{id:'pe-name-help',class:'pe-help',text:'Escribe el nombre con el que el equipo identifica el expediente.'});
 const nameGroup=el('div',{class:'pe-name-group'},el('label',{htmlFor:'pe-project-title',class:'pe-field-label',text:'Nombre del proyecto *'}),input,nameHelp);
 let clientValue={client_id:draft.client_id||null,contact_id:draft.contact_id||null};
 const bindingSlot=el('section',{class:'pe-binding-slot'});
 function updateBinding(){const node=typeof renderBinding==='function'?renderBinding({document,values:{...clientValue},busy}):null;bindingSlot.replaceChildren(...(node?.nodeType?[node]:[]));}
 const picker=renderClientPicker({document,clients,contacts,value:clientValue,busy,draft:clientDraft,onDraft:onClientDraft,onCreateClient,onCreateContact,onStartCreateClient,onChange:next=>{clientValue={...next};onCanonicalSelectionChange?.({...clientValue});updateBinding();remember();}});
 updateBinding();
 const radioGroups=[];
 function choiceGroup(name,legend,help,options,current){
  const fields=[],tiles=options.map(([value,label,description],index)=>{
   const radio=el('input',{type:'radio',name,value,id:`pe-${name}-${index}`,checked:current===value,required:true,disabled:busy});fields.push(radio);
   return el('label',{class:'pe-option',htmlFor:radio.id},radio,el('span',{class:'pe-option-copy'},el('strong',{text:label}),el('small',{text:description})));
  });
  const fieldset=el('fieldset',{class:'pe-choice-group',disabled:busy},el('legend',{text:legend}),el('p',{class:'pe-help',text:help}),el('div',{class:'pe-options'},tiles));
  const group={name,fieldset,fields,value:()=>fields.find(field=>field.checked)?.value??null};radioGroups.push(group);return group;
 }
 const route=choiceGroup('development_route','Modalidad Northreach','Elige una sola modalidad para este proyecto.',ROUTES,String(draft.development_route??''));
 const destination=choiceGroup('disposition','Destino del inmueble','Esta decisión ayuda a identificar los servicios que corresponden al expediente.',DESTINATIONS,String(draft.disposition??''));
 const card=el('div',{class:'pe-card'},picker,bindingSlot,nameGroup,el('div',{class:'pe-choice-grid'},route.fieldset,destination.fieldset));
 const currentValues=()=>({title:input.value,development_route:route.value(),disposition:destination.value(),client_id:clientValue.client_id||'',contact_id:clientValue.contact_id||''});
 const changed=()=>Object.entries(currentValues()).some(([key,value])=>value!==canonical[key]);
 const back=el('button',{type:'button',class:'pe-secondary','data-pe-action':'back',text:'Volver a servicios',disabled:busy||typeof onBack!=='function'});
 const discard=el('button',{type:'button',class:'pe-discard','data-pe-action':'discard',text:'Descartar cambios',disabled:busy||!changed()||typeof onDiscard!=='function'});
 const submit=el('button',{type:'submit',class:'pe-primary','data-pe-action':'save',text:busy?'Guardando…':'Guardar datos',disabled:busy||typeof onSubmit!=='function'});
 const state=el('p',{class:'pe-draft',role:'status',text:changed()?'Cambios sin guardar.':'Sin cambios pendientes.'});
 let validationShown=false;
 function reportValidity({focus=false}={}){
  const payload=currentValues();let invalid=null,error='';
  input.removeAttribute('aria-invalid');for(const group of radioGroups)group.fieldset.removeAttribute('aria-invalid');
  try{payload.title=title(payload.title,240);}catch(cause){invalid=input;error=cause?.message||'Escribe un nombre válido.';input.setAttribute('aria-invalid','true');}
  if(!invalid&&!ROUTES.some(([value])=>value===payload.development_route)){invalid=route.fields[0];error='Selecciona la modalidad de Northreach.';route.fieldset.setAttribute('aria-invalid','true');}
  if(!invalid&&!DESTINATIONS.some(([value])=>value===payload.disposition)){invalid=destination.fields[0];error='Selecciona el destino del inmueble.';destination.fieldset.setAttribute('aria-invalid','true');}
  const preservesUnassigned=project.client_id===null&&project.contact_id===null&&!payload.client_id&&!payload.contact_id;
  if(!invalid&&!preservesUnassigned&&!clients.some(row=>row.id===payload.client_id)){invalid=picker.querySelector('input[type=search]')||input;error='Selecciona o crea un cliente para este proyecto.';}
  if(!invalid&&payload.contact_id&&!contacts.some(row=>row.id===payload.contact_id&&row.client_id===payload.client_id)){invalid=picker.querySelector('select')||input;error='El contacto no corresponde al cliente seleccionado.';}
  feedback.textContent=error;feedback.hidden=!invalid;
  if(focus&&invalid)invalid.focus?.();return invalid?null:payload;
 }
 function remember(){if(busy)return;const payload=currentValues();onDraft?.(payload);const dirty=changed();state.textContent=dirty?'Cambios sin guardar.':'Sin cambios pendientes.';discard.disabled=!dirty||typeof onDiscard!=='function';if(validationShown)reportValidity();}
 input.addEventListener('input',remember);input.addEventListener('change',remember);
 for(const group of radioGroups)for(const field of group.fields)field.addEventListener('change',remember);
 back.addEventListener('click',()=>{if(!busy)onBack?.();});
 discard.addEventListener('click',()=>{if(!busy&&changed())onDiscard?.();});
 form.onsubmit=event=>{event.preventDefault();if(busy||typeof onSubmit!=='function')return;validationShown=true;const payload=reportValidity({focus:true});if(!payload)return;onSubmit(payload);};
 const actions=el('footer',{class:'pe-actions'},el('div',{class:'pe-action-note'},state,discard),el('div',{class:'pe-buttons'},back,submit));
 form.append(heading,steps);if(message)form.append(el('p',{class:'pe-message',role:'status',text:message}));form.append(feedback,card,actions);root.append(form);return root;
}
