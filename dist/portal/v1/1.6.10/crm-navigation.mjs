const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FIRMS=new Set(['vision_accounts','legalkey','northreach','amplify','umber','smartketing']);
const valid=(kind,id,firmKey=null)=>['client','person'].includes(kind)&&typeof id==='string'&&UUID.test(id)&&(firmKey===null||FIRMS.has(firmKey));
export function readCrmRecordRoute(href){
 try{const u=new URL(href),p=u.searchParams;if(!['http:','https:'].includes(u.protocol)||['crm_kind','crm_id'].some(k=>p.getAll(k).length!==1)||p.getAll('crm_firm').length>1)return null;const kind=p.get('crm_kind'),id=p.get('crm_id'),firmKey=p.get('crm_firm');return valid(kind,id,firmKey)?Object.freeze({kind,id,firmKey}):null;}catch{return null;}
}
export function crmRecordHref(document,kind,id,firmKey=null){
 if(!valid(kind,id,firmKey))return null;
 try{const u=new URL('./',document.baseURI||document.defaultView.location.href);if(!['http:','https:'].includes(u.protocol)||document.defaultView?.location?.origin&&u.origin!==document.defaultView.location.origin)return null;u.searchParams.set('crm_kind',kind);u.searchParams.set('crm_id',id);if(firmKey)u.searchParams.set('crm_firm',firmKey);return u.href;}catch{return null;}
}
export function publishCrmRecordRoute(document,route=null){
 try{const win=document.defaultView,u=new URL(win.location.href),before=u.href;
 for(const key of ['crm_kind','crm_id','crm_firm'])u.searchParams.delete(key);
 if(route!==null){if(!valid(route.kind,route.id,route.firmKey??null))return false;u.searchParams.set('crm_kind',route.kind);u.searchParams.set('crm_id',route.id);if(route.firmKey)u.searchParams.set('crm_firm',route.firmKey);}
 if(u.href!==before)win.history.replaceState(win.history.state,'',u.href);return true;}catch{return false;}
}
