// Resource-scope comparison only. Inputs come from the ordinary validated client reader.
// These strings are never persisted, displayed, or used to grant authority.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validId=value=>typeof value==='string'&&UUID.test(value);
export function clientScopeFingerprint(snapshot){
 if(!snapshot||typeof snapshot!=='object')throw Error('Client scope unavailable.');
 const rows=(key,columns)=>{
  if(!Array.isArray(snapshot[key]))throw Error('Client scope unavailable.');
  const values=snapshot[key].map(row=>{
   if(!row||typeof row!=='object')throw Error('Client scope unavailable.');
   return columns.map(([field,kind])=>{
    const value=row[field];
    if(kind==='id'&&!validId(value)||kind==='nullable-id'&&value!==null&&!validId(value)||kind==='boolean'&&typeof value!=='boolean'||kind==='text'&&(typeof value!=='string'||!value||/[\x00-\x1f\x7f]/.test(value))||kind==='count'&&(!Number.isSafeInteger(value)||value<0))throw Error('Client scope unavailable.');
    return typeof value==='string'&&kind.includes('id')?value.toLowerCase():value;
   });
  });
  return values.map(value=>JSON.stringify(value)).sort();
 };
 return JSON.stringify({
  projects:rows('projects',[['id','id'],['status','text']]),
  services:rows('services',[['id','id'],['project_id','id'],['firm_key','text'],['active','boolean']]),
  stages:rows('stages',[['id','id'],['service_id','id']]),
  tasks:rows('tasks',[['id','id'],['stage_id','id']]),
  documents:rows('documents',[['id','id'],['project_id','id'],['service_id','nullable-id'],['title','text'],['file_name','text'],['media_type','text'],['size_bytes','count'],['bucket_id','text'],['object_path','text'],['created_at','text'],['shared_with_client','boolean'],['active','boolean']]),
  taskShares:rows('taskShares',[['task_id','id'],['project_id','id'],['requires_client_action','boolean'],['active','boolean']])
 });
}
/** Hide protected content during verification without unmounting it or changing drafts. */
export function createContinuityMask(root){
 if(!root?.ownerDocument||typeof root.contains!=='function')throw new TypeError('The portal container is unavailable.');
 const document=root.ownerDocument;let overlay=null,held=null,disposed=false;
 const stop=event=>{event.stopImmediatePropagation();if(!event.ctrlKey&&!event.metaKey&&!event.altKey)event.preventDefault();};
 const noScroll=event=>event.preventDefault();
 function show(){
  if(disposed||overlay)return;
  const active=document.activeElement;
  held={inert:root.hasAttribute('inert'),ariaHidden:root.getAttribute('aria-hidden'),classPresent:root.classList.contains('unara-session-checking'),focus:active&&root.contains(active)?active:null,start:active?.selectionStart,end:active?.selectionEnd};
  root.setAttribute('inert','');root.setAttribute('aria-hidden','true');root.classList.add('unara-session-checking');
  overlay=document.createElement('div');overlay.className='unara-continuity-mask';overlay.setAttribute('role','status');overlay.setAttribute('aria-live','polite');
  const label=document.createElement('span');label.className='unara-continuity-label';label.textContent='Verificando sesión…';overlay.append(label);
  overlay.addEventListener('wheel',noScroll,{passive:false});overlay.addEventListener('touchmove',noScroll,{passive:false});
  document.addEventListener('keydown',stop,true);(document.body||root.parentNode).append(overlay);
 }
 function hide(restoreFocus=true){
  if(!overlay)return;
  overlay.removeEventListener('wheel',noScroll);overlay.removeEventListener('touchmove',noScroll);overlay.remove();overlay=null;
  document.removeEventListener('keydown',stop,true);
  const previous=held;held=null;
  if(!previous?.inert)root.removeAttribute('inert');
  if(previous?.ariaHidden===null)root.removeAttribute('aria-hidden');else if(previous)root.setAttribute('aria-hidden',previous.ariaHidden);
  if(!previous?.classPresent)root.classList.remove('unara-session-checking');
  const focus=previous?.focus;
  if(restoreFocus&&focus?.isConnected&&root.contains(focus)&&!focus.disabled&&!previous.inert){
   try{focus.focus({preventScroll:true});if(Number.isInteger(previous.start)&&Number.isInteger(previous.end)&&typeof focus.setSelectionRange==='function')focus.setSelectionRange(previous.start,previous.end);}catch{}
  }
 }
 return Object.freeze({show,hide,isShown:()=>Boolean(overlay),dispose(){if(disposed)return;hide(false);disposed=true;}});
}
