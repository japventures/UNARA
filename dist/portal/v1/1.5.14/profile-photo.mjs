/** Profile-photo presentation only. The host owns the File, preview object
 * URLs, authorization, canonical record, processing and explicit persistence. */
const TYPES=['image/jpeg','image/png','image/webp'];
const MAX_BYTES=5*1024*1024;
const text=value=>typeof value==='string'?value:'';
const blobUrl=value=>typeof value==='string'&&/^blob:[^\s]+$/.test(value)?value:null;
const validFile=file=>Boolean(file)&&TYPES.includes(file.type)&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=MAX_BYTES;
let serial=0;

export function renderProfilePhotoControls({document,status='idle',record=null,draftFile=null,photoUrl=null,draftUrl=null,selectedName='',busy=false,preparing=false,saveBlocked=false,draftStale=false,message='',onPick,onSave,onRemove,onReload,onDiscard}={}){
 if(!document?.createElement)throw new TypeError('Falta el control de foto.');
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=String(value??'');else if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const prefix='profile-photo-'+(++serial),ready=status==='ready',locked=busy||preparing||saveBlocked||!ready,hasPhoto=typeof record?.object_path==='string'&&record.object_path.length>0,hasDraft=draftFile!=null;
 const currentPreview=hasPhoto?blobUrl(photoUrl):null,proposedPreview=hasDraft?blobUrl(draftUrl):null,preview=proposedPreview||currentPreview;
 const root=el('section',{class:'unara-profile-photo-controls','aria-label':'Foto de perfil','aria-busy':busy||preparing||status==='loading'?'true':'false'});
 const feedback=el('p',{class:'upp-feedback',role:'alert',hidden:true});
 const button=(label,callback,{disabled=false,primary=false,action,danger=false}={})=>{const node=el('button',{type:'button',class:primary?'upp-primary':danger?'upp-remove':'upp-secondary',text:label,disabled:disabled||typeof callback!=='function'});if(action)node.setAttribute('data-settings-action',action);node.addEventListener('click',()=>{if(!node.disabled)callback();});return node;};
 const previewLabel=proposedPreview?'Vista previa · sin guardar':currentPreview?'Foto actual':hasDraft?'Imagen elegida · vista previa no disponible':hasPhoto?'Foto registrada · vista previa no disponible':'Sin foto de perfil';
 const previewText=el('p',{class:'upp-preview-label',text:previewLabel}),previewCircle=el('div',{class:'upp-avatar'});
 if(preview){
  const image=el('img',{src:preview,alt:proposedPreview?'Vista previa de la imagen elegida':'Foto de perfil actual',decoding:'async'});
  // A missing/revoked host object URL is an unavailable preview, not an error
  // that changes the state of the persisted photo.
  image.addEventListener('error',()=>{previewCircle.replaceChildren(el('span',{'aria-hidden':'true',text:'Foto'}));previewText.textContent=proposedPreview?'Imagen elegida · vista previa no disponible':'Foto registrada · vista previa no disponible';});previewCircle.append(image);
 }else previewCircle.append(el('span',{'aria-hidden':'true',text:'Foto'}));
 const copy=el('div',{class:'upp-copy'},el('h2',{text:'Foto de perfil'}),previewText,el('p',{class:'upp-muted',text:'Elige una imagen JPEG, PNG o WebP de hasta 5 MB. Se guardará sólo al confirmar.'}));
 root.append(el('div',{class:'upp-head'},previewCircle,copy));
 if(status==='loading')root.append(el('p',{class:'upp-message',role:'status',text:message||'Consultando la foto…'}));
 else if(status==='error')root.append(el('p',{class:'upp-feedback',role:'alert',text:message||'No se pudo confirmar la lectura de la foto. Actualiza antes de guardar.'}));
 else if(!ready)root.append(el('p',{class:'upp-message',role:'status',text:message||'La foto todavía no está disponible.'}));
 else if(message)root.append(el('p',{class:'upp-message',role:'status',text:message}));
 if(saveBlocked&&!busy)root.append(el('p',{class:'upp-feedback',role:'alert',text:'Falta confirmar el resultado anterior. Actualiza antes de cambiar o quitar la foto.'}));
 const file=el('input',{type:'file',name:'profile_photo_file',id:prefix+'-file',accept:'image/jpeg,image/png,image/webp',disabled:locked||typeof onPick!=='function','aria-describedby':prefix+'-help'});
 file.setAttribute('data-settings-field','profile-photo-file');
 file.addEventListener('change',()=>{
  if(file.disabled)return;const selected=file.files?.[0];if(!selected)return;
  if(!validFile(selected)){feedback.textContent='Selecciona una imagen JPEG, PNG o WebP válida de hasta 5 MB.';feedback.hidden=false;file.value='';return;}
  feedback.hidden=true;feedback.textContent='';onPick(selected);
 });
 const picker=el('div',{class:'upp-picker'},el('label',{htmlFor:file.id,class:'upp-file-label',text:hasPhoto||hasDraft?'Cambiar foto':'Elegir foto'}),file,el('small',{id:prefix+'-help',class:'upp-muted',text:'Seleccionar no guarda la imagen automáticamente.'}));
 if(hasDraft)picker.append(el('p',{class:'upp-selected',role:'status',text:'Imagen elegida: '+(text(selectedName)||text(draftFile?.name)||'Archivo de imagen')+' · Pendiente de guardar.'}));
 if(hasDraft&&!validFile(draftFile))picker.append(el('p',{class:'upp-feedback',role:'alert',text:'La selección no tiene un formato o tamaño admitido. Descártala y elige otra imagen.'}));
 root.append(picker,feedback);
 const refresh=button('Actualizar foto',onReload,{disabled:busy||preparing||status==='loading',action:'reload-profile-photo'});
 const save=button(preparing?'Preparando…':busy?'Guardando…':'Guardar foto',onSave,{primary:true,disabled:locked||draftStale||!validFile(draftFile),action:'save-profile-photo'});
 const discard=button('Descartar selección',onDiscard,{disabled:locked||!hasDraft,action:'discard-profile-photo'});
 const actions=el('div',{class:'upp-actions'},el('div',{class:'upp-secondary-actions'},refresh,hasPhoto?button('Quitar foto',onRemove,{danger:true,disabled:locked,action:'remove-profile-photo'}):null),el('div',{class:'upp-primary-actions'},hasDraft?discard:null,save));root.append(actions);
 return root;
}
