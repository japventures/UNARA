const TARGET='https://vgksadeprdrrvllknqul.supabase.co';
export function readPublicConfiguration(value) {
  if(!value||typeof value!=='object'||Array.isArray(value)||value.schemaVersion!==1||value.environment!=='production')throw new Error('Configuración no válida.');
  if(typeof value.supabaseUrl!=='string'||typeof value.publishableKey!=='string'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(value.publishableKey))throw new Error('Configuración no válida.');
  const url=new URL(value.supabaseUrl);
  if(url.origin!==TARGET||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw new Error('Destino no válido.');
  return {supabaseUrl:TARGET,publishableKey:value.publishableKey};
}
