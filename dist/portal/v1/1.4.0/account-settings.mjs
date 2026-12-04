/** Own-account presentation data only. Metadata never determines authorization. */
const cleanName=value=>{
 if(typeof value!=='string'||value.trim().length>80||/[\u0000-\u001f\u007f]/.test(value))throw new Error('Escribe un nombre de hasta 80 caracteres.');
 return value.trim();
};
export async function readOwnProfile(client,ownerId,isCurrent){
 if(!isCurrent())throw new Error('La sesión cambió.');
 const result=await client.auth.getUser(),user=result.data?.user;
 if(result.error||!isCurrent()||!user||user.id!==ownerId||user.is_anonymous===true)throw new Error('No se pudo consultar tu perfil.');
 const metadata=user.user_metadata||{};
 const raw=typeof metadata.display_name==='string'?metadata.display_name:typeof metadata.full_name==='string'?metadata.full_name:'';
 return {ownerId,email:typeof user.email==='string'?user.email:'',displayName:raw.slice(0,80)};
}
export async function updateOwnDisplayName(client,ownerId,value,isCurrent){
 const displayName=cleanName(value),before=await readOwnProfile(client,ownerId,isCurrent);
 if(before.displayName===displayName)return {unchanged:true};
 if(!isCurrent())throw new Error('La sesión cambió.');
 const result=await client.auth.updateUser({data:{display_name:displayName}});
 if(result.error||result.data?.user?.id!==ownerId)throw new Error('No se pudo guardar el nombre. Inténtalo de nuevo.');
 // The host confirms the value with readOwnProfile after the ordinary auth refresh.
 return {unchanged:false};
}
function elements(root){
 const doc=root.ownerDocument;
 const el=(tag,text,props={})=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;for(const[k,v]of Object.entries(props))n.setAttribute(k,String(v));return n;};
 const button=(label,action)=>{const b=el('button',label,{type:'button',class:'secondary'});b.addEventListener('click',action);return b;};
 return {doc,el,button};
}
function rememberFocus(root){
 const active=root.ownerDocument.activeElement;
 if(!active||!root.contains(active))return null;
 return {name:active.getAttribute('name'),action:active.getAttribute('data-settings-action'),heading:active.tagName==='H1',start:active.selectionStart,end:active.selectionEnd};
}
function restoreFocus(root,saved){
 if(!saved)return;
 let target=saved.name?[...root.querySelectorAll('[name]')].find(node=>node.getAttribute('name')===saved.name):saved.action?[...root.querySelectorAll('[data-settings-action]')].find(node=>node.getAttribute('data-settings-action')===saved.action):saved.heading?root.querySelector('h1'):null;
 if(target?.matches(':disabled'))target=root.querySelector('h1');
 if(!target)return;target.focus();
 if(saved.name&&target.getAttribute('name')===saved.name&&Number.isInteger(saved.start)&&typeof target.setSelectionRange==='function')target.setSelectionRange(saved.start,saved.end);
}
export function renderProfileSettings({root,user,access,profileState,draft,busy=false,message='',error=false,onDraft,onSave,onReload,onClose}={}){
 const focus=rememberFocus(root),{el,button}=elements(root),profile=profileState.profile;
 const section=el('section',null,{class:'unara-settings','aria-label':'Ajustes de mi perfil'});
 const heading=el('div',null,{class:'unara-settings-heading'});const back=button('Volver al portal',onClose);back.setAttribute('data-settings-action','back');heading.append(el('h1','Mi perfil',{tabindex:'-1'}),back);section.append(heading);
 const info=el('dl',null,{class:'unara-settings-details'});
 for(const[label,value]of [['Correo',profile?.email||user.email||'Sin correo'],['Acceso',access==='admin'?'Admin':'Cliente'],['Seguridad','Sesión verificada · segundo factor confirmado']])info.append(el('dt',label),el('dd',value));
 section.append(info);
 if(message)section.append(el('p',message,{class:'notice'+(error?' error':''),role:error?'alert':'status'}));
 if(profileState.status==='loading')section.append(el('p','Consultando tu perfil…',{role:'status',class:'muted'}));
 if(profileState.status==='error')section.append(el('p','No se pudo consultar tu perfil. Actualiza para intentarlo de nuevo.',{role:'alert',class:'notice error'}));
 const form=el('form',null,{class:'unara-settings-form'}),label=el('label','Nombre para mostrar'),input=el('input',null,{name:'display_name',type:'text',maxlength:'80',autocomplete:'name'});
 input.value=draft??profile?.displayName??'';input.disabled=busy||profileState.status!=='ready';
 input.addEventListener('input',()=>onDraft(input.value));label.append(input);form.append(label,el('p','Este nombre identifica tu perfil. No cambia tus permisos.',{class:'muted'}));
 const save=el('button',busy?'Guardando…':'Guardar nombre',{type:'submit','data-settings-action':'save-profile'});save.disabled=input.disabled;form.append(save);
 form.addEventListener('submit',event=>{event.preventDefault();if(!save.disabled)onSave(input.value);});section.append(form);
 const refresh=button('Actualizar perfil',onReload);refresh.setAttribute('data-settings-action','reload-profile');refresh.disabled=busy||profileState.status==='loading';section.append(refresh);root.replaceChildren(section);restoreFocus(root,focus);
}
export function renderCompanySettings({root,companies=[],companyKey,core={},onCompany,onConfigureProject,onClose}={}){
 const {el,button}=elements(root),section=el('section',null,{class:'unara-settings','aria-label':'Ajustes de empresa'});
 const heading=el('div',null,{class:'unara-settings-heading'});heading.append(el('h1','Ajustes de empresa'),button('Volver al portal',onClose));section.append(heading);
 const label=el('label','Empresa'),select=el('select',null,{'aria-label':'Empresa de los ajustes'});
 for(const company of companies){const option=el('option',company.label,{value:company.key});option.selected=company.key===companyKey;select.append(option);}select.value=companyKey;
 select.addEventListener('change',()=>onCompany(select.value));label.append(select);section.append(label);
 const company=companies.find(row=>row.key===companyKey);
 if(!company){section.append(el('p','No hay empresas disponibles para tu acceso.',{role:'status'}));root.replaceChildren(section);return;}
 section.append(el('h2',company.label),el('p','Proyectos y servicios de esta empresa que puedes administrar con tu acceso actual.',{class:'muted'}));
 const services=(core.services||[]).filter(service=>service.active===true&&service.firm_key===company.key),ids=new Set(services.map(service=>service.project_id));
 const projects=(core.projects||[]).filter(project=>ids.has(project.id));
 const list=el('div',null,{class:'unara-settings-projects'});
 for(const project of projects){const row=el('article',null,{class:'unara-settings-project'});row.append(el('strong',project.title),el('span',services.filter(service=>service.project_id===project.id).length+' servicios',{class:'muted'}),button('Configurar proyecto y servicios',()=>onConfigureProject(company.key,project.id)));list.append(row);}section.append(list);
 if(!projects.length)section.append(el('p','Esta empresa todavía no tiene servicios asignados a proyectos.',{role:'status',class:'notice'}));
 const pending=el('section',null,{class:'unara-settings-pending'});pending.append(el('h2','Datos corporativos y equipo'),el('p','La edición de datos corporativos y la administración de usuarios y permisos aún no están habilitadas.'));section.append(pending);root.replaceChildren(section);
}
