export function renderVaRevenueSetupCard({document}={}){
 if(!document?.createElement)throw new TypeError('Falta el documento de facturación.');
 const el=(tag,text,props={})=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;for(const[k,v]of Object.entries(props))if(k==='disabled')n.disabled=v;else n.setAttribute(k,String(v));return n;};
 const root=el('section',null,{class:'sp-card va-revenue-setup','aria-label':'Facturación y cobros de Vision Accounts'});
 root.append(el('h2','Facturación y cobros'),el('span','Pendiente de conexión',{class:'sp-badge'}),el('p','Configuración prevista: Vision Accounts LLC · Ingresos UNARA · USD.',{class:'sp-help'}),el('p','Falta verificar la conexión y seleccionar la cuenta de ingresos en Mercury.',{class:'sp-help'}),el('button','Emitir invoice',{type:'button',class:'sp-primary',disabled:true,title:'Disponible cuando se confirme la conexión y los permisos de facturación.'}));
 return root;
}
