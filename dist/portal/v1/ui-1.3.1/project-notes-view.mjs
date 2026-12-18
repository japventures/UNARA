const FIRMS={vision_accounts:'Vision Accounts',legalkey:'LegalKey',northreach:'Northreach',amplify:'Amplify',smartketing:'Smartketing',umber:'Umber'};
const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
const date=value=>{try{return new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));}catch{return '';}};
const copy=value=>structuredClone(value);

/** Pure internal discussion surface. Text is always rendered with textContent.
 * Only the controller validates and sends a change; mentions are selected IDs. */
export function renderProjectNotesView({document,state={},isCurrent,onRefresh,onNew,onSelectThread,onReply,onEditPost,onDraft,onSave,onDiscard,onRetry,onConvert,onViewChange}={}){
 if(!document?.createElement)throw TypeError('Falta el documento de notas.');
 const el=(tag,attrs={},...children)=>{const n=document.createElement(tag);for(const [k,v]of Object.entries(attrs)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const child of children.flat(Infinity))if(child!=null)n.append(child.nodeType?child:document.createTextNode(String(child)));return n;};
 const root=el('section',{class:'project-notes pn','aria-label':'Notas internas de '+(FIRMS[state.firmKey]||'equipo'),'aria-busy':String(state.busy===true)});
 const live=()=>root.isConnected&&!root.closest('[hidden],[inert]')&&typeof isCurrent==='function'&&isCurrent()===true;
 const button=(label,callback,{primary=false,disabled=false,key=null}={})=>{const n=el('button',{type:'button',class:primary?'pn-button pn-button--primary':'pn-button',text:label,disabled:state.busy===true||disabled||typeof callback!=='function',...(key?{'data-focus-key':key}:{})});n.addEventListener('click',()=>{if(live()&&!n.disabled)callback();});return n;};
 const base='notes:'+state.firmKey+':'+state.projectId+':';
 root.append(el('header',{class:'pn-heading'},el('div',{},el('p',{class:'pn-kicker',text:FIRMS[state.firmKey]||'Equipo'}),el('h2',{text:'Notas internas'}),el('p',{class:'pn-muted',text:'Acuerdos y conversaciones del equipo en este proyecto.'})),el('div',{class:'pn-actions'},button('Actualizar',onRefresh,{key:base+'refresh'}),button('Nuevo hilo',onNew,{primary:true,disabled:state.canComment!==true,key:base+'new'}))));
 if(state.message)root.append(el('p',{class:'pn-notice'+(['error','unknown','draft_stale'].includes(state.phase)?' pn-notice--alert':''),role:['error','unknown','draft_stale'].includes(state.phase)?'alert':'status',text:state.message}));
 if(state.pending||['unknown','applied_stale'].includes(state.phase)){
  const recovery=el('div',{class:'pn-recovery'},button('Consultar resultado',onRefresh,{disabled:state.pendingFirmKey!==null&&state.pendingFirmKey!==state.firmKey||state.pendingProjectId!==null&&state.pendingProjectId!==state.projectId}),button('Reintentar guardado original',onRetry,{disabled:state.canRetryPending!==true}));root.append(recovery);
 }
 if(state.storageFault){root.append(el('p',{class:'pn-notice pn-notice--alert',role:'alert',text:'La referencia local requiere revisión. No se enviará un nuevo guardado.'}));return root;}
 if(['idle','loading','saving','checking'].includes(state.phase)){root.append(el('div',{class:'pn-empty',role:'status',text:state.phase==='saving'?'Guardando y confirmando el mensaje…':state.phase==='checking'?'Comprobando la referencia original…':'Consultando las notas autorizadas del proyecto…'}));return root;}
 if(!state.snapshot||!state.canRead){root.append(el('div',{class:'pn-empty'},el('h3',{text:state.phase==='pending_other'?'Guardado pendiente en otra sección':state.phase==='disabled'?'Notas no disponibles con este acceso':'No se pudo confirmar esta lectura'}),el('p',{text:state.phase==='pending_other'?'Conservamos la operación original. Vuelve a su proyecto y equipo para consultar el resultado.':'Actualiza para comprobar el acceso y la información vigente.'})));return root;}
 const snapshot=state.snapshot,threadMap=new Map(snapshot.threads.map(t=>[t.id,t])),posts=new Map();
 for(const post of snapshot.posts){if(!posts.has(post.thread_id))posts.set(post.thread_id,[]);posts.get(post.thread_id).push(post);}
 for(const items of posts.values())items.sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id));
 const layout=el('div',{class:'pn-layout'}),aside=el('aside',{class:'pn-directory','aria-label':'Hilos del equipo'}),conversation=el('div',{class:'pn-conversation'});
 const query=el('input',{type:'search',maxLength:240,placeholder:'Buscar en notas','aria-label':'Buscar en notas',value:state.view?.query||'','data-focus-key':base+'query'}),count=el('p',{class:'pn-muted',role:'status','aria-live':'polite'}),list=el('div',{class:'pn-thread-list'}),pager=el('nav',{class:'pn-pager','aria-label':'Páginas de hilos'});
 let page=Number.isSafeInteger(state.view?.page)&&state.view.page>0?state.view.page:1;
 const ordered=[...snapshot.threads].sort((a,b)=>b.updated_at.localeCompare(a.updated_at)||a.id.localeCompare(b.id));
 const remember=()=>{if(live()&&typeof onViewChange==='function')onViewChange({query:query.value,page});};
 function drawThreads(){
  const term=fold(query.value),filtered=ordered.filter(t=>!term||fold(t.title+' '+(posts.get(t.id)||[]).map(p=>p.body).join(' ')).includes(term)),pages=Math.max(1,Math.ceil(filtered.length/30));page=Math.min(page,pages);list.replaceChildren();pager.replaceChildren();
  count.textContent=filtered.length+' hilo'+(filtered.length===1?'':'s');pager.hidden=pages<=1;
  if(!filtered.length)list.append(el('p',{class:'pn-muted',text:term?'No hay coincidencias.':'Todavía no hay conversaciones en este equipo.'}));
  for(const thread of filtered.slice((page-1)*30,page*30)){
   const items=posts.get(thread.id)||[],last=items.at(-1),n=button('',()=>onSelectThread?.(thread.id),{key:base+'thread:'+thread.id});n.className='pn-thread'+(thread.id===state.selectedThreadId?' is-selected':'');n.setAttribute('aria-pressed',String(thread.id===state.selectedThreadId));n.replaceChildren(el('strong',{text:thread.title}),el('span',{class:'pn-thread-preview',text:last?.body||''}),el('span',{class:'pn-thread-meta',text:items.length+' mensaje'+(items.length===1?'':'s')+' · '+date(thread.updated_at)}));list.append(n);
  }
  if(pages>1)pager.append(button('Anterior',()=>{page--;remember();drawThreads();},{disabled:page<=1}),el('span',{text:page+' / '+pages}),button('Siguiente',()=>{page++;remember();drawThreads();},{disabled:page>=pages}));
 }
 query.addEventListener('input',()=>{if(!live())return;page=1;remember();drawThreads();});aside.append(query,count,list,pager);drawThreads();
 const selected=threadMap.get(state.selectedThreadId);
 if(selected){
  const discussion=el('section',{class:'pn-discussion','aria-label':selected.title},el('header',{class:'pn-discussion-heading'},el('h3',{text:selected.title}),el('p',{class:'pn-muted',text:'Creado por '+selected.author_label+' · '+date(selected.created_at)})));
  for(const post of posts.get(selected.id)||[]){
   const item=el('article',{class:'pn-post','data-note-post':post.id},el('header',{class:'pn-post-meta'},el('strong',{text:post.author_label}),el('time',{dateTime:post.created_at,text:date(post.created_at)})),el('p',{class:'pn-body',text:post.body}));
   if(post.revision>1)item.append(el('p',{class:'pn-edited',text:'Editado · '+date(post.updated_at)}));
   if(post.mentions.length)item.append(el('div',{class:'pn-mentions','aria-label':'Personas mencionadas'},post.mentions.map(m=>el('span',{class:'pn-mention',text:'@'+m.label}))));
   item.append(el('footer',{class:'pn-post-actions'},button('Editar',()=>onEditPost?.(post.id),{disabled:!state.canComment||post.author_id!==state.ownerId,key:base+'edit:'+post.id}),button('Crear tarea desde este acuerdo',()=>onConvert?.(post.id),{disabled:!state.canComment||typeof onConvert!=='function',key:base+'convert:'+post.id})));
   discussion.append(item);
  }
  discussion.append(button('Responder',()=>onReply?.(selected.id),{disabled:!state.canComment,key:base+'reply:'+selected.id}));conversation.append(discussion);
 }else if(state.mode!=='thread_create')conversation.append(el('section',{class:'pn-empty'},el('h3',{text:'Una conversación, un seguimiento claro'}),el('p',{text:'Selecciona un hilo para revisar sus acuerdos o inicia uno nuevo.'})));
 if(state.draft&&['thread_create','reply_create','post_update'].includes(state.mode)){
  const draft=copy(state.draft),input=draft.input,locked=!state.canComment||state.pending||state.phase==='draft_stale',form=el('form',{class:'pn-composer','aria-label':state.mode==='thread_create'?'Nuevo hilo':state.mode==='post_update'?'Editar mensaje':'Responder al hilo'}),key=base+'draft:'+draft.postId+':';
  form.append(el('h3',{text:state.mode==='thread_create'?'Nuevo hilo':state.mode==='post_update'?'Editar mi mensaje':'Responder'}));
  const title=state.mode==='thread_create'?el('input',{type:'text',name:'note_title',maxLength:240,required:true,value:input.title||'',disabled:locked,'aria-label':'Título del hilo','data-focus-key':key+'title'}):null;
  const body=el('textarea',{name:'note_body',maxLength:20000,required:true,rows:6,value:input.body||'',disabled:locked,'aria-label':'Mensaje','data-focus-key':key+'body'}),error=el('p',{class:'pn-error',role:'alert'});
  const rememberDraft=()=>{if(live()&&!locked){if(title)input.title=title.value;input.body=body.value;onDraft?.(copy(draft));}};
  if(title){title.addEventListener('input',rememberDraft);form.append(el('label',{class:'pn-field'},el('span',{text:'Título'}),title));}
  body.addEventListener('input',rememberDraft);form.append(el('label',{class:'pn-field'},el('span',{text:'Mensaje'}),body));
  const mentionBox=el('details',{class:'pn-mention-picker'},el('summary',{text:'Mencionar integrantes del equipo'})),find=el('input',{type:'search',maxLength:240,placeholder:'Buscar integrante','aria-label':'Buscar integrante para mencionar',disabled:locked,'data-focus-key':key+'mention-query'}),options=el('div',{class:'pn-mention-options'});
  const active=new Map(snapshot.mention_options.map(m=>[m.user_id,{...m,available:true}]));
  for(const m of draft.postBase?.mentions||[])if(input.mention_user_ids.includes(m.user_id)&&!active.has(m.user_id))active.set(m.user_id,{...m,available:false});
  function drawMentions(){
   options.replaceChildren();const term=fold(find.value),items=[...active.values()].filter(m=>!term||fold(m.label).includes(term)).sort((a,b)=>a.label.localeCompare(b.label,'es'));
   for(const m of items.slice(0,100)){
    const chosen=input.mention_user_ids.includes(m.user_id),checkbox=el('input',{type:'checkbox',checked:chosen,disabled:locked||!m.available&&!chosen,'data-focus-key':key+'mention:'+m.user_id});
    checkbox.addEventListener('change',()=>{if(!live()||locked)return;if(checkbox.checked&&m.available&&!input.mention_user_ids.includes(m.user_id)){if(input.mention_user_ids.length>=20){checkbox.checked=false;error.textContent='Puedes mencionar hasta 20 integrantes.';return;}input.mention_user_ids.push(m.user_id);}else input.mention_user_ids=input.mention_user_ids.filter(v=>v!==m.user_id);input.mention_user_ids.sort();rememberDraft();});
    options.append(el('label',{},checkbox,el('span',{text:m.label+(m.available?'':' · Ya no disponible')})));
   }
   if(items.length>100)options.append(el('p',{class:'pn-muted',text:'Refina la búsqueda para ver más integrantes.'}));
   if(!items.length)options.append(el('p',{class:'pn-muted',text:'No hay integrantes para esta búsqueda.'}));
  }
  find.addEventListener('input',()=>{if(live())drawMentions();});mentionBox.append(find,options);drawMentions();form.append(mentionBox,error);
  if(state.phase==='draft_stale')form.append(el('p',{class:'pn-notice pn-notice--alert',text:'Este borrador corresponde a una versión anterior. Puedes copiarlo antes de descartarlo.'}));
  const save=el('button',{type:'submit',class:'pn-button pn-button--primary',text:state.mode==='post_update'?'Guardar cambios':state.mode==='thread_create'?'Crear hilo':'Enviar respuesta',disabled:locked,'data-focus-key':key+'save'});
  form.addEventListener('submit',event=>{event.preventDefault();if(!live()||locked||save.disabled||typeof onSave!=='function')return;rememberDraft();if(!input.body.trim()||title&&!input.title.trim()){error.textContent='Completa el título y el mensaje antes de guardar.';return;}onSave(copy(draft));});
  form.append(el('footer',{class:'pn-actions'},button(state.phase==='draft_stale'?'Descartar borrador anterior':'Cancelar borrador',onDiscard,{disabled:state.pending,key:key+'discard'}),save));conversation.prepend(form);
 }
 if(!state.canComment&&state.phase==='ready')conversation.append(el('p',{class:'pn-readonly',text:'Solo lectura · puedes consultar las conversaciones autorizadas del equipo.'}));
 layout.append(aside,conversation);root.append(layout);return root;
}
