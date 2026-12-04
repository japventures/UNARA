/** Coordinates ordinary overlapping refreshes; no Auth or network behavior. */
export function createReadLifecycle(){
  let revision=0;
  return Object.freeze({
    begin(isSessionCurrent){
      if(typeof isSessionCurrent!=='function')throw new TypeError('Falta el estado de sesión.');
      const own=++revision;
      return ()=>own===revision&&isSessionCurrent();
    },
    clear(){revision++;}
  });
}
