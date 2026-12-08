// PRIVATE phase 56. Derived CRM presentation only. Never rewrite source IDs.
const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
const label=row=>typeof row?.display_name==='string'?row.display_name:'';
const ordered=rows=>[...rows].sort((a,b)=>label(a).localeCompare(label(b),'es')||a.id.localeCompare(b.id));
const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
export function projectCanonicalDirectory(directory){
 if(directory?.schema_version!==2||directory.complete!==true)throw TypeError('Falta el directorio canónico completo.');
 const clientMap=new Map(directory.clients.map(row=>[row.id,row])),personMap=new Map(directory.people.map(row=>[row.id,row]));
 const clientRoot=new Map(),personRoot=new Map();
 for(const row of directory.clients)for(const member of row.member_ids)clientRoot.set(member,row.id);
 for(const row of directory.people)for(const member of row.member_ids)personRoot.set(member,row.id);
 const sourceClient=new Map(directory.source_clients.map(row=>[row.id,row])),sourcePerson=new Map(directory.source_people.map(row=>[row.id,row]));
 const links=new Map();
 for(const source of directory.source_contacts){
  const clientId=clientRoot.get(source.client_id),personId=personRoot.get(source.person_id);
  if(!clientId||!personId)throw TypeError('El vínculo canónico está incompleto.');
  const key=clientId+':'+personId;
  if(!links.has(key))links.set(key,{key,client_id:clientId,person_id:personId,source_contacts:[],roles:[],projects:[]});
  const link=links.get(key);link.source_contacts.push(source);if(!link.roles.includes(source.role_label))link.roles.push(source.role_label);
 }
 const projects=directory.projects.map(row=>({...row}));
 for(const project of projects){
  if(project.canonical_client_id&&!clientMap.has(project.canonical_client_id)||project.canonical_person_id&&!personMap.has(project.canonical_person_id))throw TypeError('El proyecto tiene una ficha canónica no disponible.');
  const key=project.canonical_client_id+':'+project.canonical_person_id;
  if(project.canonical_person_id){if(!links.has(key))throw TypeError('El contacto del proyecto no coincide con sus vínculos.');links.get(key).projects.push(project);}
 }
 const groupedLinks=[...links.values()].map(row=>({...row,source_contacts:[...row.source_contacts].sort((a,b)=>a.id.localeCompare(b.id)),roles:[...row.roles].sort(),projects:[...row.projects].sort((a,b)=>a.title.localeCompare(b.title,'es')||a.id.localeCompare(b.id))}));
 const clients=ordered(directory.clients).map(profile=>({profile,links:groupedLinks.filter(row=>row.client_id===profile.id),projects:projects.filter(row=>row.canonical_client_id===profile.id),sources:profile.member_ids.map(id=>sourceClient.get(id))}));
 const people=ordered(directory.people).map(profile=>({profile,links:groupedLinks.filter(row=>row.person_id===profile.id),projects:projects.filter(row=>row.canonical_person_id===profile.id),sources:profile.member_ids.map(id=>sourcePerson.get(id))}));
 return freeze({owner_id:directory.owner_id,clients,people,links:groupedLinks,projects,client_aliases:Object.fromEntries(clientRoot),person_aliases:Object.fromEntries(personRoot)});
}
export function canonicalDirectoryRows(model,kind,query=''){
 const terms=fold(query).split(/\s+/).filter(Boolean),rows=kind==='person'?model.people:model.clients;
 return rows.filter(row=>terms.every(term=>fold([row.profile.display_name,row.profile.email,row.profile.phone,...row.sources.map(source=>source.display_name)].join(' ')).includes(term)));
}
export function canonicalSelection(model,kind,id){
 if(id===null)return null;
 const aliases=kind==='person'?model.person_aliases:model.client_aliases,root=aliases[id]||id;
 return (kind==='person'?model.people:model.clients).find(row=>row.profile.id===root)||null;
}
