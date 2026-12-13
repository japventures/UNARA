const TYPES=Object.freeze({signature:'Firma completa',initials:'Iniciales',date:'Fecha',text:'Texto'});
const labelOf=f=>Object.hasOwn(TYPES,f.type)?TYPES[f.type]:'Campo no reconocido';
const STEPS=[['document','Documento'],['signers','Firmantes'],['fields','Colocar campos'],['review','Revisar']];
const MAX_BYTES=10*1024*1024,MAX_SIGNERS=10,MAX_FIELDS=100,MAX_PAGES=200;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STATUS={draft:'Borrador',preparing:'Preparando',ready:'Listo para enviar',sending:'Confirmando envío',sent:'Enviado',partially_signed:'Firmas pendientes',completed:'Firmas completas · archivo pendiente',archiving:'Guardando PDF firmado',archived:'PDF firmado guardado',needs_review:'Requiere revisión',declined:'Rechazado',failed:'Requiere revisión',provider_unknown:'Envío por confirmar',cancelled:'Cancelado',expired:'Vencido'};
const clone=value=>structuredClone(value);
const round=value=>Math.round(Number(value)*1000000)/1000000;
function quantizedBox(field){const unit=1000000,x=Math.max(0,Math.min(unit-1,Math.floor(field.x*unit+1e-7))),y=Math.max(0,Math.min(unit-1,Math.floor(field.y*unit+1e-7))),width=Math.max(1,Math.min(unit-x,Math.floor(field.width*unit+1e-7))),height=Math.max(1,Math.min(unit-y,Math.floor(field.height*unit+1e-7)));return {x:x/unit,y:y/unit,width:width/unit,height:height/unit};}
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const id=()=>crypto.randomUUID();
const safeText=value=>typeof value==='string'?value:'';
const stable=value=>JSON.stringify(value,function(key,v){return v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v;});
const terminalState=value=>!['draft',undefined,null].includes(value);
let pdfLibraryPromise;
async function pdfLibrary(){
 if(!pdfLibraryPromise)pdfLibraryPromise=import('../../vendor/pdfjs/pdf.mjs').then(module=>{module.GlobalWorkerOptions.workerSrc=new URL('./signature-pdf-worker.mjs',import.meta.url).href;return module;}).catch(error=>{pdfLibraryPromise=null;throw error;});
 return pdfLibraryPromise;
}
function fileName(value){const name=safeText(value).trim();if(!name||name.length>240||/[\\/\x00-\x1f]/.test(name)||!/\.pdf$/i.test(name))throw Error('Selecciona un archivo con nombre y extensión PDF válidos.');return name;}
function sameId(a,b){return typeof a==='string'&&a===b;}

export function mountSignatureWizard(options={}){
 const {root}=options,doc=root?.ownerDocument;
 if(!doc?.createElement)throw TypeError('Falta el contenedor de la solicitud.');
 let props={services:[],documents:[],savedRequests:[],busy:false,providerStatus:{ready:false,mode:null},...options};
 const company=props.companyId;
 const scoped=Boolean(company);
 const serviceAllowed=s=>s.active===true&&s.project_id===project.id&&(!scoped||s.company_id===company);
 const docAllowed=d=>d.active===true&&d.project_id===project.id&&(!scoped||d.company_id===company&&props.services.some(s=>serviceAllowed(s)&&s.id===d.service_id));
 const project=props.project,projectValid=Boolean((!scoped||props.signatureGrant===true&&props.services.some(serviceAllowed))&&project&&UUID.test(project.id||'')&&project.status==='active');
 const el=(tag,attrs={},...children)=>{const n=doc.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:doc.createTextNode(String(c)));return n;};
 let disposed=false,localBusy=false,pendingOperation=null,restoredPendingSend=false,sourceGeneration=0,renderGeneration=0,loadingTask=null,pdfDocument=null,renderTask=null,resizeObserver=null,resizeFrame=null;
 let activeStep='document',currentPage=1,selectedSignerId='',selectedFieldId='',sourceFile=null,sourceDocumentId=null,sourceName='',sourceHash=null,previewBlob=null,pages=[],signers=[],fields=[],saved=null,savedFingerprint=null,requestId=id(),errorMessage='',noticeMessage='',saveUncertain=false;
 const controls=[],editables=[],stepButtons=new Map(),panels=new Map(),urls=new Set(),uncertainRequestIds=new Set();
 const shell=el('section',{class:'unara-signature-wizard','aria-label':'Solicitar firmas'});
 const feedback=el('p',{class:'sw-feedback',role:'alert',hidden:true}),statusLine=el('p',{class:'sw-feedback sw-feedback--notice',role:'status',hidden:true});
 const block=()=>props.busy===true||scoped&&(props.signatureGrant!==true||props.companyId!==company)||localBusy||disposed||!projectValid||props.project?.id!==project.id||props.project?.status!=='active';
 const providerReady=()=>props.providerStatus?.ready===true&&['test','live'].includes(props.providerStatus.mode);
 const frozen=()=>terminalState(saved?.state);
 const sendBlocked=()=>block()||saveUncertain||Boolean(saved&&!['draft','ready'].includes(saved.state));
 const editingBlocked=()=>block()||frozen()||saveUncertain;
 function button(text,action,{primary=false,enabled=()=>true,editable=false,className=''}={}){
  const n=el('button',{type:'button',text,class:'sw-button'+(primary?' sw-button--primary':'')+(className?' '+className:'')});
  const allowed=()=>!(editable?editingBlocked():block())&&enabled();
  n.addEventListener('click',()=>{if(allowed())action();});controls.push({node:n,allowed});return n;
 }
 function track(n){editables.push(n);return n;}
 function field(label,n,help){return el('label',{class:'sw-field'},el('span',{text:label}),n,help?el('small',{text:help}):null);}
 function alert(message=''){errorMessage=message;feedback.textContent=message;feedback.hidden=!message;}
 function announce(message=''){noticeMessage=message;statusLine.textContent=message;statusLine.hidden=!message;}
 function changed(){if(editingBlocked())return;alert();announce();refreshState();review();}
 function titleValue(){return title.value.trim();}
 function documentError(){
  if(!projectValid)return 'Selecciona un proyecto activo antes de preparar la solicitud.';
  if(!pdfDocument||!pages.length||!sourceHash)return 'Sube un PDF o selecciona un documento del proyecto.';
  if(pages.some(page=>page.rotation!==0))return 'Este PDF tiene páginas giradas. Sube una copia con la orientación de sus páginas normalizada antes de colocar firmas.';
  if(!titleValue()||titleValue().length>240)return 'Escribe un nombre para el documento, de hasta 240 caracteres.';
  if(scoped&&(!destination.value||sourceDocumentId&&!props.documents.some(d=>docAllowed(d)&&d.id===sourceDocumentId)))return 'Confirma el documento y el servicio de la empresa.';
  if(destination.value&&!props.services.some(s=>s.id===destination.value&&serviceAllowed(s)))return 'Selecciona una carpeta disponible del proyecto.';
  return '';
 }
 function signerError(){
  if(!signers.length)return 'Agrega al menos una persona que deba firmar.';
  if(signers.length>MAX_SIGNERS)return 'Puedes agregar hasta 10 firmantes por solicitud.';
  const emails=new Set();
  for(const signer of signers){
   if(signer.external&&(!signer.given?.trim()||!signer.family?.trim()))return 'Completa los nombres y apellidos de cada firmante externo.';
   if(signer.memberId&&!members().some(m=>m.id===signer.memberId&&m.name===signer.name&&m.email===signer.email))return 'Vuelve a elegir a la persona en el directorio del proyecto.';
   if(!signer.name.trim()||signer.name.trim().length>120)return 'Completa el nombre de cada firmante.';
   const email=signer.email.trim().toLowerCase();
   if(email.length>254||!EMAIL.test(email))return 'Revisa el correo de cada firmante.';
   if(emails.has(email))return 'Usa un correo diferente para cada firmante.';
   emails.add(email);
  }
  return '';
 }
 function fieldError(){
  if(fields.some(f=>!Object.hasOwn(TYPES,f.type)))return 'Revisa los tipos de campo antes de continuar.';
  if(!fields.length)return 'Coloca al menos una firma en el documento.';
  if(fields.length>MAX_FIELDS)return 'Puedes colocar hasta 100 campos en este documento.';
  for(const signer of signers)if(!fields.some(f=>f.signer_id===signer.id&&f.type==='signature'))return 'Falta colocar la firma de '+(signer.name.trim()||'una persona')+'.';
  for(const f of fields)if(f.height*(pages[f.page-1]?.height||0)>150.0001)return 'La casilla de firma es demasiado alta. Reduce su tamaño para continuar.';
  for(const f of fields)if(!signers.some(s=>s.id===f.signer_id)||!Number.isInteger(f.page)||f.page<1||f.page>pages.length||![f.x,f.y,f.width,f.height].every(Number.isFinite)||f.x<0||f.y<0||f.width<=0||f.height<=0||f.x+f.width>1.000001||f.y+f.height>1.000001)return 'Revisa la posición de las firmas.';
  return '';
 }
 function validation(){return documentError()||signerError()||fieldError();}
 function payload(){
  return {title:titleValue(),destination_service_id:destination.value||null,source_document_id:sourceDocumentId||null,source_sha256:sourceHash,filename:sourceName,message:message.value.trim(),signers:signers.map(s=>({id:s.id,name:s.name.trim(),email:s.email.trim().toLowerCase()})),fields:fields.map(f=>({id:f.id,signer_id:f.signer_id,type:f.type,page:f.page,...quantizedBox(f)})),pages:pages.map(p=>({width:p.width,height:p.height,rotation:p.rotation}))};
 }
 function fingerprint(){return JSON.stringify(payload());}
 function savedMatches(row,{allowNewSource=false}={}){
  if(!row||row.id!==requestId||row.project_id!==project.id||!UUID.test(row.source_document_id||''))return false;
  const expected=payload();if(!expected.source_document_id&&allowNewSource)expected.source_document_id=row.source_document_id;
  const actual={title:safeText(row.title).trim(),destination_service_id:row.destination_service_id||null,source_document_id:row.source_document_id,source_sha256:row.source_sha256,filename:row.filename,message:safeText(row.message).trim(),signers:row.signers,fields:row.fields,pages:row.pages};
  return stable(actual)===stable(expected);
 }
 function freshSaved(){return Boolean(saved&&['draft','ready'].includes(saved.state)&&savedFingerprint===fingerprint()&&savedMatches(saved));}
 function sourceMatches(expectedHash,expectedPages){
  if(typeof expectedHash!=='string'||!/^[0-9a-f]{64}$/i.test(expectedHash)||expectedHash.toLowerCase()!==sourceHash||!Array.isArray(expectedPages)||expectedPages.length!==pages.length)return false;
  if(expectedPages.some(p=>!p||typeof p.width!=='number'||typeof p.height!=='number'||typeof p.rotation!=='number'))return false;
  return stable(expectedPages.map(p=>({width:p.width,height:p.height,rotation:p.rotation})))===stable(pages);
 }
 function reconcileCurrent(){
  const row=(Array.isArray(props.savedRequests)?props.savedRequests:[]).find(r=>r.id===(saved?.id||requestId)&&r.project_id===project.id);if(!row)return;
  const terminal=['sent','completed','archiving','archived','declined','cancelled'].includes(row.state);
  if(terminal){uncertainRequestIds.delete(row.id);saved=requestDto(row);sourceDocumentId=row.source_document_id||sourceDocumentId;savedFingerprint=null;saveUncertain=false;restoredPendingSend=false;return;}
  if(uncertainRequestIds.has(row.id)||restoredPendingSend){saveUncertain=true;savedFingerprint=null;return;}
  if(row.state==='ready'){saved=requestDto(row);sourceDocumentId=row.source_document_id||sourceDocumentId;const matches=savedMatches(row);savedFingerprint=matches?fingerprint():null;saveUncertain=!matches;return;}
  if(row.state!=='draft'){saved=requestDto(row);sourceDocumentId=row.source_document_id||sourceDocumentId;savedFingerprint=null;saveUncertain=false;return;}
  if(savedMatches(row,{allowNewSource:!sourceDocumentId})){saved=requestDto(row);sourceDocumentId=row.source_document_id;savedFingerprint=fingerprint();saveUncertain=false;}
  else if(saved&&row.revision!==saved.revision){saveUncertain=true;savedFingerprint=null;}
 }

 function refreshState(){
  for(let i=controls.length-1;i>=0;i--)if(!shell.contains(controls[i].node))controls.splice(i,1);
  for(let i=editables.length-1;i>=0;i--)if(!shell.contains(editables[i]))editables.splice(i,1);
  for(const n of overlay.children)n.disabled=editingBlocked();
  for(const n of editables)n.disabled=editingBlocked();
  for(const item of controls)item.node.disabled=!item.allowed();
  for(const[key,n]of stepButtons){n.setAttribute('aria-current',activeStep===key?'step':'false');n.disabled=block();}
  providerBadge.textContent=providerReady()?(props.providerStatus.mode==='test'?'Modo de prueba':'Servicio conectado'):'Conexión pendiente';
  providerBadge.className='sw-provider'+(providerReady()&&props.providerStatus.mode==='live'?' sw-provider--ready':'');
  providerHint.textContent=props.providerStatus?.mode==='test'?'En modo de prueba, SignWell redirige los correos al propietario de la cuenta. Los firmantes no reciben la solicitud.':safeText(props.providerStatus?.message);
  providerHint.hidden=!providerHint.textContent;
  const problem=validation();saveButton.disabled=editingBlocked()||Boolean(problem);
  sendButton.textContent=props.providerStatus?.mode==='test'?'Enviar solicitud de prueba':'Enviar solicitud';
  sendButton.disabled=sendBlocked()||!providerReady()||Boolean(problem)||typeof props.onSend!=='function'||saved?.state==='ready'&&!freshSaved();
  const modified=Boolean(saved)&&saved.state==='draft'&&!freshSaved();
  saveHint.textContent=localBusy?'Procesando…':saveUncertain?'No se pudo confirmar la última operación. Conservamos esta preparación; actualiza su estado antes de continuar.':frozen()?'Esta solicitud ya salió del borrador. Puedes consultar su estado abajo.':modified?'Hay cambios por guardar antes de enviar.':saved?'Borrador guardado.':'El PDF y la solicitud se guardan al elegir Guardar borrador.';
  if(!providerReady())sendHint.textContent='Puedes preparar y guardar el borrador. El envío estará disponible cuando se conecte el servicio de firma.';
  else if(saved?.state==='ready'&&freshSaved())sendHint.textContent='La solicitud está preparada. Al enviar, cada firmante recibirá su enlace por correo.';
  else if(frozen())sendHint.textContent='Consulta el estado de esta solicitud en la lista inferior.';
  else if(!freshSaved())sendHint.textContent='Al enviar guardaremos esta preparación y después enviaremos los enlaces por correo.';
  else sendHint.textContent='Al enviar, cada firmante recibirá su enlace por correo. No necesita una cuenta en el portal.';
  stepCount.textContent=String(STEPS.findIndex(([k])=>k===activeStep)+1)+' de '+STEPS.length;
 }
 function setStep(key){
  if(block()||!panels.has(key))return;
  const index=STEPS.findIndex(([k])=>k===key);
  const problem=index>=1?documentError():'',nextProblem=!problem&&index>=2?signerError():'',lastProblem=!problem&&!nextProblem&&index>=3?fieldError():'';
  if(problem||nextProblem||lastProblem){alert(problem||nextProblem||lastProblem);return;}
  activeStep=key;for(const[k,n]of panels)n.hidden=k!==key;alert();refreshState();review();
  if(key==='fields'){
   if(preferred&&props.documentKind==='contract'&&!saved&&!editingBlocked()&&appliedTo!==currentContract()&&(!fields.length||appliedTo)){
    corner.value=preferred;applyInitials();
   }
   renderSignerChoices();renderFieldList();void drawPage();}
  const heading=panels.get(key).querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus();}
 }
 function requestDto(value){
  if(!value||!UUID.test(value.id||'')||value.project_id!==project.id||!Number.isSafeInteger(value.revision)||value.revision<1)throw Error('No se pudo confirmar el borrador guardado. Actualiza antes de continuar.');
  return value;
 }
 async function saveDraft(){
  const problem=validation();if(editingBlocked()||problem){if(problem)alert(problem);return;}
  if(typeof props.onUploadAndSaveDraft!=='function'||typeof props.onSaveExistingDraft!=='function'){alert('El guardado de solicitudes todavía no está disponible.');return;}
  const input=payload(),ticket=sourceGeneration;
  pendingOperation='save';localBusy=true;alert();announce('Guardando borrador…');refreshState();
  try{
   const options={requestId,expectedRevision:saved?.revision||0};
   const result=sourceDocumentId?await props.onSaveExistingDraft(input,options):await props.onUploadAndSaveDraft(sourceFile,input,options);
   if(disposed||ticket!==sourceGeneration)return;
   const candidate=requestDto(result);if(!savedMatches(candidate,{allowNewSource:!sourceDocumentId}))throw Error('El borrador confirmado no coincide con esta preparación. Actualiza y abre la versión guardada antes de continuar.');saved=candidate;sourceDocumentId=saved.source_document_id;requestId=saved.id;saveUncertain=false;savedFingerprint=fingerprint();
   props.savedRequests=replaceRequest(props.savedRequests,saved);announce('Borrador guardado.');renderRequests();return saved;
  }catch(error){if(!disposed&&ticket===sourceGeneration){saveUncertain=error?.confirmedRejection!==true;alert(safeText(error?.message)||'No se pudo confirmar el guardado. Actualiza antes de intentarlo otra vez.');announce();}}
  finally{if(!disposed){pendingOperation=null;localBusy=false;refreshState();review();}}
 }
 async function sendRequest(){
  const problem=validation();
  if(sendBlocked()||problem||!providerReady()||typeof props.onSend!=='function')return;
  if(saved?.state==='ready'&&!freshSaved()){alert('Abre la versión guardada de esta solicitud para revisar su contenido antes de enviar.');return;}
  if(!freshSaved()){const result=await saveDraft();if(disposed||!result||!freshSaved()||!providerReady())return;}
  const held=saved;uncertainRequestIds.add(held.id);pendingOperation='send';localBusy=true;alert();announce('Preparando el envío…');refreshState();
  try{
   const result=requestDto(await props.onSend(clone(held)));if(disposed)return;if(result.id!==held.id||!savedMatches(result))throw Error('No se pudo confirmar la correspondencia del envío. Actualiza el estado antes de continuar.');
   uncertainRequestIds.delete(held.id);restoredPendingSend=false;saved=result;savedFingerprint=fingerprint();props.savedRequests=replaceRequest(props.savedRequests,result);announce(result.error_code?(safeText(result.error_message)||'La solicitud necesita actualizar su estado antes de continuar.'):result.state==='sent'?'Solicitud enviada.':STATUS[result.state]||'Estado de la solicitud actualizado.');renderRequests();
  }catch(error){if(!disposed){if(error?.confirmedRejection!==true){uncertainRequestIds.add(held.id);saveUncertain=true;restoredPendingSend=true;}else{uncertainRequestIds.delete(held.id);restoredPendingSend=false;}alert(safeText(error?.message)||'No se pudo confirmar el envío. Actualiza el estado antes de volver a enviar.');announce();}}
  finally{if(!disposed){pendingOperation=null;localBusy=false;refreshState();review();}}
 }
 function replaceRequest(rows,row){return [row,...(Array.isArray(rows)?rows:[]).filter(r=>r.id!==row.id)];}
 async function refreshRequest(row){
  if(block()||typeof props.onRefreshRequest!=='function')return;
  pendingOperation='refresh';localBusy=true;alert();announce('Actualizando solicitud…');refreshState();
  try{
   const result=await props.onRefreshRequest(clone(row));
   if(disposed)return;
   if(result){const confirmed=requestDto(result);uncertainRequestIds.delete(confirmed.id);props.savedRequests=replaceRequest(props.savedRequests,confirmed);if(confirmed.id===(saved?.id||requestId)){if(confirmed.state==='ready'&&savedMatches(confirmed,{allowNewSource:!sourceDocumentId})){saved=confirmed;sourceDocumentId=confirmed.source_document_id;saveUncertain=false;restoredPendingSend=false;savedFingerprint=fingerprint();}else if(confirmed.state!=='draft'){restoredPendingSend=false;saved=confirmed;sourceDocumentId=confirmed.source_document_id||sourceDocumentId;saveUncertain=false;savedFingerprint=null;}else if(savedMatches(confirmed,{allowNewSource:!sourceDocumentId})){saved=confirmed;sourceDocumentId=confirmed.source_document_id;saveUncertain=false;restoredPendingSend=false;savedFingerprint=fingerprint();}else{saveUncertain=true;savedFingerprint=null;alert('El borrador guardado tiene una versión distinta. Ábrelo desde la lista para revisar su contenido antes de continuar.');}}announce('Estado actualizado.');renderRequests();}
   else{if(row.id===requestId&&!saved)saveUncertain=false;announce('No hay un registro confirmado para este borrador.');}
  }catch(error){if(!disposed){alert(safeText(error?.message)||'No se pudo actualizar la solicitud.');announce();}}
  finally{if(!disposed){pendingOperation=null;localBusy=false;refreshState();}}
 }
 const providerBadge=el('span',{class:'sw-provider'}),providerHint=el('p',{class:'sw-provider-hint',hidden:true});
 const closeButton=button('Cerrar',()=>props.onClose?.(),{enabled:()=>typeof props.onClose==='function'});
 shell.append(el('header',{class:'sw-heading'},el('div',{},el('p',{class:'sw-kicker',text:project?.title||'Proyecto requerido'}),el('h1',{text:'Solicitar firmas'})),el('div',{class:'sw-heading-actions'},providerBadge,closeButton)),providerHint);
 if(!projectValid){
  closeButton.disabled=props.busy===true;closeButton.addEventListener('click',()=>{if(!props.busy&&!disposed)props.onClose?.();});
  const choose=el('button',{type:'button',class:'sw-button sw-button--primary',text:'Elegir proyecto',disabled:props.busy===true||typeof props.onChangeProject!=='function'});choose.addEventListener('click',()=>{if(!props.busy&&!disposed)props.onChangeProject?.();});
  shell.append(el('section',{class:'sw-card'},el('h2',{text:'Selecciona un proyecto'}),el('p',{text:'La solicitud y su PDF firmado deben quedar asignados a un proyecto activo.'}),choose));
  root.replaceChildren(shell);
  return Object.freeze({dispose(){disposed=true;},setState(){},getDraftState(){return null;}});
 }
 const stepCount=el('span',{class:'sw-step-count'}),nav=el('nav',{class:'sw-steps','aria-label':'Pasos de la solicitud'});
 for(const[key,label]of STEPS){const n=button(label,()=>setStep(key));n.dataset.step=key;stepButtons.set(key,n);nav.append(n);}
 shell.append(el('div',{class:'sw-step-bar'},nav,stepCount),feedback,statusLine);
 const title=track(el('input',{type:'text',maxLength:240,'aria-label':'Nombre del documento'}));
 const destination=track(el('select',{'aria-label':'Carpeta de destino del PDF firmado'}));
 const wordEnabled=typeof props.prepareWord==='function';
 const isWord=name=>/\.docx?$/i.test(name);
 const sourceMode=track(el('select',{'aria-label':'Origen del documento'},el('option',{value:'upload',text:wordEnabled?'Subir PDF o Word':'Subir un PDF'}),el('option',{value:'existing',text:wordEnabled?'Elegir un documento del proyecto':'Elegir un PDF del proyecto'})));
 const uploadInput=track(el('input',{type:'file',accept:wordEnabled?'.pdf,.doc,.docx':'.pdf,application/pdf','aria-label':'Subir documento para firma'}));
 const existingSelect=track(el('select',{'aria-label':'Documento del proyecto'}));
 const fileSummary=el('p',{class:'sw-file-summary',role:'status',text:'Ningún documento seleccionado.'});
 const uploadBox=el('div',{class:'sw-upload-box'},field(wordEnabled?'Documento PDF o Word':'Documento PDF',uploadInput,wordEnabled?'Hasta 10 MB. Conserva el original y revisa la copia PDF antes de colocar los campos.':'Hasta 10 MB. Elige un documento sin contraseña.'));
 const existingBox=el('div',{class:'sw-existing-box',hidden:true},field('Documento disponible',existingSelect));
 const message=track(el('textarea',{rows:3,maxLength:2000,'aria-label':'Mensaje para los firmantes'}));
 const documentPanel=el('section',{class:'sw-card'},el('h2',{text:'Documento y destino'}),el('p',{class:'sw-muted',text:'El PDF firmado se guardará en la carpeta que elijas de este proyecto.'}),field('Origen',sourceMode),uploadBox,existingBox,fileSummary,el('div',{class:'sw-two-columns'},field('Nombre del documento',title),field('Guardar PDF firmado en',destination)),field('Mensaje para los firmantes · opcional',message),el('div',{class:'sw-actions'},button('Cambiar proyecto',()=>props.onChangeProject?.(),{enabled:()=>typeof props.onChangeProject==='function'}),button('Continuar',()=>setStep('signers'),{primary:true})));
 panels.set('document',documentPanel);
 // This list must already be authorized at the server, never an organization-wide directory.
 const members=()=>(props.authorizedSigners||[]).filter(m=>m.project_id===project.id&&m.company_id&&m.company_id===props.companyId&&m.active===true&&m.name&&m.email&&m.id);
 const directory=track(el('select',{'aria-label':'Usuario del proyecto'}));
 function syncDirectory(){
  directory.replaceChildren(el('option',{value:'',text:'Selecciona un usuario'}),...members().map(m=>el('option',{value:m.id,text:m.name+' · '+m.email})));
 }
 directory.addEventListener('change',()=>{
  const m=members().find(m=>m.id===directory.value);directory.value='';
  if(!m||editingBlocked()||signers.length>=MAX_SIGNERS)return;
  if(signers.some(s=>s.email.trim().toLowerCase()===m.email.trim().toLowerCase())){alert('La persona ya figura en la solicitud.');return;}
  selectedSignerId=id();signers.push({id:selectedSignerId,memberId:m.id,name:m.name,email:m.email});renderSigners();renderSignerChoices();changed();
 });
 const signerRows=el('div',{class:'sw-signers'}),signerPanel=el('section',{class:'sw-card',hidden:true},el('h2',{text:'¿Quiénes deben firmar?'}),el('p',{class:'sw-muted',text:'Agrega el nombre, los apellidos y el correo de cada firmante. No necesitan una cuenta de UNARA.'}),members().length?field('Usuario del proyecto',directory):null,signerRows,button('Agregar firmante',()=>{if(editingBlocked()||signers.length>=MAX_SIGNERS)return;const signer={id:id(),name:'',email:'',given:'',family:'',external:true};signers.push(signer);selectedSignerId=signer.id;renderSigners();renderSignerChoices();changed();signerRows.lastElementChild?.querySelector('input')?.focus();},{editable:true,enabled:()=>signers.length<MAX_SIGNERS}),el('div',{class:'sw-actions'},button('Atrás',()=>setStep('document')),button('Continuar',()=>setStep('fields'),{primary:true})));
 panels.set('signers',signerPanel);
 const fieldType=track(el('select',{'aria-label':'Tipo de campo'},...Object.entries(TYPES).map(([value,text])=>el('option',{value,text}))));
 const signerChoice=track(el('select',{'aria-label':'Firmante del campo'}));
 const pageLabel=el('span',{class:'sw-page-label',role:'status'}),canvas=el('canvas',{'aria-label':'Vista previa de la página PDF'}),overlay=el('div',{class:'sw-field-overlay'});
 const pageFrame=el('div',{class:'sw-page-frame'},canvas,overlay),previewContainer=el('div',{class:'sw-preview-container'},pageFrame);
 const previewStatus=el('p',{class:'sw-muted',role:'status'}),fieldList=el('div',{class:'sw-field-list'});
 const previousPage=button('Página anterior',()=>{if(currentPage>1){currentPage--;void drawPage();renderFieldList();refreshState();}},{enabled:()=>currentPage>1});
 const nextPage=button('Página siguiente',()=>{if(currentPage<pages.length){currentPage++;void drawPage();renderFieldList();refreshState();}},{enabled:()=>currentPage<pages.length});
 const addField=button('Agregar campo',()=>addSignature(),{primary:true,editable:true,enabled:()=>Boolean(pdfDocument)&&signers.length>0&&fields.length<MAX_FIELDS});
 // Contract presets store only the preferred corner, scoped to the current user and company.
 const prefKey=UUID.test(props.actorId||'')&&company?'unara.contract-initials.v1.'+props.actorId+'.'+company:null;
 const sides=['left','right'];
 let preferred='';
 try{const value=prefKey&&doc.defaultView.localStorage.getItem(prefKey);if(sides.includes(value))preferred=value;}catch{}
 const corner=track(el('select',{'aria-label':'Esquina de las iniciales'},
  el('option',{value:'right',text:'Inferior derecha'}),el('option',{value:'left',text:'Inferior izquierda'})));
 corner.value=preferred||'right';
 const remember=track(el('input',{type:'checkbox',checked:Boolean(preferred)}));
 const info=el('p',{class:'sw-muted',role:'status'});
 const fieldKey=f=>f.signer_id+'|'+f.page;
 const autoIds=new Set();
 let appliedTo='';
 const currentContract=()=>requestId+'|'+sourceHash+'|'+signers.map(s=>s.id).join(',');
 function applyInitials(){
  if(editingBlocked()||!pdfDocument||!sides.includes(corner.value)||!signers.length)return;
  const keep=fields.filter(f=>!autoIds.has(f.id));
  const covered=new Set(keep.filter(f=>f.type==='initials').map(fieldKey));
  const missing=signers.filter(s=>!keep.some(f=>f.signer_id===s.id&&f.type==='signature')).length;
  const pending=[];
  const fail=msg=>{info.textContent=msg;alert(msg);};
  for(const [index,p] of pages.entries()){
   const page=index+1;
   const taken=keep.filter(f=>f.page===page);
   const w=70,h=25,gap=8,margin=18;
   const cols=Math.floor((p.width-2*margin+gap)/(w+gap));
   for(const signer of signers){
    if(covered.has(fieldKey({page,signer_id:signer.id})))continue;
    if(keep.length+pending.length+1+missing>MAX_FIELDS)return fail('Se superaría el límite de '+MAX_FIELDS+' campos incluidas las firmas. No se aplicaron cambios.');
    let slot=null;
    for(let i=0;i<cols*2;i++){
     const dx=margin+i%cols*(w+gap),dy=margin+Math.floor(i/cols)*(h+gap);
     if(dy+h+margin>p.height)break;
     const f={signer_id:signer.id,page,type:'initials',x:round((corner.value==='left'?dx:p.width-dx-w)/p.width),y:round((p.height-dy-h)/p.height),width:round(w/p.width),height:round(h/p.height)};
     if(!taken.some(g=>f.x<g.x+g.width&&g.x<f.x+f.width&&f.y<g.y+g.height&&g.y<f.y+f.height)){slot=f;break;}
    }
    if(!slot)return fail('No hay espacio suficiente al pie de la página '+page+'. Coloca las iniciales manualmente.');
    slot.id=id();pending.push(slot);taken.push(slot);
   }
  }
  fields=keep.concat(pending);autoIds.clear();for(const f of pending)autoIds.add(f.id);
  appliedTo=currentContract();selectedFieldId='';renderFieldList();renderOverlays();changed();
  info.textContent='Iniciales en '+pages.length+' pág. para '+signers.length+' firmante(s). Revisa los pies de página y coloca las firmas completas.';
 }
 function clearAuto(){
  if(editingBlocked())return;
  fields=fields.filter(f=>!autoIds.has(f.id));autoIds.clear();appliedTo=currentContract();selectedFieldId='';
  renderFieldList();renderOverlays();changed();info.textContent='Se quitaron las iniciales automáticas de este documento.';
 }
 function savePreference(){
  if(!prefKey||editingBlocked())return;
  try{
   if(remember.checked)doc.defaultView.localStorage.setItem(prefKey,corner.value);
   else doc.defaultView.localStorage.removeItem(prefKey);
   preferred=remember.checked?corner.value:'';
   info.textContent=preferred?'Preferencia guardada para los próximos contratos en este navegador.':'Se quitó la preferencia de este navegador.';
  }catch{remember.checked=Boolean(preferred);alert('No se pudo guardar la preferencia en este navegador.');}
 }
 remember.addEventListener('change',savePreference);
 corner.addEventListener('change',()=>{if(remember.checked)savePreference();});
 const preset=el('section',{class:'sw-initials'},el('strong',{text:'Iniciales en todas las páginas'}),
  el('div',{class:'sw-place-actions'},field('Esquina para los firmantes',corner),
   button('Aplicar a todos',applyInitials,{editable:true}),
   button('Quitar automáticas',clearAuto,{editable:true,enabled:()=>fields.some(f=>autoIds.has(f.id))})),
  prefKey&&props.documentKind==='contract'?el('label',{class:'sw-remember'},remember,'Aplicar automáticamente a nuevos contratos de esta empresa en este navegador'):null,info);
 const fieldsPanel=el('section',{class:'sw-placement',hidden:true},el('div',{class:'sw-card sw-placement-toolbar'},el('h2',{text:'Firma y otros campos'}),el('p',{class:'sw-muted',text:'Elige una persona y un campo. Arrástralo a su lugar o usa las flechas del teclado. Cada firmante necesita una firma completa.'}),el('div',{class:'sw-place-actions'},field('Firmante',signerChoice),field('Tipo de campo',fieldType),addField),preset,el('div',{class:'sw-page-navigation'},previousPage,pageLabel,nextPage)),el('div',{class:'sw-placement-grid'},el('div',{class:'sw-card sw-preview-card'},previewStatus,previewContainer),el('aside',{class:'sw-card sw-signature-list','aria-label':'Campos colocados'},el('h3',{text:'Campos del documento'}),fieldList)),el('div',{class:'sw-actions'},button('Atrás',()=>setStep('signers')),button('Revisar solicitud',()=>setStep('review'),{primary:true})));
 panels.set('fields',fieldsPanel);
 const reviewBody=el('div',{class:'sw-review-body'}),saveHint=el('p',{class:'sw-muted',role:'status'}),sendHint=el('p',{class:'sw-muted'});
 const saveButton=button('Guardar borrador',()=>void saveDraft(),{editable:true});
 const sendButton=button('Enviar solicitud',()=>void sendRequest(),{primary:true});
 const confirmRefresh=button('Actualizar estado',()=>void refreshRequest(saved||{id:requestId,project_id:project.id,state:'draft',revision:0}),{enabled:()=>typeof props.onRefreshRequest==='function'&&Boolean(saved||saveUncertain)});
 const reviewPanel=el('section',{class:'sw-card',hidden:true},el('h2',{text:'Revisa la solicitud'}),reviewBody,saveHint,el('div',{class:'sw-actions'},button('Atrás',()=>setStep('fields')),confirmRefresh,saveButton,sendButton),sendHint);
 panels.set('review',reviewPanel);
 for(const panel of panels.values())shell.append(panel);
 const requestList=el('div',{class:'sw-request-list'}),history=el('section',{class:'sw-card sw-history'},el('h2',{text:'Solicitudes del proyecto'}),requestList);
 shell.append(history);root.replaceChildren(shell);
 function selectDestination(value){if(value&&![...destination.options].some(o=>o.value===value))destination.append(el('option',{value,text:'Carpeta ya no disponible',disabled:true}));destination.value=value;}
 function syncSources(){
  syncDirectory();
  const selected=destination.value;
  destination.replaceChildren(...(scoped?[]:[el('option',{value:'',text:'General del proyecto'})]),...(props.services||[]).filter(serviceAllowed).map(s=>el('option',{value:s.id,text:s.title||'Servicio'})));
  selectDestination(selected||(scoped?destination.options[0]?.value||'':''));
  const sourceSelection=existingSelect.value;
  existingSelect.replaceChildren(el('option',{value:'',text:'Selecciona un documento'}),...(props.documents||[]).filter(row=>docAllowed(row)&&(row.media_type==='application/pdf'||(wordEnabled&&isWord(row.file_name)&&['application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(row.media_type)))&&Number(row.size_bytes)>0&&Number(row.size_bytes)<=MAX_BYTES).map(row=>el('option',{value:row.id,text:row.title||row.file_name||'Documento'})));
  if([...existingSelect.options].some(o=>o.value===sourceSelection))existingSelect.value=sourceSelection;
 }
 sourceMode.addEventListener('change',()=>{uploadBox.hidden=sourceMode.value!=='upload';existingBox.hidden=sourceMode.value!=='existing';});
 uploadInput.addEventListener('change',()=>{const file=uploadInput.files?.[0];if(file)void loadSource(file,null);});
 existingSelect.addEventListener('change',()=>{const row=(props.documents||[]).find(item=>item.id===existingSelect.value&&docAllowed(item));if(row)void loadExisting(row);});
 for(const n of [title,destination,message])n.addEventListener('input',changed);
 destination.addEventListener('change',changed);
 signerChoice.addEventListener('change',()=>{selectedSignerId=signerChoice.value;});
 function resetSaved(){saved=null;savedFingerprint=null;requestId=id();saveUncertain=false;restoredPendingSend=false;}
 async function clearPdf(){
  renderGeneration++;renderTask?.cancel?.();renderTask=null;
  appliedTo='';autoIds.clear();info.textContent='';const pending=loadingTask,old=pdfDocument;loadingTask=null;pdfDocument=null;sourceHash=null;previewBlob=null;pages=[];fields=[];selectedFieldId='';
  if(pending)try{await pending.destroy();}catch{}
  if(old)try{await old.destroy();}catch{}
 }
 async function readPdf(blob,name,ticket){
  if(!(blob instanceof Blob)||blob.size<1||blob.size>MAX_BYTES)throw Error('Selecciona un PDF de hasta 10 MB.');
  const bytes=new Uint8Array(await blob.arrayBuffer());if(disposed||ticket!==sourceGeneration)return;
  if(String.fromCharCode(...bytes.subarray(0,5))!=='%PDF-')throw Error('El archivo seleccionado no tiene un formato PDF válido.');
  const digest=await crypto.subtle.digest('SHA-256',bytes);if(disposed||ticket!==sourceGeneration)return;
  const hash=[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
  const pdfjs=await pdfLibrary();if(disposed||ticket!==sourceGeneration)return;
  const task=pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false,stopAtErrors:true,useWasm:false,useSystemFonts:true,enableXfa:false});
  loadingTask=task;
  const loaded=await task.promise;
  if(disposed||ticket!==sourceGeneration){try{await loaded.destroy();}catch{}return;}
  if(!Number.isInteger(loaded.numPages)||loaded.numPages<1||loaded.numPages>MAX_PAGES){await loaded.destroy();throw Error('Selecciona un PDF de hasta 200 páginas.');}
  const dimensions=[];
  for(let page=1;page<=loaded.numPages;page++){const p=await loaded.getPage(page);const viewport=p.getViewport({scale:1});if(!Number.isFinite(viewport.width)||!Number.isFinite(viewport.height)||viewport.width<=0||viewport.height<=0||viewport.width>14400||viewport.height>14400)throw Error('No se pudo confirmar el tamaño de las páginas.');dimensions.push({width:Math.round(viewport.width*1000)/1000,height:Math.round(viewport.height*1000)/1000,rotation:((p.rotate||0)%360+360)%360});if(disposed||ticket!==sourceGeneration){await loaded.destroy();return;}}
  pdfDocument=loaded;pages=dimensions;currentPage=1;sourceName=name;sourceHash=hash;previewBlob=blob;loadingTask=null;
  fileSummary.textContent=name+' · '+loaded.numPages+(loaded.numPages===1?' página':' páginas');
  if(!title.value.trim())title.value=name.replace(/\.pdf$/i,'');
  previewStatus.textContent='';announce('PDF preparado. Agrega las personas que deben firmar.');
 }
 async function loadSource(file,existingRow=null,{restore=null}={}){
  if(editingBlocked())return;
  const ticket=++sourceGeneration;localBusy=true;alert();announce('Abriendo PDF…');refreshState();
  try{
   await clearPdf();if(disposed||ticket!==sourceGeneration)return;resetSaved();sourceFile=null;sourceDocumentId=null;sourceName='';fileSummary.textContent='Preparando documento…';
   const originalName=existingRow?.file_name||file?.name;
   if(existingRow?.service_id&&[...destination.options].some(o=>o.value===existingRow.service_id))destination.value=existingRow.service_id;
   if(isWord(originalName)){
    if(!wordEnabled||restore||scoped&&!props.services.some(s=>serviceAllowed(s)&&s.id===destination.value)||!file?.size||file.size>MAX_BYTES)throw Error('No se pudo preparar este Word.');
    announce('Preparando una copia PDF…');
    const pdf=await props.prepareWord({file,originalName,documentId:existingRow?.id||null,projectId:project.id,companyId:props.companyId,serviceId:existingRow?.service_id||destination.value||null});
    if(disposed||ticket!==sourceGeneration)return;
    if(!(pdf instanceof File)||pdf.type!=='application/pdf')throw Error('Falta la copia PDF. Revisa el documento original.');
    file=pdf;existingRow=null;
   }
   const name=fileName(existingRow?.file_name||file?.name);
   if(file.type&&file.type!=='application/pdf'&&file.type!=='application/octet-stream')throw Error('Selecciona un archivo PDF.');
   if(disposed||ticket!==sourceGeneration)return;
   sourceFile=existingRow?null:file;sourceDocumentId=existingRow?.id||null;
   await readPdf(file,name,ticket);if(disposed||ticket!==sourceGeneration)return;
   if(isWord(originalName)){sourceMode.value='upload';uploadBox.hidden=false;existingBox.hidden=true;existingSelect.value='';announce('Copia PDF preparada. Comprueba el formato antes de enviar.');}
   if(existingRow?.service_id&&[...destination.options].some(o=>o.value===existingRow.service_id))destination.value=existingRow.service_id;
   if(restore){
    title.value=safeText(restore.title);message.value=safeText(restore.message);selectDestination(restore.destination_service_id||'');signers=clone(restore.signers||[]);selectedSignerId=signers[0]?.id||'';
    if(sourceMatches(restore.source_sha256,restore.pages)){
     fields=clone(restore.fields||[]);saved=requestDto(restore);requestId=saved.id;savedFingerprint=JSON.stringify({...payload(),destination_service_id:saved.destination_service_id||null});announce('Borrador abierto.');
    }else{
     fields=[];selectedFieldId='';saved=null;savedFingerprint=null;requestId=id();saveUncertain=false;restoredPendingSend=false;
     activeStep=documentError()?'document':signerError()?'signers':'fields';for(const[key,panel]of panels)panel.hidden=key!==activeStep;
     alert('El PDF cambió desde que se preparó la solicitud. Conservamos los firmantes; vuelve a colocar las firmas sobre esta versión antes de guardar.');announce();
    }
    renderSigners();renderSignerChoices();
   }
   renderFieldList();review();if(activeStep==='fields')void drawPage();
  }catch(error){if(!disposed&&ticket===sourceGeneration){sourceFile=null;sourceDocumentId=null;sourceName='';fileSummary.textContent='No se pudo abrir el PDF.';alert(error?.name==='PasswordException'?'El PDF está protegido con contraseña. Sube una copia que pueda abrirse sin contraseña.':safeText(error?.message)||'No se pudo abrir el documento.');announce();}}
  finally{if(!disposed&&ticket===sourceGeneration){localBusy=false;refreshState();}}
 }
 async function loadExisting(row,restore=null){
  if(editingBlocked()||!docAllowed(row)||typeof props.onLoadDocument!=='function')return;
  localBusy=true;alert();announce('Consultando documento…');refreshState();
  try{const blob=await props.onLoadDocument(row);if(disposed)return;localBusy=false;await loadSource(blob,row,{restore});}
  catch(error){if(!disposed){alert(safeText(error?.message)||'No se pudo abrir el PDF del proyecto.');announce();}}
  finally{if(!disposed){localBusy=false;refreshState();}}
 }
 function renderSigners(){
  signerRows.replaceChildren();
  if(!signers.length)signerRows.append(el('p',{class:'sw-empty',text:'Todavía no has agregado firmantes.'}));
  for(const[index,signer]of signers.entries()){
   const name=track(el('input',{type:'text',value:signer.name,maxLength:120,'aria-label':'Nombre del firmante '+(index+1)})),email=track(el('input',{type:'email',value:signer.email,maxLength:254,autocomplete:'email','aria-label':'Correo del firmante '+(index+1)}));
   const family=track(el('input',{type:'text',value:signer.family||'',maxLength:120,'aria-label':'Apellidos del firmante '+(index+1)}));
   if(signer.external)name.value=signer.given||'';
   if(signer.memberId)name.readOnly=email.readOnly=true;
   for(const input of [name,family])input.addEventListener('input',()=>{
    if(signer.external){signer.given=name.value;signer.family=family.value;signer.name=[signer.given.trim(),signer.family.trim()].join(' ');}
    else signer.name=name.value;
    renderSignerChoices();renderOverlays();renderFieldList();changed();
   });
   email.addEventListener('input',()=>{signer.email=email.value;changed();});
   const remove=button('Quitar',()=>{signers=signers.filter(s=>s.id!==signer.id);fields=fields.filter(f=>f.signer_id!==signer.id);selectedSignerId=signers[0]?.id||'';selectedFieldId='';renderSigners();renderSignerChoices();renderFieldList();renderOverlays();changed();},{editable:true,className:'sw-button--quiet'});
   signerRows.append(el('article',{class:'sw-signer-row'},el('span',{class:'sw-signer-number',text:index+1}),field(signer.external?'Nombres':'Nombre',name),signer.external?field('Apellidos',family):null,field('Correo electrónico',email),remove));
  }
  refreshState();
 }
 function renderSignerChoices(){const current=selectedSignerId||signerChoice.value;signerChoice.replaceChildren(...signers.map((s,index)=>el('option',{value:s.id,text:s.name.trim()||'Firmante '+(index+1)})));selectedSignerId=signers.some(s=>s.id===current)?current:signers[0]?.id||'';signerChoice.value=selectedSignerId;}
 function addSignature(){
  if(editingBlocked()||!pdfDocument||!selectedSignerId||fields.length>=MAX_FIELDS)return;
  const type=fieldType.value;
  if(!Object.hasOwn(TYPES,type))return;
  const page=pages[currentPage-1],width=clamp(({signature:144,initials:70,date:100,text:190})[type]/page.width,.08,.6),height=clamp((type==='signature'?36:25)/page.height,.025,.18),f={id:id(),signer_id:selectedSignerId,page:currentPage,type,x:round((1-width)/2),y:round((1-height)/2),width:round(width),height:round(height)};
  for(let k=0;k<20;k++){
   const y=round((f.y+k*(f.height+.015))%(1-f.height));
   if(!fields.some(g=>g.page===f.page&&y<g.y+g.height&&g.y<y+f.height&&f.x<g.x+g.width&&g.x<f.x+f.width)){f.y=y;break;}
  }
  fields.push(f);selectedFieldId=f.id;renderFieldList();renderOverlays();changed();overlay.querySelector('[data-field-id="'+f.id+'"]')?.focus();
 }
 function fieldName(f){const index=signers.findIndex(s=>s.id===f.signer_id);return signers[index]?.name.trim()||'Firmante '+(index+1);}
 function updateBox(node,f){const w=f.width*overlay.clientWidth;
  const number=signers.findIndex(s=>s.id===f.signer_id)+1;
  node.textContent=w<64?({signature:'F',initials:'I',date:'D',text:'T'})[f.type]+number:w<135?labelOf(f)+' · '+number:labelOf(f)+' · '+fieldName(f).split(' ')[0];
  node.style.left=(f.x*100)+'%';node.style.top=(f.y*100)+'%';node.style.width=(f.width*100)+'%';node.style.height=(f.height*100)+'%';}
 function renderOverlays(){
  overlay.replaceChildren();
  for(const f of fields.filter(field=>field.page===currentPage)){
   const n=el('button',{type:'button',class:'sw-signature-box'+(f.id===selectedFieldId?' is-selected':''),text:labelOf(f)+' · '+fieldName(f),title:labelOf(f)+' · '+fieldName(f),'aria-label':labelOf(f)+' de '+fieldName(f)+', página '+f.page+'. Arrastra o usa las flechas para moverla.'});n.dataset.fieldId=f.id;n.disabled=editingBlocked();updateBox(n,f);
   n.addEventListener('click',event=>{event.stopPropagation();selectedFieldId=f.id;renderFieldList();for(const item of overlay.children)item.classList.toggle('is-selected',item.dataset.fieldId===f.id);});
   n.addEventListener('keydown',event=>{
    if(editingBlocked())return;
    if(['Delete','Backspace'].includes(event.key)){event.preventDefault();fields=fields.filter(row=>row.id!==f.id);selectedFieldId='';renderFieldList();renderOverlays();changed();return;}
    const delta=event.shiftKey?.001:.01;
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();f.x=round(clamp(f.x+(event.key==='ArrowLeft'?-delta:event.key==='ArrowRight'?delta:0),0,1-f.width));f.y=round(clamp(f.y+(event.key==='ArrowUp'?-delta:event.key==='ArrowDown'?delta:0),0,1-f.height));selectedFieldId=f.id;updateBox(n,f);renderFieldList();changed();
   });
   n.addEventListener('pointerdown',event=>{
    if(editingBlocked()||event.button!==0)return;event.preventDefault();event.stopPropagation();selectedFieldId=f.id;
    const box=pageFrame.getBoundingClientRect(),start={x:f.x,y:f.y,pointerX:event.clientX,pointerY:event.clientY},pointer=event.pointerId;n.setPointerCapture(pointer);n.classList.add('is-dragging');
    const move=next=>{if(next.pointerId!==pointer||editingBlocked())return;f.x=round(clamp(start.x+(next.clientX-start.pointerX)/box.width,0,1-f.width));f.y=round(clamp(start.y+(next.clientY-start.pointerY)/box.height,0,1-f.height));updateBox(n,f);};
    const stop=next=>{if(next.pointerId!==pointer)return;n.removeEventListener('pointermove',move);n.removeEventListener('pointerup',stop);n.removeEventListener('pointercancel',stop);n.classList.remove('is-dragging');try{n.releasePointerCapture(pointer);}catch{}renderFieldList();changed();};
    n.addEventListener('pointermove',move);n.addEventListener('pointerup',stop);n.addEventListener('pointercancel',stop);
   });
   overlay.append(n);
  }
 }
 function renderFieldList(){
  fieldList.replaceChildren();
  if(!fields.length){fieldList.append(el('p',{class:'sw-empty',text:'Agrega la firma de cada persona usando el botón de arriba.'}));return;}
  for(const f of fields){
   const row=el('article',{class:'sw-field-row'+(selectedFieldId===f.id?' is-selected':'')},el('div',{class:'sw-field-row-heading'},button(labelOf(f)+' · '+fieldName(f),()=>{currentPage=f.page;selectedFieldId=f.id;selectedSignerId=f.signer_id;renderSignerChoices();renderFieldList();void drawPage();},{className:'sw-button--quiet'}),el('small',{text:'Página '+f.page})));
   const controlsBox=el('details',{class:'sw-position-details'},el('summary',{text:'Posición y tamaño'})),grid=el('div',{class:'sw-position-grid'});
   for(const[key,label]of [['x','Izquierda %'],['y','Arriba %'],['width','Ancho %'],['height','Alto %']]){
    const input=track(el('input',{type:'number',step:'0.1',min:key==='width'||key==='height'?'1':'0',max:key==='height'?String(Math.floor(Math.min(1,150/pages[f.page-1].height)*1000)/10):'100',value:String(Math.round(f[key]*1000)/10),'aria-label':label+' de la firma de '+fieldName(f)}));
    input.addEventListener('change',()=>{if(editingBlocked())return;const value=Number(input.value)/100;if(!Number.isFinite(value)){input.value=String(Math.round(f[key]*1000)/10);return;}const maximum=key==='height'?Math.min(1,150/pages[f.page-1].height):1;f[key]=round(clamp(value,key==='width'||key==='height'?.01:0,maximum));f.width=round(Math.min(f.width,1-f.x));f.height=round(Math.min(f.height,1-f.y));if(f.width<.01){f.width=.01;f.x=.99;}if(f.height<.01){f.height=.01;f.y=.99;}selectedFieldId=f.id;renderOverlays();changed();input.value=String(Math.round(f[key]*1000)/10);});
    grid.append(field(label,input));
   }
   controlsBox.append(grid);row.append(controlsBox,button('Quitar campo',()=>{fields=fields.filter(row=>row.id!==f.id);selectedFieldId='';renderFieldList();renderOverlays();changed();},{editable:true,className:'sw-button--quiet'}));fieldList.append(row);
  }
  refreshState();
 }
 async function drawPage(){
  if(disposed||!pdfDocument||activeStep!=='fields')return;
  const ticket=++renderGeneration,held=pdfDocument;renderTask?.cancel?.();renderTask=null;
  pageLabel.textContent='Página '+currentPage+' de '+pages.length;previewStatus.textContent='Preparando vista previa…';
  try{
   const page=await held.getPage(currentPage);if(disposed||ticket!==renderGeneration||held!==pdfDocument)return;
   const base=page.getViewport({scale:1}),available=Math.max(220,previewContainer.clientWidth||700),scale=Math.min(1.5,available/base.width),pixelRatio=Math.min(2,doc.defaultView?.devicePixelRatio||1),boundedScale=Math.min(scale,16000/(base.width*pixelRatio),16000/(base.height*pixelRatio),Math.sqrt(16000000/(base.width*base.height*pixelRatio*pixelRatio))),viewport=page.getViewport({scale:boundedScale});
   canvas.width=Math.floor(viewport.width*pixelRatio);canvas.height=Math.floor(viewport.height*pixelRatio);canvas.style.width='100%';canvas.style.height='100%';pageFrame.style.width=viewport.width+'px';pageFrame.style.height=viewport.height+'px';
   const context=canvas.getContext('2d');if(!context)throw Error('No se pudo preparar la vista previa.');
   const task=page.render({canvas,canvasContext:context,viewport,transform:pixelRatio!==1?[pixelRatio,0,0,pixelRatio,0,0]:null});renderTask=task;await task.promise;if(disposed||ticket!==renderGeneration)return;
   renderTask=null;previewStatus.textContent='Arrastra los campos dentro de la página.';renderOverlays();refreshState();
  }catch(error){if(!disposed&&ticket===renderGeneration&&error?.name!=='RenderingCancelledException'){previewStatus.textContent='No se pudo mostrar esta página. Vuelve a elegirla o revisa el PDF.';}}
 }
 function review(){
  if(!reviewBody)return;
  const selectedDestination=[...destination.options].find(o=>o.value===destination.value)?.textContent||'General del proyecto';
  const details=el('dl',{class:'sw-review-details'});
  for(const[label,value]of [['Proyecto',project.title],['Documento',titleValue()||'Sin nombre'],['Archivo',sourceName||'Sin archivo'],['Destino',selectedDestination],['Páginas',pages.length||'—'],['Firmantes',signers.length],['Campos colocados',fields.length]])details.append(el('dt',{text:label}),el('dd',{text:value}));
  const recipients=el('ul',{class:'sw-review-recipients'});for(const signer of signers)recipients.append(el('li',{},el('strong',{text:signer.name.trim()||'Sin nombre'}),el('span',{text:signer.email.trim()||'Sin correo'}),el('small',{text:fields.filter(f=>f.signer_id===signer.id).map(labelOf).join(' · ')})));
  reviewBody.replaceChildren(details,el('h3',{text:'Personas que recibirán el documento'}),recipients);
  if(message.value.trim())reviewBody.append(el('h3',{text:'Mensaje'}),el('p',{class:'sw-message-preview',text:message.value.trim()}));
 }
 function renderRequests(){
  requestList.replaceChildren();
  const rows=(Array.isArray(props.savedRequests)?props.savedRequests:[]).filter(row=>row.project_id===project.id);
  for(const row of rows)if(['sent','completed','archiving','archived','declined','cancelled'].includes(row.state))uncertainRequestIds.delete(row.id);
  if(!rows.length){requestList.append(el('p',{class:'sw-empty',text:'Todavía no hay solicitudes guardadas en este proyecto.'}));return;}
  for(const row of rows){
   const body=el('article',{class:'sw-request-row'},el('div',{},el('strong',{text:(row.title||'Documento para firma')+(row.provider_mode==='test'?' · Prueba':'')}),el('p',{class:'sw-muted',text:uncertainRequestIds.has(row.id)?'Envío por confirmar · actualiza su estado':STATUS[row.state]||'Estado por confirmar'})),el('div',{class:'sw-request-actions'}));
   const actions=body.lastElementChild;if(row.error_code)body.firstElementChild.append(el('p',{class:'sw-muted',text:row.error_code==='provider_preparing'?'El documento aún se está preparando. Actualiza su estado en unos momentos.':safeText(row.error_message)||'Actualiza el estado de esta solicitud antes de continuar.'}));
   if(row.state==='archived'&&row.final_document_id)actions.append(el('span',{class:'sw-saved-label',text:'PDF firmado guardado en el proyecto'}));
   if(['draft','ready'].includes(row.state))actions.append(button(row.state==='ready'?'Revisar solicitud':'Abrir borrador',()=>{if(uncertainRequestIds.has(row.id)){alert('Actualiza el estado de esta solicitud antes de volver a abrirla.');return;}const source=(props.documents||[]).find(d=>d.id===row.source_document_id&&d.project_id===project.id&&d.active===true);if(!source){alert('Actualiza los archivos del proyecto para abrir este borrador.');return;}saved=null;saveUncertain=false;restoredPendingSend=false;void loadExisting(source,row);},{enabled:()=>typeof props.onLoadDocument==='function'&&!uncertainRequestIds.has(row.id)}));
   actions.append(button('Actualizar estado',()=>void refreshRequest(row),{enabled:()=>typeof props.onRefreshRequest==='function'}));
   requestList.append(body);
  }
  refreshState();
 }
 async function restoreDraft(snapshot){
  if(!snapshot||snapshot.project_id!==project.id||disposed)return;
  for(const key of Array.isArray(snapshot.uncertainRequestIds)?snapshot.uncertainRequestIds:[])if(UUID.test(key||''))uncertainRequestIds.add(key);
  const priorId=UUID.test(snapshot.requestId||'')?snapshot.requestId:snapshot.saved?.id;
  const pendingSend=snapshot.pendingOperation==='send'||snapshot.pendingSendUnknown===true;
  if(pendingSend&&UUID.test(priorId||''))uncertainRequestIds.add(priorId);
  title.value=safeText(snapshot.title);message.value=safeText(snapshot.message);selectDestination(safeText(snapshot.destinationServiceId));sourceMode.value=snapshot.sourceMode==='existing'?'existing':'upload';uploadBox.hidden=sourceMode.value!=='upload';existingBox.hidden=sourceMode.value!=='existing';existingSelect.value=snapshot.sourceDocumentId||'';signers=clone(Array.isArray(snapshot.signers)?snapshot.signers:[]);selectedSignerId=signers.some(s=>s.id===snapshot.selectedSignerId)?snapshot.selectedSignerId:signers[0]?.id||'';
  const blob=snapshot.sourceBlob instanceof Blob?snapshot.sourceBlob:snapshot.sourceFile instanceof Blob?snapshot.sourceFile:null;
  let material=blob;
  localBusy=true;alert();announce('Recuperando preparación…');refreshState();const ticket=++sourceGeneration;
  try{
   if(!material&&snapshot.sourceDocumentId){const row=(props.documents||[]).find(d=>d.id===snapshot.sourceDocumentId&&docAllowed(d));if(row&&typeof props.onLoadDocument==='function')material=await props.onLoadDocument(row);}
   if(disposed||ticket!==sourceGeneration)return;
   if(material){
    await readPdf(material,fileName(snapshot.sourceFile?.name||snapshot.sourceName),ticket);if(disposed||ticket!==sourceGeneration)return;
    sourceFile=snapshot.sourceFile instanceof Blob?snapshot.sourceFile:null;sourceDocumentId=snapshot.sourceDocumentId||null;
    title.value=safeText(snapshot.title);message.value=safeText(snapshot.message);selectDestination(safeText(snapshot.destinationServiceId));
    const matches=sourceMatches(snapshot.sourceHash||snapshot.saved?.source_sha256,snapshot.pages||snapshot.saved?.pages);
    if(matches){
     fields=clone(Array.isArray(snapshot.fields)?snapshot.fields:[]);currentPage=clamp(Number(snapshot.currentPage)||1,1,pages.length);selectedFieldId=fields.some(f=>f.id===snapshot.selectedFieldId)?snapshot.selectedFieldId:'';saved=snapshot.saved?requestDto(clone(snapshot.saved)):null;savedFingerprint=typeof snapshot.savedFingerprint==='string'?snapshot.savedFingerprint:null;requestId=UUID.test(snapshot.requestId||'')?snapshot.requestId:saved?.id||id();saveUncertain=snapshot.saveUncertain===true||['save','send'].includes(snapshot.pendingOperation);restoredPendingSend=pendingSend;reconcileCurrent();
     const desired=STEPS.some(([key])=>key===snapshot.activeStep)?snapshot.activeStep:'document';activeStep=documentError()?'document':signerError()&&['fields','review'].includes(desired)?'signers':fieldError()&&desired==='review'?'fields':desired;announce('Preparación recuperada.');
    }else{
     fields=[];selectedFieldId='';saved=null;savedFingerprint=null;requestId=id();saveUncertain=false;restoredPendingSend=false;
     activeStep=documentError()?'document':signerError()?'signers':'fields';
     if((snapshot.fields||[]).length||snapshot.saved){alert('No se pudo verificar que el PDF sea la misma versión. Conservamos los firmantes; vuelve a colocar las firmas sobre este documento antes de guardar.');announce();}
     else announce('PDF recuperado. Puedes continuar con la preparación.');
    }
    for(const[key,panel]of panels)panel.hidden=key!==activeStep;
   }else{activeStep='document';announce('Se recuperaron los datos. Vuelve a seleccionar el PDF para continuar.');}
   title.value=safeText(snapshot.title);message.value=safeText(snapshot.message);selectDestination(safeText(snapshot.destinationServiceId));renderSigners();renderSignerChoices();renderFieldList();renderOverlays();review();
  }catch(error){if(!disposed&&ticket===sourceGeneration){alert(safeText(error?.message)||'No se pudo recuperar el PDF. Vuelve a seleccionarlo para continuar.');announce();}}
  finally{if(!disposed&&ticket===sourceGeneration){localBusy=false;refreshState();if(activeStep==='fields')void drawPage();}}
 }

 syncSources();renderSigners();renderSignerChoices();renderFieldList();renderRequests();review();refreshState();
 if(props.initialDraft)void restoreDraft(props.initialDraft);
 const Observer=doc.defaultView?.ResizeObserver;
 if(typeof Observer==='function'){let width=-1;resizeObserver=new Observer(entries=>{const next=Math.round(entries[0]?.contentRect.width||0);if(next===width)return;width=next;if(resizeFrame!==null)doc.defaultView.cancelAnimationFrame(resizeFrame);resizeFrame=doc.defaultView.requestAnimationFrame(()=>{resizeFrame=null;void drawPage();});});resizeObserver.observe(previewContainer);}
 return Object.freeze({
  getDraftState(){if(disposed)return null;return {project_id:project.id,activeStep,currentPage,selectedSignerId,selectedFieldId,sourceFile,sourceBlob:previewBlob,sourceDocumentId,sourceName,sourceHash,pages:clone(pages),sourceMode:sourceMode.value,title:title.value,destinationServiceId:destination.value,message:message.value,signers:clone(signers),fields:clone(fields),saved:saved?clone(saved):null,savedFingerprint,requestId,saveUncertain,pendingOperation:pendingOperation|| (restoredPendingSend?'send':null),pendingSendUnknown:restoredPendingSend,uncertainRequestIds:[...uncertainRequestIds]};},
  setState(next={}){
   if(disposed)return;
   if(scoped&&next.companyId&&next.companyId!==company)throw Error('Cierra la solicitud antes de cambiar de empresa.');
   if(next.project&&next.project.id!==project.id)throw Error('Cierra la solicitud antes de cambiar de proyecto.');
   props={...props,...next};syncSources();reconcileCurrent();renderRequests();refreshState();
  },
  dispose(){
   if(disposed)return;disposed=true;sourceGeneration++;renderGeneration++;renderTask?.cancel?.();resizeObserver?.disconnect();if(resizeFrame!==null)doc.defaultView?.cancelAnimationFrame(resizeFrame);
   const pending=loadingTask,loaded=pdfDocument;loadingTask=null;pdfDocument=null;if(pending)void pending.destroy().catch(()=>{});if(loaded)void loaded.destroy().catch(()=>{});
   for(const url of urls)URL.revokeObjectURL(url);urls.clear();shell.replaceChildren();
  }
 });
}
