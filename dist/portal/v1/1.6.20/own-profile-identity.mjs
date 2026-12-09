/** Presentation names from the signed-in user's own metadata only. Never permissions. */
export function ownProfileIdentity({user,profile}={}){
 const own=typeof user?.id==='string'&&profile?.ownerId===user.id?profile:null;
 let firstName=own?own.firstName:user?.firstName,lastName=own?own.lastName:user?.lastName;
 firstName=typeof firstName==='string'?firstName.trim():'';lastName=typeof lastName==='string'?lastName.trim():'';
 if(!firstName&&!lastName&&typeof own?.displayName==='string'){
  const parts=own.displayName.trim().split(/\s+/u).filter(Boolean);firstName=parts[0]||'';lastName=parts.length>1?parts.at(-1):'';
 }
 return {userFirstName:firstName,userLastName:lastName};
}
