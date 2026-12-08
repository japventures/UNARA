// Shared client/contact phone controls. Auxiliary fields stay in the UI draft.
export const PHONE_COUNTRIES=Object.freeze([
 ['1','United States / Canada'],['52','Mexico'],['34','Spain'],['44','United Kingdom'],['57','Colombia'],['54','Argentina'],['56','Chile'],['51','Peru'],['55','Brazil'],['506','Costa Rica'],['502','Guatemala'],['507','Panama'],['503','El Salvador'],['504','Honduras'],['505','Nicaragua'],['593','Ecuador'],['598','Uruguay'],['595','Paraguay'],['58','Venezuela'],['33','France'],['49','Germany'],['39','Italy'],['61','Australia'],['91','India'],['86','China'],['81','Japan'],['971','United Arab Emirates']
]);
const CODES=new Set(PHONE_COUNTRIES.map(([code])=>code)),SORTED=[...CODES].sort((a,b)=>b.length-a.length);
const string=value=>typeof value==='string'?value:'';
export function internationalPhoneParts(raw){
 if(typeof raw!=='string'||!/^\s*\+[0-9(). -]+\s*$/.test(raw)||/[\u0000-\u001f\u007f]/.test(raw))return null;
 const digits=raw.replace(/\D/g,''),code=SORTED.find(value=>digits.startsWith(value));
 return code?{code,number:digits.slice(code.length)}:null;
}
export function phoneDraftValues(raw={}){
 const country=string(raw.phone_country),custom=string(raw.phone_custom_code),national=string(raw.phone_national);
 if(country||custom||national)return {phone_country:country,phone_custom_code:custom,phone_national:national};
 const phone=string(raw.phone),parts=internationalPhoneParts(phone);
 return {phone_country:parts?.code||'',phone_custom_code:'',phone_national:parts?.number??phone};
}
export function normalizeClientPhone(raw,{required=false}={}){
 const value=phoneDraftValues(raw),number=value.phone_national.trim();
 if(!number){if(required)throw Error('Escribe el número de celular.');return '';}
 if(number.length>40||/[\u0000-\u001f\u007f]/.test(value.phone_national)||!/^\+?[0-9(). -]+$/.test(number))throw Error('Usa dígitos, espacios, paréntesis, puntos o guiones en el celular.');
 let code=value.phone_country;
 if(code==='other'){code=value.phone_custom_code.trim();if(!/^[1-9][0-9]{0,2}$/.test(code))throw Error('Escribe un código internacional de 1 a 3 dígitos, sin +.');}
 else if(!CODES.has(code))throw Error('Selecciona el país o prefijo del celular.');
 const compact=number.replace(/[(). -]/g,'');
 let national=compact;
 if(compact.startsWith('+')){
  const digits=compact.slice(1),detected=internationalPhoneParts(number);
  if(!digits.startsWith(code)||(detected&&detected.code!==code))throw Error('El prefijo del celular no coincide con el país seleccionado. Revisa ambos campos.');
  national=digits.slice(code.length);
 }
 if(!/^[0-9]+$/.test(national))throw Error('Escribe el número nacional del celular.');
 if((code==='1'||code==='52')&&national.length!==10)throw Error('United States / Canada y Mexico requieren 10 dígitos nacionales.');
 if(code!=='1'&&code!=='52'&&(national.length<4||national.length>14))throw Error('Escribe un número nacional de 4 a 14 dígitos.');
 if(code.length+national.length>15)throw Error('El celular completo puede tener hasta 15 dígitos, incluido el prefijo.');
 return '+'+code+national;
}
export function renderClientPhone({document,prefix,target,required=false,disabled=false,onDraft}){
 const el=(tag,props={})=>{const node=document.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}return node;};
 Object.assign(target,phoneDraftValues(target));
 const root=el('div',{class:'cp-phone',role:'group','aria-labelledby':prefix+'-label'}),label=el('span',{id:prefix+'-label',class:'cp-phone-label',text:required?'Mobile phone *':'Mobile phone · optional'}),controls=el('div',{class:'cp-phone-controls'});
 const field=(caption,node)=>{const label=el('label',{htmlFor:node.id});label.append(el('span',{text:caption}),node);return label;};
 const country=el('select',{id:prefix+'-country',disabled,autocomplete:'tel-country-code','aria-describedby':prefix+'-help'});
 country.append(el('option',{value:'',text:'Select country / calling code'}));
 for(const[code,name]of PHONE_COUNTRIES)country.append(el('option',{value:code,text:'+'+code+' · '+name}));
 country.append(el('option',{value:'other',text:'Other calling code'}));country.value=target.phone_country;
 const custom=el('input',{type:'tel',id:prefix+'-custom',maxLength:3,inputMode:'numeric',disabled,autocomplete:'off',value:target.phone_custom_code,'aria-describedby':prefix+'-help'}),customField=field('Calling code (without +)',custom);
 const national=el('input',{type:'tel',id:prefix+'-national',maxLength:40,inputMode:'tel',disabled,autocomplete:'tel-national',value:target.phone_national,required,'aria-required':required?'true':'false','aria-describedby':prefix+'-help'});
 const help=el('p',{id:prefix+'-help',class:'cp-muted cp-phone-help',text:'Selecciona el país y escribe el número nacional. También puedes pegar el celular completo con + y su prefijo.'});
 function remember(){
  target.phone_country=country.value;target.phone_custom_code=custom.value;target.phone_national=national.value;
  try{target.phone=normalizeClientPhone(target,{required:false});}catch{target.phone='';}
  customField.hidden=country.value!=='other';onDraft?.();
 }
 country.addEventListener('change',remember);custom.addEventListener('input',remember);
 national.addEventListener('input',()=>{
  if(!country.value){const parts=internationalPhoneParts(national.value);if(parts){country.value=parts.code;national.value=parts.number;}}
  remember();
 });
 for(const node of [country,custom,national])node.addEventListener('keydown',event=>{if(event.key==='Enter')event.preventDefault();});
 customField.hidden=country.value!=='other';controls.append(field('Country / calling code',country),customField,field('National number',national));root.append(label,controls,help);return root;
}
