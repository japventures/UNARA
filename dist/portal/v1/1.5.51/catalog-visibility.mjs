// Temporary catalog presentation only. It does not grant access or change company data.
// Restore Casa Norte by removing it from this list when the catalog is ready.
const hiddenCatalogCompanies=new Set(['casa_norte']);
export function visibleCatalogCompanies(companies=[]){
 return (Array.isArray(companies)?companies:[]).filter(company=>!hiddenCatalogCompanies.has(company?.key));
}
