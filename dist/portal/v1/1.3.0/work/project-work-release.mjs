import {createWorkTaskController} from './work-task-controller.mjs';
import {createWorkTaskData} from './work-task-data.mjs';
import {renderProjectWorkView} from './project-work-view.mjs';

const sections=new Set(['projects','work','project']);
const tabs=new Set(['overview','tasks']);
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const empty=()=>({projects:[],services:[],stages:[],tasks:[]});
function safeFailure(message,code='unavailable',requiresReload=true){return Object.assign(new Error(message),{code,requiresReload});}
function readCore(raw){
 if(!object(raw)||['projects','services','stages','tasks'].some(key=>!Array.isArray(raw[key])))throw safeFailure('No se pudo consultar el proyecto. Actualiza para intentarlo de nuevo.');
 const data=structuredClone(raw);
 for(const key of ['projects','services','stages','tasks']){
  const ids=new Set();for(const row of data[key]){
   if(!object(row)||typeof row.id!=='string'||!row.id||ids.has(row.id))throw safeFailure('La consulta no se pudo confirmar.');
   ids.add(row.id);
  }
 }
 return data;
}
/** Incremental composition only; no SDK/session creation, seed, migration or routes
 * installed automatically. loadCore must be the caller's existing authorized
 * snapshot loader (Admin createData.load, or client membership/share loader).
 * Client mode has no writer/controller. Admin writes require all three existing
 * prerequisites: explicit flag, SDK and canonical canEditTask callback.
 * Navigation projects a single authorized snapshot, never changes its authority.
 */
export function mountProjectWorkRelease({root,client,loadCore,context,isCurrent,taskUpdatesEnabled=false,canEditTask,initialView={},onBack,asOf,firmScope='all'}={}){
 if(!root?.ownerDocument||typeof loadCore!=='function'||typeof isCurrent!=='function'||!context||typeof context.userId!=='string'||!context.userId.trim()||context.aal!=='aal2')throw new TypeError('La aplicación debe confirmar sesión y segundo factor antes de montar proyectos.');
 const writeEnabled=context.admin===true&&taskUpdatesEnabled===true;
 if(writeEnabled&&(typeof client?.from!=='function'||typeof canEditTask!=='function'))throw new TypeError('Falta el adaptador ordinario o la capacidad de edición existente.');
 let disposed=false,loadingGeneration=0,loaded=false,controller=null,unsubscribe=null;
 const drafts=new Map();
 let view={section:'projects',projectId:null,projectTab:'overview',workFilters:{},...structuredClone(initialView)};
 let state={status:'idle',data:empty(),error:null,message:null,requiresReload:false};
 const current=()=>{if(disposed)return false;try{return isCurrent()===true;}catch{return false;}};
 const busy=()=>['loading','saving'].includes(state.status);
 const day=()=>asOf||new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 function sessionNotice(){
  drafts.clear();const note=root.ownerDocument.createElement('p');note.className='notice error';note.setAttribute('role','alert');note.textContent='La sesión cambió. Vuelve a abrir el proyecto.';root.replaceChildren(note);
 }
 function check(){if(!current()){if(!disposed)sessionNotice();return false;}return true;}
 function normalizeView(next,{allowMissing=false}={}){
  if(!object(next))throw new TypeError('Selecciona una vista de proyectos.');
  const candidate={...view,...structuredClone(next)};
  if(!sections.has(candidate.section)||!tabs.has(candidate.projectTab)||!object(candidate.workFilters))throw new TypeError('Selecciona una vista de proyectos válida.');
  if(candidate.section==='project'){
   if(typeof candidate.projectId!=='string'||!candidate.projectId)throw new TypeError('Selecciona un proyecto disponible.');
   if(!allowMissing&&!state.data.projects.some(row=>row.id===candidate.projectId))throw new TypeError('Selecciona un proyecto disponible.');
  }
  return candidate;
 }
 view=normalizeView(view,{allowMissing:true});
 function reconcileView(){
  if(loaded&&view.section==='project'&&!state.data.projects.some(row=>row.id===view.projectId))view={...view,section:'projects',projectId:null,projectTab:'overview'};
 }
 function canonicalTask(taskId){return state.data.tasks.find(row=>row.id===taskId)||null;}
 function taskInSelectedProject(task){
  if(view.section!=='project')return true;
  const stage=state.data.stages.find(row=>row.id===task.stage_id);
  const service=stage&&state.data.services.find(row=>row.id===stage.service_id);
  return service?.project_id===view.projectId;
 }
 function permitted(task){
  if(!writeEnabled||!current())return false;
  const canonical=canonicalTask(task?.id);if(!canonical||!taskInSelectedProject(canonical))return false;
  try{return canEditTask(canonical)===true;}catch{return false;}
 }
 function editable(task){return !busy()&&!state.requiresReload&&permitted(task);}
 function render(){
  if(!check())return;reconcileView();
  root.replaceChildren(renderProjectWorkView({
   document:root.ownerDocument,data:state.data,view:structuredClone(view),firmScope,
   sourceState:{status:state.status,error:state.error,message:state.message,requiresReload:state.requiresReload,loaded},
   taskState:controller?.getState()??null,draftStore:drafts,asOf:day(),readOnly:!writeEnabled,
   canEditTask:permitted,onUpdateTask:writeEnabled?saveTask:undefined,onNavigate:navigate,onRefresh:refreshFromView,
   onBack:typeof onBack==='function'?()=>{if(check()&&!busy())onBack();}:undefined,
  }));
 }
 async function saveTask(input){
  if(!check())throw safeFailure('La sesión cambió.','stale');
  const task=canonicalTask(input?.taskId);
  if(!task||!editable(task))throw safeFailure('La edición no está disponible para esta tarea.','validation',false);
  const result=await controller.updateTask(input);
  if(!check())throw safeFailure('La sesión cambió. No se confirmó el guardado.','stale');
  state=result;loaded=true;render();return result;
 }
 function navigate(next){
  if(!check()||busy())return false;
  view=normalizeView(next);render();return true;
 }
 async function refreshFromView(){
  if(!check()||busy())return false;
  const opened=[];
  for(const [key,draft] of drafts)if(String(key).startsWith('task:')&&draft.editorOpen){opened.push(key);drafts.set(key,{...draft,reconcileRequested:true});}
  const result=await reload();
  if(!result)for(const key of opened){const draft=drafts.get(key);if(draft?.reconcileRequested)drafts.set(key,{...draft,reconcileRequested:false});}
  return result;
 }
 async function reload(){
  if(!check()||state.status==='saving')return false;
  const ticket=++loadingGeneration;
  try{
   if(controller){
    const result=await controller.load();
    if(!check()||ticket!==loadingGeneration)return false;
    state=result;loaded=true;
   }else{
    state={...state,status:'loading',error:null,message:null};render();
    const raw=await loadCore();
    if(!check()||ticket!==loadingGeneration)return false;
    state={status:'idle',data:readCore(raw),error:null,message:'Proyectos actualizados.',requiresReload:false};loaded=true;
   }
   render();return true;
  }catch{
   if(!check()||ticket!==loadingGeneration)return false;
   if(controller)state=controller.getState();
   else state={...state,status:'error',error:{code:'unavailable',message:'No se pudieron cargar los proyectos. Actualiza para intentarlo de nuevo.'},message:null,requiresReload:true};
   render();return false;
  }
 }
 if(writeEnabled){
  const taskData=createWorkTaskData(client,{isCurrent:current});
  controller=createWorkTaskController({adapter:{loadCore,updateTask:input=>taskData.updateTask(input)},isCurrent:current});
  unsubscribe=controller.subscribe(next=>{if(!current())return;state=next;if(['idle','saved'].includes(next.status)&&next.message)loaded=true;render();});
 }
 render();const ready=reload();
 return Object.freeze({ready,reload,navigate,
  getState:()=>structuredClone({...state,view}),
  getWorkState:()=>controller?.getState()??null,
  dispose(){if(disposed)return;disposed=true;++loadingGeneration;unsubscribe?.();controller?.dispose();drafts.clear();state={status:'disposed',data:empty(),error:null,message:null,requiresReload:false};root.replaceChildren();},
 });
}
