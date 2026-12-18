// Capture and remove credentials before importing setup code or requesting configuration.
let fragment=String(location.hash||''),scrubFailed=false;
try{history.replaceState(null,'',location.pathname);}catch{fragment='';scrubFailed=true;}
const root=document.querySelector('#activation')??document.querySelector('#app');
let mounted=null,disposed=false,invitation=null,requestAbort=null,configAbort=null;
const wipe=()=>{fragment='';if(invitation){invitation.tokenHash='';if(invitation.session){invitation.session.access_token='';invitation.session.refresh_token='';}}invitation=null;};
const unavailable=()=>{if(disposed||!root)return;const h=document.createElement('h1'),p=document.createElement('p');h.textContent='Acceso no disponible';p.textContent='No se pudo preparar la cuenta. Vuelve a intentarlo o contacta a UNARA.';root.replaceChildren(h,p);root.setAttribute('aria-busy','false');};
addEventListener('pagehide',()=>{disposed=true;wipe();requestAbort?.abort();configAbort?.abort();mounted?.dispose();mounted=null;if(root){const p=document.createElement('p');p.textContent='La configuración se cerró. Abre nuevamente tu enlace o inicia sesión.';root.replaceChildren(p);root.setAttribute('aria-busy','false');}});
async function boot(){
 try{
  if(scrubFailed||!root)throw Error('link');
  const [{readPublicConfiguration},{readActivationLink},{createActivationProgress},{mountActivation},{completeActivation},{createInvitationContinuation}]=await Promise.all([
   import('../1.0.1/configuration.mjs'),import('../1.5.25/activation-link.mjs'),import('../1.5.27/activation-progress.mjs'),import('./activation-view.mjs?v=1.3.10'),import('../1.5.26/activation-completion.mjs'),import('./invitation-continuation.mjs')
  ]);
  if(disposed)return;
  let normalized=fragment,normalizedSb=false;
  const params=new URLSearchParams(normalized.replace(/^#/,''));
  if(params.has('sb')){
   if(params.getAll('sb').length!==1||params.get('sb')!=='')invitation={type:'invalid',tokenHash:''};
   else{params.delete('sb');normalized='#'+params.toString();normalizedSb=true;}
  }
  if(!invitation)invitation=readActivationLink({hash:normalized,pathname:location.pathname},{replaceState(){}});
  if(normalizedSb&&(invitation?.mode!=='session'||invitation.type!=='recovery'))invitation={type:'invalid',tokenHash:''};
  fragment='';normalized='';for(const key of [...params.keys()])params.delete(key);
  configAbort=new AbortController();
  const response=await fetch('app-config.json',{cache:'no-store',signal:configAbort.signal});if(disposed)return;if(!response.ok)throw Error('config');
  const cfg=readPublicConfiguration(await response.json());if(disposed)return;configAbort=null;
  const {createClient}=await import('../1.0.1/vendor/supabase-js-2.119.2.mjs');if(disposed)return;
  const client=createClient(cfg.supabaseUrl,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  const continuation=createInvitationContinuation(cfg);
  mounted=mountActivation({root,auth:client.auth,invitation,progress:createActivationProgress(sessionStorage),
   onComplete:async ownerId=>{try{return await completeActivation(client,ownerId);}catch(error){
    try{const result=await client.rpc('unara_v1_invitation_week_status',{p_user_id:ownerId});const w=result?.data;
     if(!result?.error&&w?.schema_version===1&&w.user_id===ownerId&&w.expired===true&&w.completed===false){const expired=Error('activation_expired');expired.activationExpired=true;throw expired;}
    }catch(statusError){if(statusError?.activationExpired===true)throw statusError;}
    throw error;
   }},onReady:()=>location.assign('./index.html'),
   onRequestContinuation:async input=>{
    if(disposed||requestAbort)throw Error('La solicitud no está disponible.');
    const controller=new AbortController();requestAbort=controller;
    try{return await continuation.request(input.email,{signal:controller.signal});}
    finally{input.email='';if(requestAbort===controller)requestAbort=null;}
   }});
  wipe();
  await mounted.ready;
 }catch{wipe();mounted?.dispose();mounted=null;unavailable();}
}
void boot();
