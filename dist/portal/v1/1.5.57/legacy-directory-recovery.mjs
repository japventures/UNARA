/** PRIVATE phase-56 bridge. Reads only an existing V1 journal/receipt.
 * It never renders the legacy editor and exposes no legacy write/retry method.
 * Packaging pins the imported V1 controller to published 1.5.55.
 */
import {createClientDirectoryController} from '../1.5.55/client-directory-controller.mjs';
export function createLegacyDirectoryRecovery({client,storage,getContext,onChange,onDenied,onRecovered,onClose,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function')throw TypeError('Falta el contexto de recuperación.');
 let active=false,disposed=false,opened=false,reported=false;
 const context=()=>{try{return getContext()||{};}catch{return {};}};
 const allowed=()=>!disposed&&active&&context().allowed===true;
 const notify=()=>{if(allowed())try{onChange();}catch{}};
 const legacy=createClientDirectoryController({client,storage,
  getContext:()=>({...context(),allowed:allowed(),projects:[]}),waitForAuthorization,
  onDenied:()=>{if(allowed())try{onDenied?.();}catch{}},
  onChange:()=>{
   if(!allowed())return;
   const state=legacy.getState();
   if(opened&&!state.busy&&state.status==='ready'&&!state.pending&&!reported){reported=true;try{onRecovered?.();}catch{}}
   notify();
  }
 });
 function open(){if(disposed||context().allowed!==true)return;active=true;opened=true;reported=false;legacy.open();notify();}
 function query(){if(!allowed()||legacy.getState().busy)return;void legacy.load();}
 function close(){if(disposed||legacy.getState().busy)return;active=false;legacy.reset();opened=false;try{onClose?.();}catch{}}
 function render(document){
  const root=document.createElement('section');root.className='card';root.setAttribute('aria-label','Recuperar confirmación anterior');
  if(!allowed())return root;
  const state=legacy.getState(),heading=document.createElement('h2'),copy=document.createElement('p'),button=document.createElement('button'),back=document.createElement('button');
  heading.textContent='Confirmación anterior de clientes o contactos';
  copy.setAttribute('role','status');copy.textContent=state.busy?'Consultando el recibo y los registros originales…':state.status==='ready'&&!state.pending?'La referencia anterior quedó resuelta. Puedes volver al directorio.':'Se conserva una operación de la versión anterior. Consulta su resultado antes de editar en el directorio actualizado.';
  button.type='button';button.className='secondary';button.textContent='Consultar resultado anterior';button.disabled=state.busy;button.addEventListener('click',query);
  back.type='button';back.className='secondary';back.textContent='Volver al directorio';back.disabled=state.busy;back.addEventListener('click',close);
  root.append(heading,copy,button,back);return root;
 }
 return Object.freeze({open,query,close,render,getState:()=>Object.freeze({active:allowed(),busy:active&&legacy.getState().busy,pending:active&&legacy.getState().pending}),reset(){active=false;opened=false;reported=false;legacy.reset();},dispose(){if(disposed)return;active=false;disposed=true;legacy.dispose();}});
}
