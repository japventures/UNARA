// Presentation only. All users, assignments and permission definitions come from the server.
// No network calls, implicit invitations, access inference or global Admin role controls.
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=value=>typeof value==='string'&&!/[\u0000-\u001f\u007f]/.test(value)?value.trim():'';
const own=(value,key)=>Object.hasOwn(value,key);
const revision=value=>Number.isSafeInteger(value)&&value>=0;
const roleKey=value=>value===null||value==='viewer'||value==='operator';
const tabs=['users','teams','roles'];
let sequence=0;
export function renderTeamWorkspace({
 document,status='idle',snapshot=null,view={},busy=false,writeBlocked=false,message='',
 onViewChange,onReload,onInvite,onSaveAssignment,slots={}
}={}){
 if(!document?.createElement)throw new TypeError('Team workspace document is required.');
 const el=(tag,props={},...children)=>{
  const node=document.createElement(tag);
  for(const[key,value]of Object.entries(props)){
   if(key==='text')node.textContent=value;
   else if(key==='class')node.className=value;
   else if(['disabled','checked','hidden','open'].includes(key))node[key]=value===true;
   else if(value!==undefined&&value!==null)node.setAttribute(key,String(value));
  }
  for(const child of children.flat())if(child!=null)node.append(typeof child==='string'?document.createTextNode(child):child);
  return node;
 };
 const prefix='team-workspace-'+(++sequence),supplied=object(view)?view:{};
 const initialDrafts=object(supplied.assignmentDrafts)?supplied.assignmentDrafts:{};
 const copyDrafts=raw=>Object.fromEntries(Object.entries(raw).filter(([,value])=>object(value)).map(([key,value])=>[key,Object.fromEntries(Object.entries(value).filter(([,item])=>object(item)).map(([firm,item])=>[firm,{...item}]))]));
 let currentView={
  ...supplied,tab:tabs.includes(supplied.tab)?supplied.tab:'users',query:text(supplied.query),
  selectedUserKey:text(supplied.selectedUserKey)||text(supplied.selectedUserId)||null,
  selectedTeamKey:text(supplied.selectedTeamKey)||text(supplied.selectedTeamId)||null,
  inviteOpen:supplied.inviteOpen===true,inviteEmail:typeof supplied.inviteEmail==='string'?supplied.inviteEmail:'',
  assignmentDrafts:copyDrafts(initialDrafts)
 };
 const ready=status==='ready'&&object(snapshot)&&Array.isArray(snapshot.users)&&Array.isArray(snapshot.teams)&&Array.isArray(snapshot.roles);
 const users=ready?snapshot.users.filter(row=>object(row)&&text(row.key)&&text(row.email)):[];
 const teams=ready?snapshot.teams.filter(row=>object(row)&&text(row.firm_key)&&text(row.label)):[];
 const roles=ready?snapshot.roles.filter(row=>object(row)&&['viewer','operator'].includes(row.role_key)&&text(row.label)):[];
 const byRole=new Map(roles.map(row=>[row.role_key,row])),byUser=new Map(users.map(row=>[row.key,row]));
 const byTeam=new Map(teams.map(row=>[row.firm_key,row]));
 const root=el('section',{class:'unara-settings-panel unara-settings-team tw-workspace','aria-label':'Team','aria-busy':String(busy||status==='loading')});
 let inviteSubmitted=false,assignmentSubmitted=false;
 const safeView=()=>({...currentView,assignmentDrafts:copyDrafts(currentView.assignmentDrafts)});
 function remember(patch){
  if(busy)return;
  currentView={...currentView,...patch};
  try{onViewChange?.(safeView());}catch{}
 }
 const action=(label,key,callback,{primary=false,disabled=false}={})=>{
  const button=el('button',{type:'button',class:primary?'sp-primary':'sp-secondary',text:label,disabled:disabled||typeof callback!=='function','data-settings-action':key});
  button.addEventListener('click',()=>{if(!button.disabled)callback();});return button;
 };
 const badge=(label,kind='')=>el('span',{class:'tw-badge'+(kind?' is-'+kind:''),text:label});
 const name=user=>text(user.display_name)||user.email;
 const initials=user=>{const parts=text(user.display_name).split(/\s+/).filter(Boolean);return parts.length>1?(parts[0][0]+parts[parts.length-1][0]).toUpperCase():parts.length?parts[0][0].toUpperCase():text(user.email).slice(0,1).toUpperCase();};
 const setupLabel=user=>{
  if(user.setup_complete===true)return 'Setup complete';
  const state=user.activation?.state;
  return ({pending:'Setup pending',invited:'Invited',expired:'Invitation expired',error:'Needs review',active:'Setup pending'})[state]||'Setup pending';
 };
 const accessBadge=user=>user.globalAdmin===true?badge('Global Admin','active'):badge(user.effective_access===true?'Data access enabled':'No data access',user.effective_access===true?'active':'muted');
 const roleLabel=key=>key===null?'Role pending':text(byRole.get(key)?.label)||'Role unavailable';
 const assignments=user=>Array.isArray(user.assignments)?user.assignments.filter(item=>object(item)&&byTeam.has(item.firm_key)&&roleKey(item.role_key)):[];
 const assignment=user=>new Map(assignments(user).map(row=>[row.firm_key,row]));
 const appendSlot=(container,node)=>{if(node?.nodeType)container.append(node);};
 const header=el('div',{class:'tw-heading'},el('div',{},el('h1',{text:'Team'}),el('p',{class:'sp-help',text:'Manage users and company-team assignments.'})));
 header.append(action(status==='loading'?'Refreshing…':'Refresh','tw-refresh',onReload,{disabled:busy||status==='loading'}));root.append(header);
 const nav=el('div',{class:'tw-tabs',role:'tablist','aria-label':'Team sections'});
 for(const key of tabs){
  const selected=currentView.tab===key;
  const button=action(key[0].toUpperCase()+key.slice(1),'tw-tab-'+key,()=>{remember({tab:key});},{disabled:busy});
  button.setAttribute('role','tab');button.setAttribute('aria-selected',String(selected));button.setAttribute('aria-controls',prefix+'-panel-'+key);button.id=prefix+'-tab-'+key;button.tabIndex=selected?0:-1;
  button.addEventListener('keydown',event=>{
   const index=tabs.indexOf(key),target=event.key==='ArrowRight'?(index+1)%tabs.length:event.key==='ArrowLeft'?(index+tabs.length-1)%tabs.length:event.key==='Home'?0:event.key==='End'?tabs.length-1:null;
   if(target===null)return;event.preventDefault();nav.querySelectorAll('[role="tab"]')[target]?.focus();
  });
  nav.append(button);
 }
 root.append(nav);
 const globalStatus=el('div',{class:'tw-global-status','aria-live':'polite'});
 if(text(message))globalStatus.append(el('p',{class:'sp-status',role:status==='error'?'alert':'status',text:text(message)}));
 if(status==='loading')globalStatus.append(el('p',{class:'sp-help',role:'status',text:'Loading team access…'}));
 if(status==='error')globalStatus.append(el('p',{class:'sp-feedback',role:'alert',text:'Team access could not be loaded. Refresh before making changes.'}));
 if(writeBlocked)globalStatus.append(el('p',{class:'sp-status',role:'status',text:'A previous change is awaiting confirmation. Refresh its result before saving another change.'}));
 appendSlot(globalStatus,slots.inviteReceipt);appendSlot(globalStatus,slots.pendingOperation);root.append(globalStatus);
 const panel=el('div',{class:'tw-panel',role:'tabpanel',id:prefix+'-panel-'+currentView.tab,'aria-labelledby':prefix+'-tab-'+currentView.tab});root.append(panel);
 if(!ready){panel.append(el('p',{class:'sp-empty',text:status==='loading'?'Loading…':'Team information is not available.'}));return root;}
 function renderUserAssignments(user){
  const selected=assignment(user),drafts=object(currentView.assignmentDrafts[user.key])?currentView.assignmentDrafts[user.key]:{};
  const protectedUser=user.protected===true||user.user_id===snapshot.owner_id;
  const readonly=busy||writeBlocked||assignmentSubmitted||protectedUser||!text(user.user_id)||!revision(user.revision)||typeof onSaveAssignment!=='function';
  const card=el('section',{class:'tw-assignments','aria-label':'Company-team assignments'},el('h3',{text:'Company teams and roles'}));
  card.append(el('p',{class:'sp-help',text:'Assign a company team and a role separately. Setup must also be complete before data access is enabled.'}));
  if(protectedUser)card.append(el('p',{class:'sp-help',text:'This protected Admin account keeps its existing global access.'}));
  else if(!text(user.user_id))card.append(el('p',{class:'sp-help',text:'Assignments can be edited after the invited account is available.'}));
  const table=el('table',{class:'tw-assignment-table'},el('thead',{},el('tr',{},['Company team','Member','Role',''].map(label=>el('th',{scope:'col',text:label})))),el('tbody'));
  for(const team of teams){
   const canonical=selected.get(team.firm_key),canonicalAssigned=Boolean(canonical),canonicalRole=canonical?.role_key??null;
   const raw=object(drafts[team.firm_key])?drafts[team.firm_key]:null;
   let stored=raw&&typeof raw.assigned==='boolean'&&roleKey(raw.roleKey)&&revision(raw.expectedRevision)?{...raw}:null;
   let stale=Boolean(stored&&stored.expectedRevision!==user.revision);
   const membership=el('input',{type:'checkbox',checked:stored?stored.assigned:canonicalAssigned,disabled:readonly,'aria-label':'Member of '+team.label,'data-settings-field':'tw-member-'+encodeURIComponent(user.key)+'-'+team.firm_key});
   const role=el('select',{disabled:true,'aria-label':'Role in '+team.label,'data-settings-field':'tw-role-'+encodeURIComponent(user.key)+'-'+team.firm_key},el('option',{value:'',text:'Role pending'}),roles.map(item=>el('option',{value:item.role_key,text:item.label})));
   const initialRole=stored?stored.roleKey:canonicalRole;
   if(initialRole!==null&&!byRole.has(initialRole))role.append(el('option',{value:initialRole,text:'Role unavailable',disabled:true}));
   role.value=initialRole??'';
   const feedback=el('small',{class:'tw-row-feedback',hidden:!stale,text:'Revision changed. Discard this draft and review the current assignment.'});
   const controls=el('div',{class:'tw-row-actions'});
   const persist=()=>{
    const all=copyDrafts(currentView.assignmentDrafts),ownDraft=object(all[user.key])?all[user.key]:{};
    if(stored)ownDraft[team.firm_key]={...stored};else delete ownDraft[team.firm_key];
    if(Object.keys(ownDraft).length)all[user.key]=ownDraft;else delete all[user.key];
    remember({assignmentDrafts:all});
   };
   const save=action('Save','tw-assignment-save-'+encodeURIComponent(user.key)+'-'+team.firm_key,()=>{
    if(save.disabled||assignmentSubmitted||!stored)return;
    assignmentSubmitted=true;for(const node of root.querySelectorAll('button,input,select'))node.disabled=true;
    const payload={userKey:user.key,firmKey:team.firm_key,assigned:membership.checked===true,roleKey:membership.checked?(role.value||null):null,expectedRevision:stored.expectedRevision};
    try{const result=onSaveAssignment(payload);if(result&&typeof result.catch==='function')result.catch(()=>{});}catch{}
   },{primary:true,disabled:true});
   const discard=action('Discard','tw-assignment-discard-'+encodeURIComponent(user.key)+'-'+team.firm_key,()=>{
    if(discard.disabled)return;stored=null;stale=false;membership.checked=canonicalAssigned;role.value=canonicalRole??'';feedback.hidden=true;persist();update();
   },{disabled:readonly||!stored});
   function update(){
    const currentRole=membership.checked?(role.value||null):null;
    const dirty=membership.checked!==canonicalAssigned||(membership.checked&&currentRole!==canonicalRole);
    role.disabled=readonly||!membership.checked;
    save.disabled=readonly||stale||!dirty||!stored||currentRole!==null&&!byRole.has(currentRole);
    discard.disabled=readonly||!stored;feedback.hidden=!stale;
   }
   function changed(){
    if(readonly)return;
    if(!membership.checked)role.value='';
    stored={assigned:membership.checked===true,roleKey:membership.checked?(role.value||null):null,expectedRevision:stored?.expectedRevision??user.revision};
    stale=stored.expectedRevision!==user.revision;update();persist();
   }
   membership.addEventListener('change',changed);role.addEventListener('change',changed);update();
   controls.append(save,discard,feedback);
   table.tBodies[0].append(el('tr',{},el('td',{},el('strong',{text:team.label})),el('td',{class:'tw-member-cell'},membership),el('td',{},role),el('td',{},controls)));
  }
  card.append(el('div',{class:'tw-table-wrap',tabIndex:0,role:'region','aria-label':'Company-team assignments'},table));return card;
 }
 function renderUserDetail(user){
  const detail=el('section',{class:'sp-card tw-detail','aria-label':'Selected user'});
  if(!user){detail.append(el('div',{class:'tw-empty-detail'},el('h2',{text:'Select a user'}),el('p',{class:'sp-help',text:'Choose a person to review setup and invitation status.'})));return detail;}
  detail.append(el('div',{class:'tw-detail-heading'},el('span',{class:'tw-avatar','aria-hidden':'true',text:initials(user)}),el('div',{},el('h2',{text:name(user)}),el('p',{class:'sp-help',text:user.email}))));
  const badges=el('div',{class:'tw-user-status'},badge(setupLabel(user)),accessBadge(user));
  if(user.protected===true||user.user_id===snapshot.owner_id)badges.append(badge('Protected Admin','protected'));detail.append(badges);
  const count=assignments(user).length;
  detail.append(el('p',{class:'sp-help',text:count+' company '+(count===1?'team assigned':'teams assigned')+'.'}),action('Manage Teams','tw-manage-teams-'+encodeURIComponent(user.key),()=>remember({tab:'teams',selectedUserKey:user.key}),{disabled:busy}));
  const recovery=el('details',{class:'tw-activation',open:currentView.activationOpen===true});
  recovery.append(el('summary',{text:'Activation and invitation recovery'}));
  recovery.addEventListener('toggle',()=>{if(recovery.isConnected&&recovery.open!==currentView.activationOpen)remember({activationOpen:recovery.open});});
  const steps=object(user.activation?.steps)?user.activation.steps:null;
  if(steps){
   const checks=[['email_confirmed','Email verified'],['password_ready','Password set'],['mfa_ready','Authenticator ready'],['completion_recorded','Setup recorded']];
   recovery.append(el('div',{class:'tw-setup-steps','aria-label':'Setup status'},checks.filter(([key])=>typeof steps[key]==='boolean').map(([key,label])=>el('span',{class:'tw-step'+(steps[key]?' is-done':''),text:(steps[key]?'✓ ':'○ ')+label}))));
  }
  appendSlot(recovery,slots.userActions);detail.append(recovery);return detail;
 }
 if(currentView.tab==='users'){
  const toolbar=el('div',{class:'tw-toolbar'});
  const search=el('input',{type:'search',value:currentView.query,placeholder:'Search users','aria-label':'Search users',maxLength:254,disabled:busy,'data-settings-field':'tw-user-search'});
  search.addEventListener('input',()=>remember({query:search.value}));
  toolbar.append(search,action('Invite','tw-invite-open',()=>remember({inviteOpen:!currentView.inviteOpen}),{primary:true,disabled:busy||writeBlocked||typeof onInvite!=='function'}));panel.append(toolbar);
  if(currentView.inviteOpen){
   const invite=el('form',{class:'sp-card tw-invite-form'});invite.noValidate=true;
   const email=el('input',{type:'email',name:'email',value:currentView.inviteEmail,autocomplete:'email',maxLength:254,placeholder:'name@company.com','aria-label':'Email',disabled:busy||writeBlocked,'data-settings-field':'tw-invite-email'});
   const feedback=el('p',{class:'sp-feedback',role:'alert',hidden:true});
   email.addEventListener('input',()=>{feedback.hidden=true;remember({inviteEmail:email.value});});
   const send=el('button',{type:'submit',class:'sp-primary',text:'Send invitation',disabled:busy||writeBlocked||typeof onInvite!=='function','data-settings-action':'tw-invite-send'});
   const close=action('Cancel','tw-invite-cancel',()=>remember({inviteOpen:false}),{disabled:busy});
   invite.append(el('label',{class:'sp-field'},el('span',{text:'Email'}),email),el('div',{class:'sp-action-buttons'},send,close),el('p',{class:'sp-help',text:'The invitation starts account setup. Company teams and roles are assigned separately.'}),feedback);
   invite.addEventListener('submit',event=>{
    event.preventDefault();if(send.disabled||inviteSubmitted)return;
    const value=email.value.trim().toLowerCase();
    if(value.length>254||!value||/[\u0000-\u001f\u007f]/.test(value)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)){
     feedback.textContent='Enter a valid email address.';feedback.hidden=false;email.focus();return;
    }
    inviteSubmitted=true;for(const node of invite.querySelectorAll('button,input'))node.disabled=true;
    try{const result=onInvite({email:value});if(result&&typeof result.catch==='function')result.catch(()=>{});}catch{}
   });
   panel.append(invite);
  }
  const query=currentView.query.toLocaleLowerCase(),filtered=users.filter(user=>(name(user)+' '+user.email).toLocaleLowerCase().includes(query));
  const roster=el('section',{class:'sp-card tw-roster','aria-label':'Users'},el('div',{class:'tw-roster-heading'},el('h2',{text:'Users'}),el('span',{class:'sp-help',text:String(filtered.length)})));
  if(filtered.length){
   const body=el('tbody');
   for(const user of filtered){
    const assigned=assignments(user),labels=assigned.map(link=>byTeam.get(link.firm_key).label),selected=currentView.selectedUserKey===user.key;
    const summary=labels.length?labels.slice(0,2).join(', ')+(labels.length>2?' +'+(labels.length-2):''):'Not assigned';
    const row=el('tr',{class:selected?'is-selected':'','aria-selected':String(selected)});
    row.append(el('td',{},el('div',{class:'tw-person-copy'},el('strong',{text:name(user)}),el('small',{text:user.email}))),
     el('td',{},el('span',{class:'tw-roster-state',text:setupLabel(user)}),el('small',{text:user.effective_access===true?'Data enabled':'No data access'})),
     el('td',{title:labels.join(', '),text:summary}),
     el('td',{},action('View','tw-user-'+encodeURIComponent(user.key),()=>remember({selectedUserKey:user.key,activationOpen:false}),{disabled:busy})));
    body.append(row);
   }
   const table=el('table',{class:'tw-read-table tw-user-table'},el('thead',{},el('tr',{},['Name / email','Status','Teams','Actions'].map(label=>el('th',{scope:'col',text:label})))),body);
   roster.append(el('div',{class:'tw-table-wrap',tabIndex:0,role:'region','aria-label':'Users roster'},table));
  }else roster.append(el('p',{class:'sp-empty',text:users.length?'No matching users.':'No users are listed.'}));
  panel.append(el('div',{class:'tw-user-layout'},roster,renderUserDetail(byUser.get(currentView.selectedUserKey))));
 }else if(currentView.tab==='teams'){
  const picker=el('div',{class:'tw-toolbar tw-team-toolbar'});
  const userPicker=el('select',{'aria-label':'Select a user to manage company teams',disabled:busy,'data-settings-field':'tw-team-user'});
  userPicker.append(el('option',{value:'',text:'Select a user'}),users.map(user=>el('option',{value:user.key,text:name(user)+' · '+user.email})));
  userPicker.value=byUser.has(currentView.selectedUserKey)?currentView.selectedUserKey:'';
  userPicker.addEventListener('change',()=>{if(!busy)remember({selectedUserKey:userPicker.value||null,activationOpen:false});});
  picker.append(el('label',{class:'sp-field'},el('span',{text:'User'}),userPicker));panel.append(picker);
  const navigation=el('section',{class:'sp-card tw-roster','aria-label':'Company teams'},el('h2',{text:'Company teams'}));
  const selectedTeam=byTeam.get(currentView.selectedTeamKey),selectedUser=byUser.get(currentView.selectedUserKey);
  for(const team of teams){
   const count=users.filter(user=>assignment(user).has(team.firm_key)).length;
   const button=action('','tw-company-'+team.firm_key,()=>remember({selectedTeamKey:team.firm_key}),{disabled:busy});button.className='tw-team-row'+(selectedTeam?.firm_key===team.firm_key?' is-selected':'');button.setAttribute('aria-pressed',String(selectedTeam?.firm_key===team.firm_key));
   button.append(el('strong',{text:team.label}),el('small',{text:count+' assigned '+(count===1?'user':'users')}));navigation.append(button);
  }
  const detail=el('section',{class:'sp-card tw-detail','aria-label':'Company-team management'});
  if(selectedUser){
   detail.append(el('div',{class:'tw-detail-heading'},el('span',{class:'tw-avatar','aria-hidden':'true',text:initials(selectedUser)}),el('div',{},el('h2',{text:name(selectedUser)}),el('p',{class:'sp-help',text:selectedUser.email}))),renderUserAssignments(selectedUser));
  }else detail.append(el('h2',{text:'Select a user'}),el('p',{class:'sp-help',text:'Choose a user to manage company-team membership and a separate role for each team.'}));
  if(selectedTeam){
   const members=users.map(user=>({user,link:assignment(user).get(selectedTeam.firm_key)})).filter(item=>item.link);
   const membersCard=el('section',{class:'tw-team-members'},el('h3',{text:selectedTeam.label+' · assigned users'}));
   if(!members.length)membersCard.append(el('p',{class:'sp-empty',text:'No users are assigned to this company team.'}));
   else{
    const body=el('tbody');
    for(const{user,link}of members)body.append(el('tr',{},el('td',{},el('strong',{text:name(user)}),el('small',{text:user.email})),el('td',{text:roleLabel(link.role_key)}),el('td',{text:setupLabel(user)}),el('td',{},accessBadge(user)),el('td',{},action('Manage','tw-team-member-'+selectedTeam.firm_key+'-'+encodeURIComponent(user.key),()=>remember({selectedUserKey:user.key,activationOpen:false}),{disabled:busy}))));
    const table=el('table',{class:'tw-read-table'},el('thead',{},el('tr',{},['User','Role','Setup','Portal access',''].map(label=>el('th',{scope:'col',text:label})))),body);
    membersCard.append(el('div',{class:'tw-table-wrap',tabIndex:0,role:'region','aria-label':'Assigned company-team users'},table));
   }
   detail.append(membersCard);
  }
  panel.append(el('div',{class:'tw-user-layout tw-team-layout'},navigation,detail));
 }else{
  const card=el('section',{class:'sp-card tw-role-card'},el('h2',{text:'Role permissions'}),el('p',{class:'sp-help',text:'Roles apply separately in each company. Global Admin access is managed separately.'}));
  if(!roles.length)card.append(el('p',{class:'sp-empty',text:'Role definitions are not available.'}));
  else{
   const capabilities=[['can_view','View service progress'],['can_edit_tasks','Update task status']];
   const permission=(value)=>typeof value==='boolean'?el('span',{class:'tw-permission'+(value?' is-allowed':''),'aria-label':value?'Allowed':'Not allowed',text:value?'Allowed':'Not allowed'}):el('span',{text:'Not provided'});
   const table=el('table',{class:'tw-read-table tw-role-matrix'},el('thead',{},el('tr',{},el('th',{scope:'col',text:'Permission'}),roles.map(role=>el('th',{scope:'col',text:role.label})))),el('tbody',{},capabilities.map(([key,label])=>el('tr',{},el('th',{scope:'row',text:label}),roles.map(role=>el('td',{},permission(role[key])))))));
   card.append(el('div',{class:'tw-table-wrap',tabIndex:0,role:'region','aria-label':'Role permission matrix'},table));
  }
  panel.append(card);
 }
 return root;
}
