import {FIRMS} from '../1.3.0/model.mjs';
import {renderCatalogSettings} from '../1.5.51/catalog-settings.mjs';
/** Presentation only. New scoped gateway authority is required before any
 * catalog body appears; no placeholders masquerade as other company features.
 */
export function renderCompanyAdmin({document,firmKey=null,state={},draft=null,busy=false,blocked=false,canEdit=false,isCurrent,onClose,onReload,onOpenCatalog,onHome,onBrowse,onSelect,onNew,onDraft,onSave,onDiscard}={}){
 if(!document?.createElement)throw TypeError('Falta el documento de administración de empresa.');
 const el=(tag,attrs={},...children)=>{const node=document.createElement(tag);for(const [key,value]of Object.entries(attrs)){if(key==='text')node.textContent=String(value??'');else if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat(Infinity))if(child!==null&&child!==undefined)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const root=el('section',{class:'unara-company-admin','aria-label':'Administración de empresa','aria-busy':busy?'true':'false'});
 const live=()=>root.isConnected&&!root.closest('[hidden],[inert]')&&typeof isCurrent==='function'&&isCurrent()===true;
 const act=(callback,{recovery=false}={})=>(...args)=>{if(live()&&!busy&&typeof callback==='function'&&(recovery||!blocked&&canEdit&&state.phase==='ready'&&state.scope?.can_manage_catalog===true))callback(...args);};
 const button=(caption,callback,{primary=false,recovery=false}={})=>{const node=el('button',{type:'button',class:primary?'ca-primary':'ca-secondary',text:caption,disabled:busy||!recovery&&(blocked||!canEdit)||typeof callback!=='function'});node.addEventListener('click',()=>{if(!node.disabled)act(callback,{recovery})();});return node;};
 const known=typeof firmKey==='string'&&Object.hasOwn(FIRMS,firmKey);
 root.append(el('header',{class:'ca-heading'},el('div',{},el('p',{class:'ca-kicker',text:'Administración de empresa'}),el('h1',{text:known?FIRMS[firmKey]:'Empresa',tabIndex:-1})),el('div',{class:'ca-actions'},known?button('Actualizar',onReload,{recovery:true}):null,button('Volver al portal',onClose,{recovery:true}))));
 if(state.message)root.append(el('p',{class:'ca-message',role:state.phase==='error'?'alert':'status',text:state.message}));
 if(!known||state.phase==='idle'){root.append(el('p',{role:'status',text:'Comprueba el acceso administrativo de esta empresa.'}));return root;}
 if(state.phase==='loading'||state.phase==='saving'){root.append(el('div',{class:'ca-empty',role:'status',text:state.phase==='saving'?'Guardando y confirmando…':'Consultando el catálogo de la empresa…'}));return root;}
 if(state.phase==='pending_other'){root.append(el('div',{class:'ca-empty',role:'status',text:'La referencia anterior se conserva. Selecciona esa empresa para consultar su resultado.'}));return root;}
 if(state.phase==='unknown'){root.append(el('section',{class:'ca-card'},el('h2',{text:'Guardado pendiente de confirmar'}),el('p',{text:'La operación puede seguir en curso. Se conserva la misma referencia y no se reenviará automáticamente.'}),button('Consultar estado',onReload,{recovery:true,primary:true})));return root;}
 if(state.phase==='applied_stale'){root.append(el('section',{class:'ca-card'},el('h2',{text:'Guardado confirmado'}),el('p',{text:'Falta actualizar la lectura vigente antes de editar. No volveremos a enviar el guardado.'}),button('Actualizar lectura',onReload,{primary:true,recovery:true})));return root;}
 if(state.phase==='draft_stale'){root.append(el('section',{class:'ca-card'},el('h2',{text:'Hay una versión más reciente'}),el('p',{text:'El borrador anterior se conserva. Puedes volver a la lista o descartarlo para ver la plantilla vigente.'}),button('Volver al catálogo',onBrowse,{recovery:true}),button('Descartar borrador anterior',onDiscard,{recovery:true})));return root;}
 if(state.phase==='error'||state.scope?.can_manage_catalog!==true||!state.snapshot){root.append(el('section',{class:'ca-card'},el('h2',{text:'No se pudo comprobar este catálogo'}),el('p',{text:'Actualiza el acceso antes de continuar.'}),button('Volver a consultar',onReload,{recovery:true})));return root;}
 if(state.screen!=='catalog'){root.append(el('div',{class:'ca-modules'},el('section',{class:'ca-card'},el('span',{class:'ca-module-icon','aria-hidden':'true',text:'▤'}),el('h2',{text:'Catálogo de servicios'}),el('p',{text:'Configura los servicios, sus etapas y tareas de '+FIRMS[firmKey]+'.'}),el('p',{class:'ca-count',text:state.snapshot.templates.length+' servicios'}),button('Abrir catálogo',onOpenCatalog,{primary:true}))));return root;}
 const catalog=renderCatalogSettings({document,firmKey,templates:state.snapshot.templates,assigneeOptions:state.snapshot.assignee_options,mode:state.mode,draft,selectedId:state.selectedId,busy:busy||blocked||!canEdit,message:'',onClose:act(onHome),onBrowse:act(onBrowse),onSelect:act(onSelect),onNew:act(onNew),onDraft:act(onDraft),onSave:act(onSave),onDiscard:act(onDiscard)});
 root.append(catalog);return root;
}
