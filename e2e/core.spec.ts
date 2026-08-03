import { test, expect } from "@playwright/test";

test("crea un trabajo desde el panel superpuesto",async({page})=>{
  await page.goto("/trabajos");
  await page.getByRole("button",{name:"Nuevo trabajo"}).click();
  const dialog=page.getByRole("dialog",{name:"Nuevo trabajo"});
  await expect(dialog).toBeVisible();
  const dialogBox=await dialog.locator("[data-overlay-panel]").boundingBox();
  const viewport=page.viewportSize();
  expect(dialogBox&&viewport&&Math.abs(dialogBox.x+dialogBox.width/2-viewport.width/2)).toBeLessThan(3);
  await dialog.getByLabel("Cliente").selectOption({index:1});
  await dialog.getByLabel("Nombre corto").fill("Baranda de demostración");
  await dialog.getByLabel("Valor acordado (USD)").fill("450,00");
  await dialog.getByLabel("Entrega estimada y fecha del saldo").fill("2026-08-20");
  await dialog.getByRole("button",{name:"Guardar trabajo"}).click();
  await expect(dialog).toBeHidden();
});

test("el operativo ve movimientos y la denegación administrativa",async({page})=>{
  await page.goto("/movimientos");
  await expect(page.getByRole("heading",{name:"Movimientos"})).toBeVisible();
  await page.goto("/sin-permiso");
  await expect(page.getByRole("heading",{name:"Acceso restringido"})).toBeVisible();
});

test("organiza trabajos por cliente",async({page})=>{
  await page.goto("/trabajos");
  await expect(page.getByRole("heading",{name:"Trabajos por cliente"})).toBeVisible();
  await page.locator("a.client-filter").filter({hasText:"Carlos Mena"}).click();
  await expect(page.getByRole("heading",{name:"Trabajos de Carlos Mena"})).toBeVisible();
  await expect(page.getByText("Cubierta de patio")).toBeVisible();
});

test("crea, modifica y elimina clientes desde ventanas superpuestas",async({page})=>{
  await page.goto("/clientes");
  await page.getByRole("button",{name:"Nuevo cliente"}).click();
  const createDialog=page.getByRole("dialog",{name:"Nuevo cliente"});
  const clientDialogBox=await createDialog.locator("[data-overlay-panel]").boundingBox();
  const clientViewport=page.viewportSize();
  expect(clientDialogBox&&clientViewport&&Math.abs(clientDialogBox.x+clientDialogBox.width/2-clientViewport.width/2)).toBeLessThan(3);
  await createDialog.getByLabel("Nombre completo").fill("Cliente de prueba");
  await createDialog.getByLabel("Teléfono").fill("0991234567");
  const createButton=createDialog.getByRole("button",{name:"Crear cliente"});
  await expect.poll(()=>createButton.evaluate(element=>{const box=element.getBoundingClientRect();return document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===element})).toBe(true);
  await createButton.dispatchEvent("click");
  await expect(createDialog).toBeHidden();
  await page.getByRole("button",{name:"Modificar Carlos Mena"}).click();
  await expect(page.getByRole("dialog",{name:"Modificar cliente"}).getByLabel("Nombre completo")).toHaveValue("Carlos Mena");
  await page.getByRole("dialog",{name:"Modificar cliente"}).getByRole("button",{name:"Cerrar",exact:true}).dispatchEvent("click");
  await page.getByRole("button",{name:"Eliminar Carlos Mena"}).click();
  await expect(page.getByRole("dialog",{name:"Eliminar cliente"})).toContainText("historial");
  await page.getByRole("dialog",{name:"Eliminar cliente"}).getByRole("button",{name:"Cancelar"}).dispatchEvent("click");
});

test("añade un material al costo estimado",async({page})=>{
  await page.goto("/trabajos/00000001-0000-4000-8000-000000000000");
  await page.getByRole("button",{name:"Agregar material o costo"}).click();
  const dialog=page.getByRole("dialog",{name:"Agregar material o costo"});
  await dialog.getByLabel("Material o servicio").fill("Tubo galvanizado");
  await dialog.getByLabel("Costo por unidad (USD)").fill("25,50");
  await dialog.getByRole("button",{name:"Guardar costo"}).click();
  await expect(dialog).toBeHidden();
});

test("muestra el comprobante dentro de la página",async({page})=>{
  await page.goto("/movimientos");
  await page.getByRole("button",{name:"Ver comprobante-demostracion.jpg"}).click();
  const dialog=page.getByRole("dialog",{name:"comprobante-demostracion.jpg"});
  await expect(dialog).toBeVisible();
  await expect(dialog.getByAltText("Comprobante comprobante-demostracion.jpg")).toBeVisible();
});

test("permite seleccionar una foto para un comprobante",async({page})=>{
  await page.route("**/api/attachments",route=>route.fulfill({json:{ok:true,attachment:{id:"90000001-0000-4000-8000-000000000000",file_name:"transferencia.jpg",mime_type:"image/jpeg"}}}));
  await page.goto("/movimientos");
  const request=page.waitForRequest(req=>req.url().includes("/api/attachments")&&req.method()==="POST");
  await page.getByLabel("Seleccionar comprobantes").first().setInputFiles({name:"transferencia.jpg",mimeType:"image/jpeg",buffer:Buffer.from("foto-demo")});
  await expect(await request).toBeTruthy();
  await expect(page.getByText("No se pudo subir.")).toHaveCount(0);
});

test("una nota simulada produce dos borradores y requiere confirmación",async({page})=>{
  await page.route("**/api/voice/interpret",route=>route.fulfill({json:{transcript:"Me dieron quinientos y gasté ciento ochenta en tubos",selectedJobId:"11111111-1111-4111-8111-111111111111",detectedJobText:"cubierta",confidence:.94,requiresClarification:false,clarificationQuestions:[],movements:[{type:"income",category:null,description:"Anticipo",amountCents:50000,quantity:null,unit:null,paymentMethod:"cash",transactionDate:null,confidence:.95},{type:"expense",category:"Materiales",description:"Tubos",amountCents:18000,quantity:null,unit:null,paymentMethod:"cash",transactionDate:null,confidence:.92}]}}));
  await page.route("**/api/voice/confirm",route=>route.fulfill({json:{ok:true,created:2}}));
  await page.goto("/panel");
  await page.getByRole("button",{name:/Registrar por voz|Voz/}).click();
  const dialog=page.getByRole("dialog",{name:"Registrar por voz"});
  await dialog.getByLabel("Seleccionar archivo de audio").setInputFiles({name:"nota.webm",mimeType:"audio/webm",buffer:Buffer.from("audio-demo")});
  await dialog.getByRole("button",{name:"Enviar"}).click();
  await expect(dialog.getByText("Movimientos detectados (2)")).toBeVisible();
  await dialog.getByRole("button",{name:"Confirmar"}).click();
  await expect(dialog.getByRole("heading",{name:"Movimientos confirmados"})).toBeVisible();
});

test("crea y muestra una proforma con la plantilla de TEAL",async({page})=>{
  await page.goto("/proformas");
  await page.getByRole("button",{name:"Nueva proforma"}).click();
  const dialog=page.getByRole("dialog",{name:"Nueva proforma"});
  await dialog.getByLabel("Atención / cliente").fill("Cliente escrito al momento");
  await expect(dialog.getByLabel("RUC fijo")).toHaveAttribute("readonly","");
  await expect(dialog.getByLabel("Teléfono fijo")).toHaveAttribute("readonly","");
  await expect(dialog.getByLabel("Válida hasta")).toHaveCount(0);
  await dialog.getByLabel("Descripción 1").fill("Fabricación e instalación de baranda");
  await dialog.getByLabel("Precio 1").fill("480,00");
  await dialog.getByRole("button",{name:"Crear proforma"}).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button",{name:"Ver plantilla"}).first().click();
  const preview=page.getByRole("dialog",{name:"PRO-2026-001"});
  await expect(preview.getByRole("heading",{name:"TE&AL METALMECANICA"})).toBeVisible();
  await expect(preview.getByText("RUC: 1802271112001")).toBeVisible();
  await expect(preview.getByText("50% AL CONFIRMAR EL TRABAJO")).toBeVisible();
});

test("lee una factura y prepara una cuenta por pagar",async({page})=>{
  await page.route("**/api/receipts/read",route=>route.fulfill({json:{documentType:"invoice",issuer:"Aceros del Pacífico",date:"2026-08-02",amountCents:8750,reference:"FAC-882",description:"Compra de planchas",confidence:.94}}));
  await page.goto("/cuentas");
  await page.getByRole("button",{name:/Cuentas por pagar/}).click();
  await page.getByRole("button",{name:"Nueva cuenta"}).click();
  const dialog=page.getByRole("dialog",{name:"Nueva cuenta por pagar"});
  await dialog.getByLabel("Seleccionar comprobante para lectura automática").setInputFiles({name:"factura.jpg",mimeType:"image/jpeg",buffer:Buffer.from("imagen-demo")});
  await expect(dialog.getByLabel("Proveedor")).toHaveValue("Aceros del Pacífico");
  await expect(dialog.getByLabel("Valor (USD)")).toHaveValue("87,50");
  await dialog.getByLabel("Trabajo obligatorio").selectOption({index:1});
  await dialog.getByRole("button",{name:"Guardar cuenta por pagar"}).click();
  await expect(dialog).toBeHidden();
});

test("programa un cobro pendiente para un trabajo",async({page})=>{
  await page.goto("/cuentas");
  await page.getByRole("button",{name:"Nuevo cobro"}).click();
  const dialog=page.getByRole("dialog",{name:"Nuevo cobro pendiente"});
  await dialog.getByLabel("Trabajo obligatorio").selectOption({index:1});
  await dialog.getByLabel("Descripción").fill("Saldo contra entrega");
  await dialog.getByLabel("Valor (USD)").fill("250,00");
  await dialog.getByRole("button",{name:"Guardar cobro pendiente"}).click();
  await expect(dialog).toBeHidden();
});

test("al saldar una cuenta solicita fecha y forma de pago",async({page})=>{
  await page.goto("/cuentas");
  await page.getByRole("button",{name:"Registrar pago y saldar"}).first().click();
  const dialog=page.getByRole("dialog",{name:"Registrar pago"});
  await expect(dialog.getByText(/Se registrará un ingreso/)).toBeVisible();
  await dialog.getByRole("button",{name:"Confirmar pago"}).click();
  await expect(dialog).toBeHidden();
});
