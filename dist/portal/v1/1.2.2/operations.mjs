// Secuencia de UI: confirmar escritura, releer y recién entonces anunciar guardado.
export async function saveAndRefresh({write,refresh,isCurrent,onSaved,onError,onFinally}) {
  try {
    await write();
    if(!isCurrent()) return false;
    if(await refresh()!==true || !isCurrent()) return false;
    onSaved();
    return true;
  } catch(error) {
    if(isCurrent()) onError(error);
    return false;
  } finally {
    onFinally();
  }
}
