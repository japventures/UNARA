export function isActivationCallback(hash){
 const p=new URLSearchParams(String(hash||'').replace(/^#/,''));
 return ['invite','recovery'].includes(p.get('type'))||
 ['invite','token_hash','access_token','refresh_token','error','error_code'].some(k=>p.has(k));
}
