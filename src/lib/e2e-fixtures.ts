// Datos aislados para las pruebas de navegador. Nunca se cargan en la aplicación normal.
export const e2eJobs = [
  { id:"00000001-0000-4000-8000-000000000000", code:"TRA-2026-004", name:"Cubierta de patio", client:"Carlos Mena", status:"En proceso", agreed:320000, received:200000, spent:156400, budget:190000, due:"12 ago" },
  { id:"00000002-0000-4000-8000-000000000000", code:"TRA-2026-003", name:"Escalera metálica", client:"José Andrade", status:"En proceso", agreed:185000, received:100000, spent:73400, budget:110000, due:"18 ago" },
  { id:"00000003-0000-4000-8000-000000000000", code:"TRA-2026-002", name:"Portón corredizo", client:"María Torres", status:"En curso", agreed:240000, received:80000, spent:12600, budget:138000, due:"29 ago" },
  { id:"00000004-0000-4000-8000-000000000000", code:"TRA-2026-001", name:"Puerta de ingreso", client:"Ana Rivera", status:"Terminado", agreed:95000, received:95000, spent:56200, budget:60000, due:"Entregado" },
];
export const e2eMovements = [
  { type:"income", description:"Anticipo", amount:100000, confirmed:true },
  { type:"expense", description:"Tubos galvanizados", amount:18000, confirmed:true },
  { type:"expense", description:"Transporte de materiales", amount:2000, confirmed:true },
  { type:"expense", description:"Electrodos 6011", amount:3000, confirmed:false },
];
export const e2eJobExtras = [
  { id:"60000001-0000-4000-8000-000000000000", jobId:e2eJobs[0].id, description:"Trabajo adicional", amount:40000, date:"2026-08-03" },
];
export const e2eClients = [
  { name:"Carlos Mena", phone:"099 000 1001" },
  { name:"José Andrade", phone:"098 000 1002" },
  { name:"María Torres", phone:"097 000 1003" },
];
