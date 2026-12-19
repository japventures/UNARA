// The server arbitrates concurrent writes. Only inspect already visible rows here.
export function labelKey(value){
 return String(value??'').normalize('NFC').trim().replace(/\s+/gu,' ')
  .replace(/[A-ZÁÉÍÓÚÜÑ]/g,c=>c.toLowerCase()).replace(/[áéíóúü]/g,c=>'aeiouu'['áéíóúü'.indexOf(c)])
  .replace(/ (?=[0-9])/g,'');
}
const emailKey=value=>String(value??'').trim().toLowerCase();
export function checkClient(rows,input,ownId){
 const key=labelKey(input.display_name),email=emailKey(input.email);
 const own=ownId?rows.find(row=>row.id===ownId):null
 const retained=own&&emailKey(own.profile?.email??own.email)===email
 for(const row of rows){
  if(ownId&&row.id===ownId)continue;
  if((key&&key===labelKey(row.display_name))||(email&&!retained&&email===emailKey(row.profile?.email??row.email)))
   throw Error('Ya existe un cliente con ese nombre o correo. Revisa el directorio antes de guardar.');
 }
}
export function checkProject(rows,title,ownId){
 const key=labelKey(title);
 for(const row of rows)if((!ownId||row.id!==ownId)&&key&&key===labelKey(row.title))
  throw Error('Ya existe un proyecto con ese nombre. Revisa Proyectos antes de guardar.');
}
