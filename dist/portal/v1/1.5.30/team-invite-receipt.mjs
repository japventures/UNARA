// Compact presentation of the existing invitation receipt. No sends or role assignment.
export function renderTeamInviteReceipt({document,state={},busy=false,onStatus}={}){
 if(!document?.createElement)throw new TypeError('The invitation document is unavailable.');
 const known=Boolean(state.requestId||state.request||state.status==='error'||state.ready===false);
 if(!known)return null;
 const el=(tag,text,props={})=>{const n=document.createElement(tag);if(text)n.textContent=text;for(const[k,v]of Object.entries(props)){if(k==='disabled')n.disabled=v===true;else n.setAttribute(k,String(v));}return n;};
 const root=el('div',null,{class:'tw-invite-receipt',role:'status'}),request=state.request||{},email=request.email||state.email||'Invitations';
 const label=({prepared:'Prepared; not yet sent',sending:'Sending; result pending',sent:'Invitation accepted by the email service',needs_review:'Result needs review'})[request.state]||(state.status==='loading'?'Checking invitation service…':state.requestId?'Invitation result pending':state.ready===false?'Invitation service is not ready':'Invitation status needs review');
 root.append(el('strong',email),el('span',label));
 if(state.message)root.append(el('small',state.message,{class:'sp-help'}));
 const button=el('button',state.status==='loading'?'Refreshing…':'Refresh invitation status',{type:'button',class:'sp-secondary',disabled:busy||state.status==='loading'||typeof onStatus!=='function','data-settings-action':'team-invite-receipt-refresh'});
 button.addEventListener('click',()=>{if(!button.disabled){button.disabled=true;onStatus?.();}});
 root.append(button);return root;
}
