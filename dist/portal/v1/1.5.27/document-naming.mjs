// Suggested document metadata titles. Original filenames and storage keys are separate.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const DOCUMENT_COMPANY_CODES=Object.freeze({vision_accounts:'VA',legalkey:'LK',northreach:'NR',amplify:'AM',smartketing:'SM',umber:'UM',casa_norte:'CN'});
const validId=value=>typeof value==='string'&&UUID.test(value);
const validCode=value=>typeof value==='string'&&/^[A-Z0-9][A-Z0-9-]{0,39}$/.test(value);
function dateOnly(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'T00:00:00Z'))||new Date(value+'T00:00:00Z').toISOString().slice(0,10)!==value)throw new Error('Selecciona una fecha válida para el documento.');
 return value;
}
export function currentDocumentDate(now=new Date()){
 if(!(now instanceof Date)||!Number.isFinite(now.getTime()))throw new Error('No se pudo confirmar la fecha del documento.');
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const value=Object.fromEntries(parts.map(part=>[part.type,part.value]));return dateOnly(value.year+'-'+value.month+'-'+value.day);
}
export function documentNamingContext({project,service=null}={}){
 if(!project||!validId(project.id)||(project.client_id!=null&&!validId(project.client_id)))throw new Error('Actualiza el proyecto antes de sugerir el título.');
 if(service!==null&&(!validId(service.id)||service.project_id?.toLowerCase()!==project.id.toLowerCase()||service.active!==true||!Object.hasOwn(DOCUMENT_COMPANY_CODES,service.firm_key)))throw new Error('Selecciona un servicio vigente de este proyecto.');
 return Object.freeze({projectId:project.id.toLowerCase(),clientId:project.client_id??null,firmKey:service?.firm_key??null});
}
export function suggestDocumentTitle({projectId,firmKey=null,clientCode=null,documentName,date=currentDocumentDate()}={}){
 if(!validId(projectId))throw new Error('Actualiza el proyecto antes de sugerir el título.');
 const companyCode=firmKey===null?'GEN':DOCUMENT_COMPANY_CODES[firmKey];
 if(!companyCode)throw new Error('No se pudo confirmar la empresa del documento.');
 const existingCode=clientCode===null?null:String(clientCode).trim().toUpperCase();
 if(existingCode!==null&&!validCode(existingCode))throw new Error('Revisa el código del cliente.');
 const code=existingCode||'PRJ-'+projectId.replaceAll('-','').slice(0,12).toUpperCase();
 if(typeof documentName!=='string'||!documentName.trim()||/[\x00-\x1f\x7f]/.test(documentName))throw new Error('Escribe el nombre del documento.');
 const base=documentName.trim().replace(/\.(?:pdf|png|jpe?g)$/i,'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
 const segment=base.replace(/[^A-Za-z0-9_-]+/g,'_').replace(/_+/g,'_').replace(/^[_-]+|[_-]+$/g,'')||'Documento';
 const suffix='_'+dateOnly(date),prefix=code+'_'+companyCode+'_';
 const available=240-prefix.length-suffix.length;
 if(available<1)throw new Error('El código es demasiado largo para el título.');
 const document=segment.slice(0,available).replace(/_+$/,'')||'Documento';
 return Object.freeze({title:prefix+document+suffix,clientCode:code,clientCodeSource:existingCode?'client':'project',companyCode,date});
}
