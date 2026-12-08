import {renderClientPicker} from '../1.5.47/client-picker.mjs';
import {title} from '../1.3.0/model.mjs';
export function renderProjectCreate({document,values={},step='project',busy=false,clients=[],contacts=[],clientDraft={},onClientDraft,onCreateClient,onCreateContact,onStartCreateClient,onChange,onSubmit,onCancel,onDiscard,renderBinding,onCanonicalSelectionChange}={}){
 if(!document?.createElement)throw new TypeError('Falta el formulario del proyecto.');
 const el=(tag,props={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:document.createTextNode(String(c)));return n;};
 const root=el('section',{class:'unara-project-create','aria-label':'Nuevo proyecto'});
 const form=el('form',{}),feedback=el('p',{class:'pc-feedback',role:'alert',hidden:true});
 form.noValidate=true;
 const buttons=[],nav=el('nav',{'aria-label':'Pasos del nuevo proyecto',class:'pc-steps'});
 const input=el('input',{name:'title',type:'text',required:true,maxLength:240,value:values.title||'',autocomplete:'off'});
 const select=(name,options,value)=>{const n=el('select',{name},options.map(([v,t])=>el('option',{value:v,text:t,selected:v===value})));n.value=value;return n;};
 const route=select('development_route',[['','Por definir'],['shovel_ready','Shovel Ready'],['from_scratch','Desde cero']],values.development_route||'');
 const disposition=select('disposition',[['undecided','Por decidir'],['sell','Vender'],['retain','Conservar']],values.disposition||'undecided');
 const field=(label,node)=>el('label',{class:'pc-field'},el('span',{text:label}),node);
 let clientValue={client_id:values.client_id||null,contact_id:values.contact_id||null};
 const bindingSlot=el('section',{class:'pc-binding-slot'});
 function updateBinding(){const node=typeof renderBinding==='function'?renderBinding({document,values:{...clientValue},busy}):null;bindingSlot.replaceChildren(...(node?.nodeType?[node]:[]));}
 const picker=renderClientPicker({document,clients,contacts,value:clientValue,busy,draft:clientDraft,onDraft:onClientDraft,onCreateClient,onCreateContact,onStartCreateClient,onChange:next=>{clientValue={...next};onCanonicalSelectionChange?.({...clientValue});updateBinding();remember();}});
 updateBinding();
 const panels={
  project:el('section',{class:'pc-panel'},el('p',{class:'pc-kicker',text:'01 · Proyecto'}),el('h2',{text:'Cliente y proyecto'}),picker,bindingSlot,field('Nombre del proyecto *',input)),
  route:el('section',{class:'pc-panel'},el('p',{class:'pc-kicker',text:'02 · Modalidad'}),el('h2',{text:'Define la ruta de trabajo'}),el('p',{class:'pc-muted',text:'Puedes dejar estas decisiones por definir. Los servicios se agregan después de crear el proyecto.'}),field('Modalidad Northreach',route),field('Destino del inmueble',disposition)),
  review:el('section',{class:'pc-panel'},el('p',{class:'pc-kicker',text:'03 · Revisión'}),el('h2',{text:'Listo para comenzar'}))
 };
 const reviewList=el('dl',{class:'pc-review'});panels.review.append(reviewList,el('p',{class:'pc-muted',text:'Al guardar pasarás a seleccionar los procesos: por definir, contratados o activos.'}));
 let current=Object.hasOwn(panels,step)?step:'project',intent='manage';
 const valuesNow=()=>({title:input.value,development_route:route.value,disposition:disposition.value,...clientValue});
 function remember(){onChange?.(valuesNow(),current);reviewList.replaceChildren(el('dt',{text:'Cliente'}),el('dd',{text:clients.find(row=>row.id===clientValue.client_id)?.display_name||'Sin asignar'}),el('dt',{text:'Proyecto'}),el('dd',{text:input.value.trim()||'Sin nombre'}),el('dt',{text:'Northreach'}),el('dd',{text:({'':'Por definir',shovel_ready:'Shovel Ready',from_scratch:'Desde cero'})[route.value]||'Por definir'}),el('dt',{text:'Destino'}),el('dd',{text:({undecided:'Por decidir',sell:'Vender',retain:'Conservar'})[disposition.value]||'Por decidir'}));}
 function setStep(key){current=key;for(const[k,p]of Object.entries(panels))p.hidden=k!==key;for(const b of buttons)b.setAttribute('aria-current',b.dataset.step===key?'step':'false');remember();}
 for(const[key,label]of [['project','Proyecto'],['route','Modalidad'],['review','Revisar']]){
  const b=el('button',{type:'button',text:label,disabled:busy});b.dataset.step=key;b.addEventListener('click',()=>setStep(key));buttons.push(b);nav.append(b);
 }
 for(const n of [input,route,disposition]){n.disabled=busy;n.addEventListener('input',remember);n.addEventListener('change',remember);}
 const submit=(label,value,primary)=>{const n=el('button',{type:'submit',name:'intent',value,text:label,disabled:busy,class:primary?'pc-primary':'secondary'});n.addEventListener('click',()=>{intent=value;});return n;};
 const cancel=el('button',{type:'button',text:'Cancelar',class:'secondary',disabled:busy});cancel.addEventListener('click',()=>{remember();onCancel?.();});
 const discard=el('button',{type:'button',text:'Descartar borrador',class:'pc-discard secondary',disabled:busy});discard.addEventListener('click',()=>onDiscard?.());
 const header=el('div',{class:'pc-header'},el('div',{},el('p',{class:'pc-kicker',text:'Nuevo expediente'}),el('h1',{text:'Crear proyecto'})),el('div',{class:'pc-actions'},cancel,submit('Guardar y continuar','manage',true)));
 form.append(header,feedback,el('div',{class:'pc-layout'},el('aside',{},nav,el('p',{class:'pc-muted',text:'El borrador se conserva durante esta sesión.'}),discard),el('div',{class:'pc-fields'},Object.values(panels))));
 form.onsubmit=event=>{event.preventDefault();if(busy||typeof onSubmit!=='function')return;let payload;try{payload={title:title(input.value,240),development_route:route.value,disposition:disposition.value,...clientValue};if(!clients.some(row=>row.id===clientValue.client_id))throw new Error('Selecciona un cliente existente o crea uno antes de guardar el proyecto.');if(clientValue.contact_id&&!contacts.some(row=>row.id===clientValue.contact_id&&row.client_id===clientValue.client_id))throw new Error('El contacto no corresponde al cliente seleccionado.');if(!['','shovel_ready','from_scratch'].includes(payload.development_route)||!['undecided','sell','retain'].includes(payload.disposition))throw new Error('Revisa la modalidad y el destino.');}catch(error){feedback.textContent=error.message;feedback.hidden=false;setStep('project');input.focus?.();return;}remember();onSubmit(payload,{intent:'manage'});};
 root.append(form);setStep(current);return root;
}
