import {FIRMS} from './model.mjs';
// Admin presentation only over the existing authorized snapshot.
// This does not implement employee authorization or modify any SDK/policy.
export function projectCompanySnapshot(source,companyKey='portfolio'){
 if(companyKey==='portfolio')return source;
 if(!source||!Object.hasOwn(FIRMS,companyKey))throw new TypeError('Selecciona una empresa disponible.');
 const services=source.services.filter(s=>s.firm_key===companyKey),serviceIDs=new Set(services.map(s=>s.id)),projectIDs=new Set(services.map(s=>s.project_id));
 const projects=source.projects.filter(p=>projectIDs.has(p.id)),stages=source.stages.filter(s=>serviceIDs.has(s.service_id)),stageIDs=new Set(stages.map(s=>s.id)),tasks=source.tasks.filter(t=>stageIDs.has(t.stage_id)),taskIDs=new Set(tasks.map(t=>t.id));
 const serviceMap=new Map(services.map(s=>[s.id,s]));
 const sharing=source.sharing?{...source.sharing,
  documents:source.sharing.documents.filter(d=>projectIDs.has(d.project_id)&&(d.service_id==null||serviceMap.get(d.service_id)?.project_id===d.project_id)),
  client_task_shares:source.sharing.client_task_shares.filter(s=>taskIDs.has(s.task_id)),
  project_members:source.sharing.project_members?.filter(m=>projectIDs.has(m.project_id))
 }:undefined;
 return {...source,projects,services,stages,tasks,...(sharing?{sharing}:{})};
}
