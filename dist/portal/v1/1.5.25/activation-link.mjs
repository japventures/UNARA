export function readActivationLink(location,history) {
 const fragment=String(location.hash||'').slice(1);
 const params=new URLSearchParams(fragment);
 // Remove credentials before loading configuration or making an auth request.
 history.replaceState(null,'',location.pathname);
 if(!fragment)return null;
 const invalid=()=>({type:'invalid',tokenHash:''});
 if([...params.keys()].some(k=>params.getAll(k).length!==1))return invalid();
 // Invitations already emailed by UNARA used this single-parameter format.
 if(params.has('invite')){
  const tokenHash=params.get('invite');
  if(params.size!==1||!tokenHash||tokenHash.length>4096)return invalid();
  return {type:'invite',tokenHash};
 }
 if(params.has('error')||params.has('error_code')){
  return {type:'invalid',tokenHash:'',reason:params.get('error_code')==='otp_expired'?'expired_or_used':'invalid'};
 }
 if(!['invite','recovery'].includes(params.get('type')))return invalid();
 const type=params.get('type');
 if(params.has('token_hash')){
  const tokenHash=params.get('token_hash');
  if(params.size!==2||!tokenHash||tokenHash.length>4096)return invalid();
  return {type,tokenHash};
 }
 const allowed=new Set(['type','access_token','refresh_token','expires_in','expires_at','token_type']);
 const access_token=params.get('access_token'),refresh_token=params.get('refresh_token');
 if([...params.keys()].some(k=>!allowed.has(k))||!access_token||!refresh_token||
    access_token.length>16384||refresh_token.length>4096)return invalid();
 return {mode:'session',type,session:{access_token,refresh_token}};
}
