export const COMPANIES=Object.freeze([
 ['vision_accounts','Vision','VI'],['legalkey','LK','LK'],['smartketing','Smartketing','SM'],
 ['northreach','Northreach','NR'],['umber','Umber','UM'],['amplify','Amplify','AM'],['casa_norte','Casa Norte','CN']
].map(([key,label,mark])=>Object.freeze({key,label,mark})));
const common=Object.freeze([
 ['home','Home','Trabajo'],['projects','Proyectos','Trabajo'],['overview','Vista general','Trabajo'],['tasks','Tareas','Trabajo'],
 ['documents','Archivos','Documentos'],['engagements','Contratos','Documentos'],
 ['progress','Progress tracker','Seguimiento'],['insights','Insights','Análisis']
].map(([key,label,group])=>Object.freeze({key,label,group})));
const amplify=Object.freeze([
 ['home','Home','Obra'],['projects','Proyectos','Obra'],['schedule','Cronograma / Gantt','Gestión de obra'],
 ['tasks','Tareas','Gestión de obra'],['daily_logs','Bitácora diaria','Gestión de obra'],
 ['weekly_updates','Avances semanales','Gestión de obra'],['documents','Archivos y planos','Documentos'],
 ['budget','Presupuesto','Finanzas de obra'],['change_orders','Órdenes de cambio','Finanzas de obra'],
 ['invoices','Facturas','Finanzas de obra'],['draws','Draws y pagos','Finanzas de obra'],
 ['reports','Reportes','Seguimiento'],['insights','Insights','Análisis']
].map(([key,label,group])=>Object.freeze({key,label,group})));
const catalog=new Map(COMPANIES.map(c=>[c.key,c]));
const portfolio=Object.freeze({key:'portfolio',label:'Todas las empresas',mark:'UN'});
const normalize=keys=>{
 if(!Array.isArray(keys)||keys.some(key=>!catalog.has(key)))throw new TypeError('Falta una lista de empresas compatible.');
 return [...new Set(keys)];
};
/** Navigation presentation only. companyKeys must come from the host's current
 * authorized context. This is not Auth, a staff-role resolver, or a data filter.
 * Never derive assignments from names, emails, local storage or project labels.
 * Each backend reader/writer must independently enforce its actual scope.
 */
export function createCompanyNavigation({companyKeys=[],showPortfolio=false,handlers={},onChange}={}){
 let keys=normalize(companyKeys),portfolioVisible=showPortfolio===true,disposed=false,revision=0;
 let companyKey=portfolioVisible?'portfolio':keys[0]??null,section='home';
 const listeners=new Set();
 const companies=()=>Object.freeze([...(portfolioVisible?[portfolio]:[]),...keys.map(key=>catalog.get(key))]);
 const definitions=()=>companyKey==='amplify'?amplify:common;
 const handlerFor=key=>handlers?.[companyKey]?.[key];
 function getState(){return Object.freeze({companyKey,section,revision,companies:companies(),status:companyKey?'ready':'unavailable'});}
 function menuFor(items){if(disposed||!companyKey)return Object.freeze([]);return Object.freeze(items.map(item=>Object.freeze({...item,enabled:item.key!=='insights'&&typeof handlerFor(item.key)==='function',selected:item.key===section})));}
 function getMenu(){return menuFor(definitions());}
 function getRailMenu(){return menuFor(common);}
 function emit(reason,resetProject){const state=getState(),event=Object.freeze({...state,reason,resetProject});onChange?.(event);for(const fn of [...listeners]){if(disposed)break;fn(state);}}
 function selectCompany(key){if(disposed||!companies().some(c=>c.key===key))return false;if(key===companyKey)return true;companyKey=key;section='home';revision++;emit('company_changed',true);return true;}
 function openSection(key){if(disposed||![...getMenu(),...getRailMenu()].some(item=>item.key===key&&item.enabled))return false;const handler=handlerFor(key);section=key;const ticket=++revision;const context=Object.freeze({companyKey,section,revision:ticket});emit('section_changed',false);if(disposed||ticket!==revision)return false;handler(context);return true;}
 function markSection(key){if(disposed||![...definitions(),...common].some(item=>item.key===key)||section===key)return;section=key;emit('section_synced',false);}
 function replaceContext({companyKeys,showPortfolio=false,handlers:nextHandlers=handlers}){if(disposed)return;const next=normalize(companyKeys);keys=next;portfolioVisible=showPortfolio===true;handlers=nextHandlers;if(!companies().some(c=>c.key===companyKey))companyKey=portfolioVisible?'portfolio':keys[0]??null;section='home';revision++;emit('context_refreshed',true);}
 return Object.freeze({getState,getMenu,getRailMenu,selectCompany,openSection,markSection,replaceContext,
  subscribe(fn){if(typeof fn!=='function')throw new TypeError('Falta el observador.');if(!disposed)listeners.add(fn);return ()=>listeners.delete(fn);},
  dispose(){if(disposed)return;disposed=true;keys=[];portfolioVisible=false;companyKey=null;section='home';revision++;handlers={};onChange=null;listeners.clear();}
 });
}
