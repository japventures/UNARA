/** Display only. Names never determine permissions or identity membership. */
function firstLetter(value){
 if(typeof value!=='string')return '';
 const letter=value.slice(0,80).normalize('NFC').match(/\p{L}/u)?.[0];
 return letter?[...letter.toLocaleUpperCase('es-MX')][0]:'';
}
/** Use structured first and family names; never infer a surname from email. */
export function profileInitials({firstName='',lastName=''}={}){
 return firstLetter(firstName)+firstLetter(lastName)||'U';
}
