// UI resume hints only. Never tokens, passwords, QR secrets, roles or authorization.
const PREFIX='unara.activation.v1.';
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(id);
export function createActivationProgress(storage) {
 return Object.freeze({
  read(userId){
   if(!validId(userId))return null;
   try{
    const raw=storage.getItem(PREFIX+userId);if(!raw||raw.length>1024)return null;
    const value=JSON.parse(raw);
    if(value.version!==1||value.userId!==userId||typeof value.passwordComplete!=='boolean'||
      typeof value.enrollmentPending!=='boolean'||
      !(value.factorId===null||validId(value.factorId)))return null;
    return {passwordComplete:value.passwordComplete,enrollmentPending:value.enrollmentPending,factorId:value.factorId};
   }catch{return null;}
  },
  write(userId,value){
   if(!validId(userId)||typeof value.passwordComplete!=='boolean'||
     typeof value.enrollmentPending!=='boolean'||
     !(value.factorId===null||validId(value.factorId)))throw new Error('No se pudo conservar el paso de configuración.');
   storage.setItem(PREFIX+userId,JSON.stringify({version:1,userId,passwordComplete:value.passwordComplete,enrollmentPending:value.enrollmentPending,factorId:value.factorId}));
  },
  clear(userId){if(validId(userId))storage.removeItem(PREFIX+userId);}
 });
}
