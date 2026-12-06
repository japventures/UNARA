import {readPublicConfiguration} from '../1.0.1/configuration.mjs';
import {readActivationLink} from '../1.5.25/activation-link.mjs';
import {createActivationProgress} from '../1.5.27/activation-progress.mjs';
import {mountActivation} from './activation-view.mjs';
import {completeActivation} from '../1.5.26/activation-completion.mjs';
const invitation=readActivationLink(location,history);
const root=document.querySelector('#activation')??document.querySelector('#app');
let mounted;
async function boot(){
 try{
  const response=await fetch('app-config.json',{cache:'no-store'});if(!response.ok)throw Error();
  const cfg=readPublicConfiguration(await response.json());
  const {createClient}=await import('../1.0.1/vendor/supabase-js-2.119.2.mjs');
  const client=createClient(cfg.supabaseUrl,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  mounted=mountActivation({root,auth:client.auth,invitation,progress:createActivationProgress(sessionStorage),
    onComplete:ownerId=>completeActivation(client,ownerId),onReady:()=>location.assign('./index.html')});
  await mounted.ready;
 }catch{
  const heading=document.createElement('h1'),text=document.createElement('p');heading.textContent='Acceso no disponible';text.textContent='No se pudo preparar la cuenta. Vuelve a intentarlo o contacta a UNARA.';
  root.replaceChildren(heading,text);root.setAttribute('aria-busy','false');
 }
}
addEventListener('pagehide',()=>{mounted?.dispose();const text=document.createElement('p');text.textContent='La configuración se cerró. Abre nuevamente tu enlace o inicia sesión.';root.replaceChildren(text);});
void boot();
