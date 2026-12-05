// Full official company artwork for the project header, independent of data access.
const BRANDS=Object.freeze({
 vision_accounts:{name:'Vision Accounts',src:'/logos/vision-accounts.png',width:1201,height:601,box:'98 90 1005 365'},
 legalkey:{name:'LegalKey',src:'/logos/legal-key.png',width:169,height:52,box:'-2 -2 173 56',blue:true},
 northreach:{name:'Northreach',src:'/logos/northreach.png',width:843,height:120,box:'-3 -3 849 126'},
 amplify:{name:'Amplify',src:'/logos/amplify.png',width:956,height:300,box:'5 4 947 291'},
 smartketing:{name:'Smartketing',src:new URL('../1.3.2/smartketing.png',import.meta.url).href,width:831,height:392,box:'47 45 739 307'},
 umber:{name:'UMBER',src:'/logos/umber.png',width:712,height:220,box:'54 4 604 213'},
 casa_norte:{name:'Casa Norte',src:'/logos/casa-norte.png',width:969,height:512,box:'-3 -3 975 518'}
});
let nextHeaderId=0;
export function createHeaderCompanyLogo(document,key){
 if(!document?.createElementNS)throw TypeError('Falta el documento del encabezado.');
 const brand=Object.hasOwn(BRANDS,key)?BRANDS[key]:null;if(!brand)return null;
 const ns='http://www.w3.org/2000/svg',node=tag=>document.createElementNS(ns,tag),svg=node('svg'),image=node('image');
 for(const [name,value]of Object.entries({viewBox:brand.box,width:140,height:42,preserveAspectRatio:'xMidYMid meet',role:'img','aria-label':brand.name,focusable:'false'}))svg.setAttribute(name,String(value));
 image.setAttribute('href',brand.src);image.setAttribute('width',String(brand.width));image.setAttribute('height',String(brand.height));
 if(brand.blue){
  const defs=node('defs'),filter=node('filter'),flood=node('feFlood'),composite=node('feComposite'),id='unara-header-company-blue-'+(++nextHeaderId);
  filter.setAttribute('id',id);filter.setAttribute('color-interpolation-filters','sRGB');flood.setAttribute('flood-color','#183049');flood.setAttribute('result','blue');composite.setAttribute('in','blue');composite.setAttribute('in2','SourceAlpha');composite.setAttribute('operator','in');filter.append(flood,composite);defs.append(filter);svg.append(defs);image.setAttribute('filter','url(#'+id+')');
 }
 svg.append(image);return svg;
}
