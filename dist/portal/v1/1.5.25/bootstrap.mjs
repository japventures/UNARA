import {isActivationCallback} from './activation-route.mjs';
try{
 if(isActivationCallback(location.hash)){
  const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('../1.0.2/activate.css',import.meta.url).href;document.head.append(style);
  await import('./activation-entry.mjs');
 }else await import('../1.5.24/app.mjs');
}catch{
 const root=document.querySelector('#app'),message=document.createElement('p');message.textContent='No se pudo abrir el portal. Vuelve a intentarlo en unos minutos.';message.setAttribute('role','alert');root.replaceChildren(message);
}
