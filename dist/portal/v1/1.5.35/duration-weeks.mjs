// Service templates keep exact calendar days on the wire; the editor selects weeks.
export const MAX_SERVICE_WEEKS=Math.floor(3650/7);
export function formatServiceDuration(days){
 if(days===null||days===undefined)return 'Duración por configurar';
 if(!Number.isInteger(days)||days<1||days>3650)return 'Revisar duración actual';
 const weeks=Math.floor(days/7),remainder=days%7,parts=[];
 if(weeks)parts.push(weeks+(weeks===1?' semana':' semanas'));
 if(remainder)parts.push(remainder+(remainder===1?' día':' días'));
 return parts.join(' y ');
}
