import {createSelfSecurityTransport} from '../1.5.38/self-security-transport.mjs';
import {readPublicConfiguration} from '../1.3.0/configuration.mjs';
import {mountPortal} from './portal.mjs?v=1.4.0-f7d48cad694c';
const root=document.querySelector('#app');
const el=(tag,props={},...children)=>{const n=root.ownerDocument.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else n.setAttribute(k,v);}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:root.ownerDocument.createTextNode(String(c)));return n;};
const notice=(text,error=false)=>el('p',{class:'notice'+(error?' error':''),role:error?'alert':'status',text});
async function boot(){
 try{const result=await fetch('app-config.json',{cache:'no-store'});if(!result.ok)throw Error();const cfg=readPublicConfiguration(await result.json());
 const {createClient}=await import('../1.0.1/vendor/supabase-js-2.119.2.mjs');
 const securityTransport=createSelfSecurityTransport({supabaseUrl:cfg.supabaseUrl});
 const client=createClient(cfg.supabaseUrl,cfg.publishableKey,{global:{fetch:securityTransport.fetch},auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
 await mountPortal({root,client,bindAuthRequest:securityTransport.bindAuthRequest}).ready;
 }catch{root.replaceChildren(el('section',{class:'card auth'},el('h1',{text:'UNARA · Portal interno'}),notice('El portal no está disponible en este momento. No se cargaron datos.'),el('p',{class:'muted',text:'Vuelve a intentarlo en unos minutos. Si continúa, contacta a UNARA.'})));}
}
void boot();
