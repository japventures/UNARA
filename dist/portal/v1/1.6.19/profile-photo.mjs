/** Own-photo presentation only. The host retains authorization, Files, object
 * URLs, preparation, revision checks and explicit persistence. */
const TYPES=new Set(['image/jpeg','image/png','image/webp']);
const MAX_BYTES=5*1024*1024;
const blobUrl=value=>typeof value==='string'&&/^blob:[^\s]+$/.test(value)?value:null;
const validFile=file=>Boolean(file)&&TYPES.has(file.type)&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=MAX_BYTES;
let serial=0;
export function renderProfilePhotoControls({document,status='idle',record=null,draftFile=null,photoUrl=null,draftUrl=null,selectedName='',busy=false,preparing=false,saveBlocked=false,draftStale=false,message='',onPick,onSave,onRemove,onReload,onDiscard}={}){
 if(!document?.createElement)throw new TypeError('Falta el control de foto.');
 const el=(tag,props={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:document.createTextNode(String(c)));return n;};
 const prefix='profile-photo-'+(++serial),ready=status==='ready',locked=busy||preparing||saveBlocked||!ready;
 const hasPhoto=typeof record?.object_path==='string'&&record.object_path.length>0,hasDraft=draftFile!=null;
 const needsRecovery=hasDraft||preparing||saveBlocked,initialReadError=status==='error'&&!needsRecovery;
 const proposed=hasDraft?blobUrl(draftUrl):null,current=hasPhoto?blobUrl(photoUrl):null,preview=proposed||current;
 const root=el('div',{class:'unara-profile-photo-controls upp-compact'+(initialReadError?' upp-read-error':'')+(needsRecovery?' upp-editor-open':''),'data-profile-photo-editor':'','aria-busy':busy||preparing||status==='loading'?'true':'false'});
 const editor=el('section',{id:prefix+'-editor',class:'upp-editor',role:'group','aria-label':'Editar foto de perfil',hidden:!needsRecovery});
 const trigger=el('button',{type:'button',class:'upp-edit-avatar','aria-label':'Editar foto de perfil','aria-controls':editor.id,'aria-expanded':String(!editor.hidden),'data-settings-action':'edit-profile-photo',disabled:locked||typeof onPick!=='function'});
 const fallback=el('span',{class:'upp-avatar-initials','data-profile-photo-initials':'','aria-hidden':'true',text:'Foto'});
 if(preview){const image=el('img',{src:preview,alt:'',decoding:'async'});image.addEventListener('error',()=>{image.remove();fallback.hidden=false;previewLabel.textContent=hasDraft?'Imagen elegida; vista previa no disponible.':'Foto registrada; vista previa no disponible.';});fallback.hidden=true;trigger.append(image,fallback);}else trigger.append(fallback);
 const mark=el('span',{class:'upp-edit-mark','aria-hidden':'true'}),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 for(const[k,v]of Object.entries({viewBox:'0 0 24 24',width:18,height:18,fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round',focusable:'false'}))svg.setAttribute(k,String(v));
 path.setAttribute('d','m15 5 4 4M4 20l4-1 12-12-3-3L5 16l-1 4Z');svg.append(path);mark.append(svg);trigger.append(mark);
 const previewLabel=el('p',{class:'upp-preview-label',text:hasDraft?'Vista previa · sin guardar':hasPhoto?'Foto actual':'Agrega tu foto de perfil'});
 const help=el('p',{id:prefix+'-help',class:'upp-muted',text:'JPEG, PNG o WebP, hasta 5 MB. La imagen se aplica al guardar.'});
 const feedback=el('p',{class:'upp-feedback',role:'alert',hidden:true});
 const file=el('input',{type:'file',name:'profile_photo_file',accept:'image/jpeg,image/png,image/webp',hidden:true,tabIndex:-1,disabled:locked||typeof onPick!=='function','aria-describedby':help.id,'data-settings-field':'profile-photo-file'});
 function setOpen(open){editor.hidden=!open;root.classList.toggle('upp-editor-open',open);trigger.setAttribute('aria-expanded',String(open));}
 const button=(label,callback,{disabled=false,primary=false,action,danger=false}={})=>{const n=el('button',{type:'button',class:primary?'upp-primary':danger?'upp-remove':'upp-secondary',text:label,disabled:disabled||typeof callback!=='function'});if(action)n.setAttribute('data-settings-action',action);n.addEventListener('click',()=>{if(!n.disabled)callback();});return n;};
 const choose=()=>{if(file.disabled)return;setOpen(true);file.click();};
 trigger.addEventListener('click',choose);
 file.addEventListener('change',()=>{if(file.disabled)return;const picked=file.files?.[0];if(!picked)return;setOpen(true);if(!validFile(picked)){feedback.textContent='Selecciona una imagen JPEG, PNG o WebP válida de hasta 5 MB.';feedback.hidden=false;file.value='';return;}feedback.hidden=true;feedback.textContent='';onPick(picked);});
 editor.append(previewLabel,help,file,button(hasDraft||hasPhoto?'Elegir otra imagen':'Elegir imagen',choose,{disabled:locked||typeof onPick!=='function',action:'pick-profile-photo'}));
 if(hasDraft)editor.append(el('p',{class:'upp-selected',text:typeof selectedName==='string'&&selectedName?selectedName:typeof draftFile?.name==='string'?draftFile.name:'Imagen elegida'}));
 if(status==='error')editor.append(el('p',{class:'upp-feedback',role:'alert',text:message||'No se pudo confirmar la foto. Actualiza para volver a consultar.'}));
 else if(message)editor.append(el('p',{class:'upp-message',role:'status',text:message}));
 if(saveBlocked&&!busy)editor.append(el('p',{class:'upp-feedback',role:'alert',text:'Hay un cambio pendiente de confirmar. Actualiza la foto antes de cambiarla o quitarla.'}));
 if(hasDraft&&!validFile(draftFile))editor.append(el('p',{class:'upp-feedback',role:'alert',text:'La selección no tiene un formato o tamaño admitido. Descártala y elige otra imagen.'}));
 const cancel=()=>{if(locked)return;setOpen(false);if(hasDraft&&typeof onDiscard==='function')onDiscard();if(root.isConnected&&!trigger.disabled)trigger.focus();};
 const actions=el('div',{class:'upp-actions'});
 actions.append(button(preparing?'Preparando…':busy?'Guardando…':'Guardar foto',onSave,{primary:true,disabled:locked||draftStale||!validFile(draftFile),action:'save-profile-photo'}),button('Cancelar',cancel,{disabled:locked||hasDraft&&typeof onDiscard!=='function',action:'discard-profile-photo'}));
 if(hasPhoto)actions.append(button('Quitar foto',onRemove,{danger:true,disabled:locked,action:'remove-profile-photo'}));
 editor.append(feedback,actions);
 const reload=button(initialReadError?'Reintentar foto':'Actualizar foto',onReload,{disabled:busy||preparing||status==='loading',action:'reload-profile-photo'});
 if(!initialReadError)editor.append(reload);
 root.addEventListener('keydown',event=>{if(event.key==='Escape'&&!editor.hidden&&!locked){event.preventDefault();event.stopPropagation();cancel();}});
 root.append(trigger,editor);
 if(initialReadError){const notice=el('div',{class:'upp-read-error-notice'});notice.append(el('span',{class:'upp-avatar-status',role:'status',text:message||'No se pudo consultar la foto. Puedes seguir editando tu perfil.'}),reload);root.append(notice);}
 else if(message&&editor.hidden)root.append(el('span',{class:'upp-avatar-status',role:'status',text:message}));
 return root;
}
