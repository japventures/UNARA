// Browser adapter for the Vision Accounts Mercury pilot.
// Uses only the ordinary authenticated session and fixed server contracts.
// No provider secret entry, cache, retries, invoice issuance or bank writes.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FIRM='vision_accounts',LEGAL='Vision Accounts LLC',NICKNAME='Ingresos UNARA';
const CONTROL=/[\u0000-\u001f\u007f]/,TIMEOUT=45_000;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const id=x=>typeof x==='string'&&UUID.test(x);
const messages={invalid:'Revisa la selección de la cuenta.',read:'No se pudo confirmar la consulta de Mercury.',denied:'No se pudo confirmar tu acceso financiero.',stale:'La vista o la sesión cambió. Actualiza antes de continuar.',timeout:'La consulta tardó demasiado. Vuelve a actualizar.',pending:'Hay una selección de cuenta pendiente de confirmar. Actualiza antes de guardar otra selección.',unconfirmed:'No se pudo confirmar el guardado. Actualiza la configuración antes de volver a guardar.'};
function fail(code){const error=new Error(messages[code]||messages.read);error.name='MercuryDataError';error.code='mercury_'+code;error.unconfirmed=code==='unconfirmed'||code==='pending';return error;}
function exact(x,keys){if(!obj(x)||Object.keys(x).length!==keys.length||keys.some(k=>!Object.hasOwn(x,k)))throw fail('read');}
function str(x,max){if(typeof x!=='string'||!x.trim()||CONTROL.test(x)||x.length>max)throw fail('read');return x;}
function revision(x){if(!Number.isSafeInteger(x)||x<0||x>2_147_483_647)throw fail('read');return x;}
function cursor(x){if(x!==null&&!id(x))throw fail('read');return x?.toLowerCase()??null;}
function stamp(x){if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(x)||!Number.isFinite(Date.parse(x)))throw fail('read');return x;}
function identity(x){if(x.provider!=='mercury'||x.firm_key!==FIRM)throw fail('read');}
function day(x){if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x)||!Number.isFinite(Date.parse(x+'T00:00:00Z'))||new Date(x+'T00:00:00Z').toISOString().slice(0,10)!==x)throw fail('read');return x;}
function configDTO(x,ownerId){
 exact(x,['owner_id','can_manage','can_view','can_issue','configuration']);
 if(!id(x.owner_id)||x.owner_id.toLowerCase()!==ownerId||typeof x.can_manage!=='boolean'||x.can_view!==true||x.can_issue!==false)throw fail('denied');
 const c=x.configuration;
 exact(c,['firm_key','legal_entity','desired_nickname','account_id','owner_attested','revision']);
 if(c.firm_key!==FIRM||c.legal_entity!==LEGAL||c.desired_nickname!==NICKNAME||typeof c.owner_attested!=='boolean'||!(c.account_id===null||id(c.account_id))||c.owner_attested!==(c.account_id!==null))throw fail('read');
 return Object.freeze({owner_id:ownerId,can_manage:x.can_manage,can_view:true,can_issue:false,configuration:Object.freeze({firm_key:FIRM,legal_entity:LEGAL,desired_nickname:NICKNAME,account_id:cursor(c.account_id),owner_attested:c.owner_attested,revision:revision(c.revision)})});
}
function statusDTO(x){
 exact(x,['provider','firm_key','legal_entity','desired_account_name','state','verified_at','account','capabilities','blocking_reasons']);identity(x);
 if(x.legal_entity!==LEGAL||x.desired_account_name!==NICKNAME||!['unconfigured','read_only','error'].includes(x.state))throw fail('read');
 exact(x.capabilities,['view_invoices','issue_invoices']);
 if(x.capabilities.view_invoices!==(x.state==='read_only')||x.capabilities.issue_invoices!==false||!Array.isArray(x.blocking_reasons)||x.blocking_reasons.length>8||x.blocking_reasons.some(v=>typeof v!=='string'||!/^[a-z_]{1,64}$/.test(v)))throw fail('read');
 let account=null,verifiedAt=null;
 if(x.state==='read_only'){
  verifiedAt=stamp(x.verified_at);exact(x.account,['verified','name','last4']);
  if(x.account.verified!==true||str(x.account.name,120).trim().replace(/\s+/g,' ').toLowerCase()!==NICKNAME.toLowerCase()||!/^\d{4}$/.test(x.account.last4))throw fail('read');
  account=Object.freeze({verified:true,name:x.account.name,last4:x.account.last4});
 }else if(x.verified_at!==null||x.account!==null)throw fail('read');
 return Object.freeze({provider:'mercury',firm_key:FIRM,legal_entity:LEGAL,desired_account_name:NICKNAME,state:x.state,verified_at:verifiedAt,account,capabilities:Object.freeze({view_invoices:x.state==='read_only',issue_invoices:false}),blocking_reasons:Object.freeze([...x.blocking_reasons])});
}
function accountsDTO(x){
 exact(x,['provider','firm_key','accounts','next_cursor']);identity(x);
 if(!Array.isArray(x.accounts)||x.accounts.length>100)throw fail('read');
 const accounts=x.accounts.map(a=>{
  exact(a,['id','name','kind','status','last4','currency']);
  if(!id(a.id)||!['checking','savings'].includes(a.kind)||a.status!=='active'||a.currency!=='USD'||!/^\d{4}$/.test(a.last4))throw fail('read');
  return Object.freeze({id:a.id.toLowerCase(),name:str(a.name,120),kind:a.kind,status:'active',last4:a.last4,currency:'USD'});
 });
 return Object.freeze({provider:'mercury',firm_key:FIRM,accounts:Object.freeze(accounts),next_cursor:cursor(x.next_cursor)});
}
function invoicesDTO(x){
 exact(x,['provider','firm_key','invoices','next_cursor','read_at','issue_enabled']);identity(x);
 if(!Array.isArray(x.invoices)||x.invoices.length>100||x.issue_enabled!==false)throw fail('read');
 const invoices=x.invoices.map(i=>{
  exact(i,['id','invoice_number','invoice_date','due_date','status','amount','currency']);
  if(!id(i.id)||!['Unpaid','Paid','Cancelled','Processing'].includes(i.status)||typeof i.amount!=='number'||!Number.isFinite(i.amount)||i.amount<0||typeof i.currency!=='string'||!/^[A-Z]{3}$/.test(i.currency))throw fail('read');
  return Object.freeze({id:i.id.toLowerCase(),invoice_number:str(i.invoice_number,299),invoice_date:day(i.invoice_date),due_date:day(i.due_date),status:i.status,amount:i.amount,currency:i.currency});
 });
 return Object.freeze({provider:'mercury',firm_key:FIRM,invoices:Object.freeze(invoices),next_cursor:cursor(x.next_cursor),read_at:stamp(x.read_at),issue_enabled:false});
}
async function timed(promise){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(fail('timeout')),TIMEOUT);})]);}finally{clearTimeout(timer);}}
export function createMercuryVaData({client,ownerId,isCurrent}={}){
 if(!id(ownerId)||!client?.auth?.getUser||!client?.rpc||!client?.functions?.invoke||typeof isCurrent!=='function')throw fail('invalid');
 const owner=ownerId.toLowerCase();let pending=null;
 function guard(){let current=false;try{current=isCurrent()===true;}catch{}if(!current)throw fail('stale');}
 async function actor(){
  guard();const result=await timed(client.auth.getUser());guard();
  if(result?.error||!id(result?.data?.user?.id)||result.data.user.id.toLowerCase()!==owner)throw fail('denied');
 }
 async function read(action,after=null){
  guard();if(after!==null&&!id(after))throw fail('invalid');await actor();
  const result=await timed(client.functions.invoke('unara-mercury-va',{body:{firm_key:FIRM,action,...(after?{cursor:after.toLowerCase()}:{} )}}));
  guard();if(result?.error)throw fail('read');await actor();guard();
  return action==='status'?statusDTO(result.data):action==='accounts'?accountsDTO(result.data):invoicesDTO(result.data);
 }
 return Object.freeze({
  pendingSelection:()=>pending?Object.freeze({...pending}):null,
  status:()=>read('status'),
  accounts:({cursor=null}={})=>read('accounts',cursor),
  invoices:({cursor=null}={})=>read('invoices',cursor),
  async configuration(){
   await actor();const result=await timed(client.rpc('unara_v1_mercury_va_context',{}));
   guard();if(result?.error)throw fail('denied');await actor();guard();const current=configDTO(result.data,owner);
   // A monotonic revision advancement proves a late CAS against the older
   // revision cannot subsequently commit. The old revision alone proves nothing.
   if(pending&&current.configuration.revision>pending.expectedRevision)pending=null;
   return current;
  },
  // This saves only the owner's selected account UUID in UNARA.
  // Mercury ownership and readiness are verified separately by status().
  async setRevenueAccount({accountId,expectedRevision}={}){
   if(!id(accountId)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0||expectedRevision>=2_147_483_647)throw fail('invalid');
   if(pending)throw fail('pending');
   await actor();if(pending)throw fail('pending');let sent=false;
   const intent={accountId:accountId.toLowerCase(),expectedRevision};
   try{
    guard();pending=intent;sent=true;
    const operation=Promise.resolve(client.rpc('unara_v1_mercury_va_account_set',{p_account_id:intent.accountId,p_expected_revision:expectedRevision}));
    Promise.resolve(operation).then(result=>{
     if(pending!==intent)return;
     // Only a successful exact receipt or a definitive SQL transaction rejection
     // settles an ambiguous request. A network error leaves the intent pending.
     if(['42501','22023','40001'].includes(result?.error?.code)){pending=null;return;}
     if(result?.error)return;
     try{const receipt=configDTO(result.data,owner);if(receipt.can_manage&&receipt.configuration.account_id===intent.accountId&&receipt.configuration.revision===expectedRevision+1&&receipt.configuration.owner_attested)pending=null;}catch{}
    },()=>{});
    const result=await timed(operation);
    guard();if(result?.error)throw fail('unconfirmed');await actor();guard();
    const saved=configDTO(result.data,owner);
    if(!saved.can_manage||saved.configuration.account_id!==accountId.toLowerCase()||saved.configuration.revision!==expectedRevision+1||!saved.configuration.owner_attested)throw fail('unconfirmed');
    if(pending===intent)pending=null;return saved;
   }catch(error){if(sent)throw fail('unconfirmed');throw error;}
  }
 });
}
