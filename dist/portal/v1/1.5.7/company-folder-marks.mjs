const BRANDS=Object.freeze({
 vision_accounts:{src:'/logos/vision-accounts.png',box:'95 85 370 375',width:1201,height:601},
 legalkey:{src:'/logos/legal-key.png',box:'-2 -2 46 56',width:169,height:52},
 northreach:{src:'/logos/northreach.png',box:'0 0 160 120',width:843,height:120},
 amplify:{src:'/logos/amplify.png',box:'0 0 320 300',width:956,height:300},
 smartketing:{src:new URL('../1.3.2/smartketing.png',import.meta.url).href,box:'47 43 261 315',width:831,height:392},
 umber:{src:'/logos/umber.png',box:'53 3 606 155',width:712,height:220,wordmark:true},
 casa_norte:{src:'/logos/casa-norte.png',box:'-2 -2 275 274',width:969,height:512}
});
let nextMarkId=0;
/** Decorative official company art; folder labels and navigation remain with the caller. */
export function createCompanyFolderMark(document,key){
 const brand=BRANDS[key];if(!brand)return null;
 const ns='http://www.w3.org/2000/svg',node=tag=>document.createElementNS(ns,tag),svg=node('svg'),image=node('image'),defs=node('defs'),filter=node('filter'),clip=node('clipPath'),rect=node('rect');
 const suffix=String(++nextMarkId)+'-'+key,filterId='unara-project-folder-tone-'+suffix,clipId='unara-project-folder-clip-'+suffix;
 for(const [name,value]of Object.entries({viewBox:brand.box,width:brand.wordmark?68:20,height:20,preserveAspectRatio:'xMidYMid meet','aria-hidden':'true',focusable:'false',class:'ps-folder-logo'+(brand.wordmark?' ps-folder-logo--wordmark':'')}))svg.setAttribute(name,String(value));
 image.setAttribute('href',brand.src);image.setAttribute('width',String(brand.width));image.setAttribute('height',String(brand.height));
 filter.setAttribute('id',filterId);filter.setAttribute('primitiveUnits','userSpaceOnUse');filter.setAttribute('color-interpolation-filters','sRGB');
 let alphaSource='SourceAlpha';
 if(key==='northreach'){
  const matrix=node('feColorMatrix');matrix.setAttribute('type','matrix');matrix.setAttribute('values','0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 -0.2126 -0.7152 -0.0722 0 1');matrix.setAttribute('result','ink');filter.append(matrix);
  const transfer=node('feComponentTransfer'),alpha=node('feFuncA');transfer.setAttribute('in','ink');transfer.setAttribute('result','white-ink');alpha.setAttribute('type','table');alpha.setAttribute('tableValues','0 0 1 1 1 1 1 1 1 1 1');transfer.append(alpha);filter.append(transfer);
  const source=node('feComposite');source.setAttribute('in','white-ink');source.setAttribute('in2','SourceAlpha');source.setAttribute('operator','in');source.setAttribute('result','source-ink');filter.append(source);alphaSource='source-ink';
 }
 const [x,y,width,height]=brand.box.split(' ').map(Number);
 if(!brand.wordmark){const thin=node('feMorphology');thin.setAttribute('in',alphaSource);thin.setAttribute('operator','erode');thin.setAttribute('radius',(Math.max(width,height)/20*(key==='amplify'?0.15:0.18)).toFixed(3));thin.setAttribute('result','fine-alpha');filter.append(thin);alphaSource='fine-alpha';}
 const tone=node('feFlood');tone.setAttribute('flood-color','#53565a');tone.setAttribute('result','tone');filter.append(tone);
 const finish=node('feComposite');finish.setAttribute('in','tone');finish.setAttribute('in2',alphaSource);finish.setAttribute('operator','in');filter.append(finish);
 clip.setAttribute('id',clipId);clip.setAttribute('clipPathUnits','userSpaceOnUse');for(const [name,value]of Object.entries({x,y,width,height}))rect.setAttribute(name,String(value));clip.append(rect);defs.append(filter,clip);
 image.setAttribute('filter','url(#'+filterId+')');image.setAttribute('clip-path','url(#'+clipId+')');svg.append(defs,image);return svg;
}
