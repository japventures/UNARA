// Shared company website normalization used by Settings UI and its ordinary RPC adapter.
const CONTROL=/[\x00-\x1f\x7f]/;
const MESSAGE='Escribe un dominio o una dirección web HTTPS válida.';
export function normalizeWebsite(value,{maxLength=500,preserveInput=false}={}){
 if(value===null)return null;
 if(typeof value!=='string'||!Number.isSafeInteger(maxLength)||maxLength<1||CONTROL.test(value))throw new Error(MESSAGE);
 const input=value.trim();if(!input)return null;
 if(/[\s\\]/.test(input)||input.startsWith('//'))throw new Error(MESSAGE);
 const scheme=/^[a-z][a-z\d+.-]*:/i.test(input);
 if(scheme&&!/^https:\/\//i.test(input))throw new Error(MESSAGE);
 let url;
 try{url=new URL(scheme?input:'https://'+input);}catch{throw new Error(MESSAGE);}
 if(url.protocol!=='https:'||!url.hostname||url.username||url.password||url.href.length>maxLength)throw new Error(MESSAGE);
 // Existing stored HTTPS spelling is valid data; reading it must not invent a
 // revision conflict merely because URL adds a slash or lowercases the host.
 return preserveInput?input:url.href;
}
