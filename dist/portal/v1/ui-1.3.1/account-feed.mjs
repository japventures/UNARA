import {buildHomeSummary} from './home-summary.mjs';
import {FIRMS} from '../1.5.43/model.mjs';

// Use the very same task visibility rules as Home. Nothing is persisted.
export function accountItems({data,allowedFirms,firmScope,operationalTasks=[],today},activity){
 const summary=buildHomeSummary(data,{today,allowedFirms,firmScope,operationalTasks});
 const independent=new Map(operationalTasks.map(t=>[t.id,t]));
 const pending=new Set(summary.pending),overdue=new Set(summary.overdue),upcoming=new Set(summary.upcoming);
 const rows=[];
 for(const task of summary.tasks){
  const op=task.task_kind==='operational';
  const target=summary.taskTargets.get(op?task.key:task.id);
  if(!target)continue;
  const project=summary.projectMap.get(target.projectId);
  const row={title:task.title,context:[FIRMS[target.firmKey],project?.title].filter(Boolean).join(' · ')};
  if(activity){
   const raw=op?independent.get(task.id):task;
   const stamp=raw?.resolved_at||raw?.completed_at||raw?.updated_at||raw?.created_at;
   const time=Date.parse(stamp);
   if(!Number.isFinite(time))continue;
   const label=task.status==='completed'?'Completada':task.status==='not_applicable'?'No aplica':raw.created_at===stamp?'Creada':'Actualizada';
   rows.push({...row,time,note:label+' · '+new Date(time).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'})});
  }else if(pending.has(task)){
   const blocked=task.status==='blocked'||task.dependency_blocked===true;
   const late=overdue.has(task);
   if(!blocked&&!late&&!upcoming.has(task))continue;
   const note=blocked?'Bloqueada':late?'Vencida':task.due_on===today?'Vence hoy':'Próximo vencimiento';
   rows.push({...row,time:blocked?'':task.due_on,note:note+(blocked?'':' · '+task.due_on)});
  }
 }
 return rows.sort((a,b)=>activity?b.time-a.time:a.time.localeCompare(b.time));
}

export function showAccountFeed({shell,el,getFeed,activity,account}){
 const title=activity?'Registro de actividad':'Notificaciones';
 const dialog=el('dialog',{'aria-label':title,class:'unara-account-feed'});
 const close=el('button',{type:'button',text:'Cerrar'});
 close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{dialog.remove();if(account.isConnected&&!account.disabled)account.focus();},{once:true});
 dialog.append(el('style',{text:`
 dialog.unara-account-feed{box-sizing:border-box;width:min(94vw,560px);max-height:80vh;color:#16363c;background:#fff;border:1px solid #ccddda;border-radius:16px;padding:22px;margin:auto;overflow:auto;overflow-wrap:anywhere}
 .unara-account-feed::backdrop{background:#0a2c355c}
 .unara-account-feed header{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
 .unara-account-feed h2{font-size:21px;margin:0}
 .unara-account-feed button{border:1px solid #bfd2cd;background:#f3faf8;border-radius:9px;min-height:42px;padding:0 14px;font:inherit;color:#134640;cursor:pointer}
 .unara-account-feed p,.unara-account-feed small{font-size:14px;line-height:1.5;color:#496869}
 .unara-account-feed article{display:grid;gap:4px;border-top:1px solid #dce6e5;padding:14px 0}
 .unara-account-feed article span{font-size:13px;color:#216856;font-weight:600}
 `}),el('header',{},el('h2',{text:title}),close));
 let rows;
 try{rows=accountItems(getFeed(),activity);}catch{}
 if(!rows)dialog.append(el('p',{role:'status',text:'No se pudieron consultar las tareas. Vuelve a Home y actualiza el portal.'}));
 else{
  dialog.append(el('p',{text:activity?'Último cambio con fecha por tarea visible. Se muestran hasta 50 tareas.':'Tareas visibles bloqueadas, vencidas o con vencimiento en los próximos siete días, incluido hoy.'}));
  if(!rows.length)dialog.append(el('p',{role:'status',text:activity?'Sin cambios con fecha en esta vista.':'Sin alertas en esta vista.'}));
  for(const row of activity?rows.slice(0,50):rows)dialog.append(el('article',{},el('span',{text:row.note}),el('strong',{text:row.title}),el('small',{text:row.context})));
 }
 shell.append(dialog);
 dialog.showModal();
}

// Only the authorized, in-memory Home snapshot is searched. Never fetch a wider directory.
export function quickRows(feed){
 const {data,today,allowedFirms,firmScope,operationalTasks=[],owner,email,clientFor}=feed;
 const summary=buildHomeSummary(data,{today,allowedFirms,firmScope,operationalTasks});
 const rows=[],ops=new Map(operationalTasks.map(t=>[t.id,t]));
 for(const project of summary.projects){
  rows.push({name:project.title,kind:'Proyecto',info:'',go:()=>feed.openProject(project.id)});
  const name=clientFor?.(project.id);
  if(name)rows.push({name,kind:'Cliente',info:project.title,go:()=>feed.openProject(project.id)});
 }
 for(const task of summary.tasks){
  const op=task.task_kind==='operational',target=summary.taskTargets.get(op?task.key:task.id);
  if(!target)continue;
  const raw=op?ops.get(task.id):task;
  const assignee=raw?.assignment?.user_id||raw?.assignee_user_id;
  const mine=assignee?assignee===owner:Boolean(email&&task.assignee_label?.trim().toLowerCase()===email.trim().toLowerCase());
  const info=[FIRMS[target.firmKey],summary.projectMap.get(target.projectId)?.title,task.due_on].filter(Boolean).join(' · ');
  rows.push({name:task.title,kind:'Tarea',info,mine,go:()=>op?feed.openIndependent(raw,target):feed.openTask(task,target)});
 }
 return rows;
}

export function quickFind({el,getFeed,shell,trigger}){
 let rows;
 try{rows=quickRows(getFeed());}catch{}
 const dialog=el('dialog',{class:'uf-find','aria-label':'Buscar en el portal'});
 const input=el('input',{type:'search','aria-label':'Buscar en el portal',placeholder:'Cliente, proyecto o tarea'});
 const result=el('div',{class:'uf-results'}),count=el('p',{role:'status'});
 const close=el('button',{type:'button',text:'Cerrar'}),filters=el('div',{class:'uf-filters'});
 const fold=text=>String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 let filter='Todo',limit=30;
 function draw(){
  result.replaceChildren();
  for(const b of filters.children)b.setAttribute('aria-pressed',String(filter===b.textContent));
  if(!rows){count.textContent='No fue posible cargar la búsqueda. Actualiza Home para reintentar.';return;}
  const query=fold(input.value);
  const matches=rows.filter(r=>(filter==='Todo'||filter==='Mis tareas'&&r.mine||filter===r.kind)&&fold(r.name+' '+r.info).includes(query));
  count.textContent=matches.length+' en la vista actual · Clientes vinculados a proyectos y tareas visibles';
  for(const r of matches.slice(0,limit)){
   const b=el('button',{type:'button'},el('small',{text:[r.kind,r.info].filter(Boolean).join(' · ')}),el('strong',{text:r.name}));
   b.addEventListener('click',()=>{if(!dialog.isConnected||!dialog.open)return;dialog.close();r.go();});
   result.append(b);
  }
  if(matches.length>limit){
   const more=el('button',{type:'button',text:'Mostrar más'});
   more.addEventListener('click',()=>{const index=limit;limit+=30;draw();result.children[index]?.focus();});
   result.append(more);
  }
 }
 for(const label of ['Todo','Proyecto','Cliente','Tarea','Mis tareas']){
  const b=el('button',{type:'button',text:label});
  b.addEventListener('click',()=>{filter=label;limit=30;draw();});filters.append(b);
 }
 input.addEventListener('input',()=>{limit=30;draw();});
 close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{dialog.remove();if(trigger.isConnected)trigger.focus();},{once:true});
 dialog.append(el('div',{class:'uf-line'},input,close),filters,count,result);
 shell.append(dialog);draw();dialog.showModal();input.focus();
}
