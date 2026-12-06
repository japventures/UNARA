// Only the current invited identity can record its own completed setup.
const fail=()=>new Error('No se pudo confirmar el alta.');
export async function completeActivation(client,expectedOwner){
 const before=await client.auth.getUser(),owner=before.data?.user;
 if(before.error||!owner?.id||owner.id!==expectedOwner||owner.is_anonymous===true)throw fail();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
 try{
  const request=client.rpc('unara_v1_team_activation_complete');
  const {data,error}=await request.abortSignal(controller.signal);
  const after=await client.auth.getUser();
  if(error||after.error||after.data?.user?.id!==owner.id||!data||data.schema_version!==1||
    typeof data.email!=='string'||data.email!==String(owner.email||'').trim().toLowerCase()||
    !['pending','invited','active','error','expired'].includes(data.state)||
    typeof data.access_active!=='boolean'||!data.steps||
    data.steps.email_confirmed!==true||data.steps.password_ready!==true||data.steps.mfa_ready!==true||
    typeof data.steps.completion_recorded!=='boolean'||
    !data.steps.completion_recorded&&!data.access_active||
    data.access_active&&data.state!=='active'||['error','expired'].includes(data.state))throw fail();
  return Object.freeze({accessActive:data.access_active,completed:data.steps.completion_recorded,state:data.state});
 }finally{clearTimeout(timer);}
}
