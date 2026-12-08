// Official existing artwork only; presentation never grants company access.
const BRANDS=Object.freeze({
 vision_accounts:{name:'Vision Accounts',src:'/logos/normalized-vision-accounts.svg'},
 legalkey:{name:'LegalKey',src:'/logos/normalized-legal-key.svg'},
 northreach:{name:'Northreach',src:'/logos/normalized-northreach.svg'},
 amplify:{name:'Amplify',src:'/logos/normalized-amplify.svg'},
 smartketing:{name:'Smartketing',src:new URL('../1.3.2/smartketing.png',import.meta.url).href},
 umber:{name:'UMBER',src:'/logos/normalized-umber.svg'}
});
export function createHeaderCompanyLogo(document,key){
 if(!document?.createElement)throw TypeError('Falta el documento del encabezado.');
 const brand=Object.hasOwn(BRANDS,key)?BRANDS[key]:null;if(!brand)return null;
 const mark=document.createElement('span');mark.className='unara-company-header-mark';mark.setAttribute('data-company',key);mark.setAttribute('role','img');mark.setAttribute('aria-label',brand.name);
 const image=document.createElement('img');image.src=brand.src;image.alt='';image.decoding='async';image.width=160;image.height=48;
 image.addEventListener('error',()=>{if(mark.firstElementChild===image){const label=document.createElement('span');label.className='unara-company-header-fallback';label.textContent=brand.name;mark.replaceChildren(label);}});
 mark.append(image);return mark;
}
