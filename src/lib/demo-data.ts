export const demoJobs = [
  { id:"00000001-0000-4000-8000-000000000000", code:"TRA-2026-004", name:"Cubierta de patio", client:"Carlos Mena", status:"En proceso", agreed:320000, received:200000, spent:156400, budget:190000, due:"12 ago" },
  { id:"00000002-0000-4000-8000-000000000000", code:"TRA-2026-003", name:"Escalera metálica", client:"José Andrade", status:"En proceso", agreed:185000, received:100000, spent:73400, budget:110000, due:"18 ago" },
  { id:"00000003-0000-4000-8000-000000000000", code:"TRA-2026-002", name:"Portón corredizo", client:"María Torres", status:"En curso", agreed:240000, received:80000, spent:12600, budget:138000, due:"29 ago" },
  { id:"00000004-0000-4000-8000-000000000000", code:"TRA-2026-001", name:"Puerta de ingreso", client:"Ana Rivera", status:"Terminado", agreed:95000, received:95000, spent:56200, budget:60000, due:"Entregado" },
];
export const demoMovements = [
  { id:"m1", type:"income", description:"Anticipo · Cubierta de patio", person:"Carlos Mena", amount:100000, date:"02 ago 2026 · 09:42", confirmed:true, receipt:true },
  { id:"m2", type:"expense", description:"Tubos galvanizados", person:"Ferretería Central", amount:18000, date:"02 ago 2026 · 08:15", confirmed:true, receipt:true },
  { id:"m3", type:"expense", description:"Transporte de materiales", person:"—", amount:2000, date:"01 ago 2026 · 17:34", confirmed:true, receipt:false },
  { id:"m4", type:"expense", description:"Electrodos 6011", person:"—", amount:3000, date:"01 ago 2026 · 16:20", confirmed:false, receipt:false },
];
export const demoClients = [
  { name:"Carlos Mena", phone:"099 000 1001", jobs:1, pending:120000 },
  { name:"José Andrade", phone:"098 000 1002", jobs:1, pending:85000 },
  { name:"María Torres", phone:"097 000 1003", jobs:1, pending:160000 },
];
