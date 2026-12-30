import {isActivationCallback} from '../1.5.25/activation-route.mjs';
try{
 if(new URLSearchParams(location.hash.slice(1)).get('type')==='recovery')await import('../1.5.38/security-entry.mjs');
 else if(isActivationCallback(location.hash)){
  const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('../1.0.2/activate.css',import.meta.url).href;document.head.append(style);
  await import('../1.5.41/activation-entry.mjs');
 }else await import('./app.mjs?v=1.4.0-f7d48cad694c');
}catch{
 const root=document.querySelector('#app'),message=document.createElement('p');message.textContent='No se pudo abrir el portal. Vuelve a intentarlo en unos minutos.';message.setAttribute('role','alert');root.replaceChildren(message);
}
