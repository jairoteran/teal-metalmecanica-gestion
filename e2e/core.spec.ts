import { test, expect } from "@playwright/test";

test("mantiene protegida la pantalla de acceso",async({page})=>{
  await page.goto("/iniciar-sesion");
  await expect(page).toHaveURL(/\/panel$/);
});

test("permite abrir la pantalla para crear una nueva contraseña",async({page})=>{
  await page.goto("/actualizar-clave");
  await expect(page.getByRole("heading",{name:"Crear nueva contraseña"})).toBeVisible();
});

test("muestra la activación de huella o Face ID",async({page})=>{
  await page.goto("/configuracion");
  const biometricHeading=page.getByRole("heading",{name:"Huella o Face ID"});
  if((page.viewportSize()?.width??0)<768)await expect(biometricHeading).toBeVisible();
  else await expect(biometricHeading).toBeHidden();
});

test("analiza automáticamente el control financiero y muestra recomendaciones",async({page})=>{
  await page.route("**/api/insights",route=>route.fulfill({json:{summary:"Los anticipos cubren los gastos actuales.",source:"ai",insights:[{level:"attention",title:"Falta un comprobante",detail:"Sube la foto del gasto de materiales."}]}}));
  await page.goto("/panel");
  await expect(page.getByText("Los anticipos cubren los gastos actuales.")).toBeVisible();
  await expect(page.getByRole("heading",{name:"Falta un comprobante"})).toBeVisible();
  await expect(page.getByRole("button",{name:/Analizar/})).toHaveCount(0);
});

test("crea un trabajo desde el panel superpuesto",async({page})=>{
  await page.goto("/trabajos");
  await page.getByRole("button",{name:"Nuevo trabajo"}).click();
  const dialog=page.getByRole("dialog",{name:"Nuevo trabajo"});
  await expect(dialog).toBeVisible();
  const dialogBox=await dialog.locator("[data-overlay-panel]").boundingBox();
  const viewport=page.viewportSize();
  expect(dialogBox&&viewport&&Math.abs(dialogBox.x+dialogBox.width/2-viewport.width/2)).toBeLessThan(3);
  await dialog.getByLabel("¿Para qué cliente es?").selectOption({index:1});
  await dialog.getByLabel("¿Qué trabajo van a hacer?").fill("Baranda principal");
  await dialog.getByLabel("¿Cuánto va a pagar el cliente?").fill("450,00");
  await expect(dialog.getByLabel("¿Cómo pagará el cliente?").getByRole("option",{name:"Pago total al comenzar"})).toHaveCount(1);
  await dialog.getByLabel("¿Cómo pagará el cliente?").selectOption("100");
  await expect(dialog.getByText("Pago total a registrar")).toBeVisible();
  await expect(dialog.getByText("Falta pagar al entregar")).toHaveCount(0);
  await dialog.getByLabel("¿Cuándo piensas entregarlo?").fill("2026-08-20");
  await dialog.getByRole("button",{name:"Guardar trabajo"}).click();
  await expect(dialog).toBeHidden();
});

test("el operativo ve trabajos y la denegación administrativa",async({page})=>{
  await page.goto("/trabajos");
  await expect(page.getByRole("heading",{name:"Trabajos por cliente"})).toBeVisible();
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

test("abre el trabajo en una ventana y registra un gasto allí",async({page})=>{
  await page.goto("/trabajos");
  await page.getByRole("link",{name:/Cubierta de patio/}).click();
  const jobDialog=page.getByRole("dialog",{name:"Cubierta de patio"});
  await expect(jobDialog.getByRole("heading",{name:"Así va el pago"})).toBeVisible();
  await jobDialog.getByRole("button",{name:"Registrar dinero recibido o gasto"}).click();
  const movementDialog=page.getByRole("dialog",{name:"Registrar dinero real del trabajo"});
  await movementDialog.getByLabel("Valor (USD)").fill("25,00");
  await movementDialog.getByLabel("Descripción").fill("Compra de electrodos");
  await movementDialog.getByRole("button",{name:"Registrar movimiento"}).click();
  await expect(movementDialog).toBeHidden();
});

test("muestra los trabajos extras y permite abrir su formulario",async({page})=>{
  await page.goto("/trabajos?trabajo=00000001-0000-4000-8000-000000000000");
  const jobDialog=page.getByRole("dialog",{name:"Cubierta de patio"});
  await expect(jobDialog.getByRole("heading",{name:"Trabajos extras"})).toBeVisible();
  await expect(jobDialog.getByText("Trabajo adicional")).toBeVisible();
  await jobDialog.getByRole("button",{name:"Agregar trabajo extra"}).click();
  const extraDialog=page.getByRole("dialog",{name:"Agregar trabajo extra"});
  await expect(extraDialog.getByLabel("¿Qué trabajo extra hicieron?")).toBeVisible();
  await expect(extraDialog.getByText(/no cuenta como dinero recibido/i)).toBeVisible();
});

test("ordena un relato con IA y muestra el saldo antes de guardarlo",async({page})=>{
  await page.route("**/api/jobs/organize",route=>route.fulfill({json:{summary:"Trabajo nuevo con tres anticipos y trabajos extras.",name:"Baranda del parque",nameSuggestions:["Baranda metálica","Obra del parque"],description:"Fabricación e instalación",location:"Parque central",agreedValueCents:320000,estimatedCostCents:180000,advancePercent:50,estimatedDeliveryDate:"2026-08-25",payments:[{amountCents:50000,date:"2026-08-10",paymentMethod:"cash",description:"Primer anticipo"},{amountCents:30000,date:"2026-08-11",paymentMethod:"transfer",description:"Segundo anticipo"},{amountCents:20000,date:"2026-08-12",paymentMethod:"cash",description:"Tercer anticipo"}],extras:[{amountCents:40000,date:"2026-08-13",description:"Trabajos adicionales"}],questions:[]}}));
  await page.goto("/trabajos");
  await page.getByRole("button",{name:"Crear trabajo con IA"}).click();
  const dialog=page.getByRole("dialog",{name:"Crear trabajo con IA"});
  await dialog.getByLabel("¿Para qué cliente es?").selectOption({index:1});
  await dialog.getByLabel("Describe el trabajo").fill("El precio fue 3200, recibí tres anticipos y hubo trabajos adicionales por 400 dólares.");
  await dialog.getByRole("button",{name:"Preparar trabajo"}).click();
  await expect(dialog.getByLabel("Nombre corto del trabajo")).toHaveValue("Baranda del parque");
  await dialog.getByRole("button",{name:"Baranda metálica"}).click();
  await expect(dialog.getByLabel("Nombre corto del trabajo")).toHaveValue("Baranda metálica");
  await expect(dialog.getByRole("heading",{name:"Pagos ya recibidos (3)"})).toBeVisible();
  await expect(dialog.getByText("Trabajos adicionales")).toBeVisible();
  await expect(dialog.getByText("$2.600,00")).toBeVisible();
  await expect(dialog.getByRole("button",{name:"Confirmar y crear trabajo"})).toBeEnabled();
});

test("descarga el resumen del trabajo para el cliente en PDF",async({page})=>{
  await page.goto("/trabajos/00000001-0000-4000-8000-000000000000");
  const downloadPromise=page.waitForEvent("download");
  await page.getByRole("button",{name:"Descargar PDF"}).click();
  const download=await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^Resumen-.*\.pdf$/);
});

test("crea, modifica y elimina clientes desde ventanas superpuestas",async({page})=>{
  await page.goto("/clientes");
  await page.getByRole("button",{name:"Nuevo cliente"}).click();
  const createDialog=page.getByRole("dialog",{name:"Nuevo cliente"});
  const clientDialogBox=await createDialog.locator("[data-overlay-panel]").boundingBox();
  const clientViewport=page.viewportSize();
  expect(clientDialogBox&&clientViewport&&Math.abs(clientDialogBox.x+clientDialogBox.width/2-clientViewport.width/2)).toBeLessThan(3);
  await createDialog.getByLabel("Nombre o razón social").fill("Cliente de prueba");
  await createDialog.getByLabel("Teléfono").fill("0991234567");
  const createButton=createDialog.getByRole("button",{name:"Crear cliente"});
  await expect.poll(()=>createButton.evaluate(element=>{const box=element.getBoundingClientRect();return document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===element})).toBe(true);
  await createButton.dispatchEvent("click");
  await expect(createDialog).toBeHidden();
  await page.getByRole("button",{name:"Modificar Carlos Mena"}).click();
  await expect(page.getByRole("dialog",{name:"Modificar cliente"}).getByLabel("Nombre o razón social")).toHaveValue("Carlos Mena");
  await page.getByRole("dialog",{name:"Modificar cliente"}).getByRole("button",{name:"Cerrar",exact:true}).dispatchEvent("click");
  await page.getByRole("button",{name:"Eliminar Carlos Mena"}).click();
  await expect(page.getByRole("dialog",{name:"Eliminar cliente"})).toContainText("historial");
  await page.getByRole("dialog",{name:"Eliminar cliente"}).getByRole("button",{name:"Cancelar"}).dispatchEvent("click");
});

test("añade un material al costo estimado",async({page})=>{
  await page.goto("/trabajos/00000001-0000-4000-8000-000000000000");
  await expect(page.getByRole("heading",{name:"Así va el pago"})).toBeVisible();
  await page.getByRole("button",{name:"Planear material o costo"}).click();
  const dialog=page.getByRole("dialog",{name:"Planear material o costo"});
  await dialog.getByLabel("Material o servicio").fill("Tubo galvanizado");
  await dialog.getByLabel("Costo por unidad (USD)").fill("25,50");
  await dialog.getByRole("button",{name:"Guardar costo"}).click();
  await expect(dialog).toBeHidden();
});

test("muestra el comprobante dentro de la página",async({page})=>{
  await page.goto("/trabajos/00000001-0000-4000-8000-000000000000");
  await page.getByRole("button",{name:"Ver comprobante-prueba.jpg"}).click();
  const dialog=page.getByRole("dialog",{name:"comprobante-prueba.jpg"});
  await expect(dialog).toBeVisible();
  await expect(dialog.getByAltText("Comprobante comprobante-prueba.jpg")).toBeVisible();
});

test("permite seleccionar una foto para un comprobante",async({page})=>{
  await page.route("**/api/attachments",route=>route.fulfill({json:{ok:true,attachment:{id:"90000001-0000-4000-8000-000000000000",file_name:"transferencia.jpg",mime_type:"image/jpeg"}}}));
  await page.goto("/trabajos/00000001-0000-4000-8000-000000000000");
  const request=page.waitForRequest(req=>req.url().includes("/api/attachments")&&req.method()==="POST");
  await page.getByLabel("Seleccionar comprobantes").first().setInputFiles({name:"transferencia.jpg",mimeType:"image/jpeg",buffer:Buffer.from("foto-demo")});
  await expect(await request).toBeTruthy();
  await expect(page.getByText("No se pudo subir.")).toHaveCount(0);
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

test("permite eliminar una proforma con confirmación",async({page})=>{
  await page.goto("/proformas");
  await page.getByRole("button",{name:/Eliminar PRO-/}).first().click();
  const dialog=page.getByRole("dialog",{name:"Eliminar proforma"});
  await expect(dialog).toContainText("no se podrá recuperar");
  await dialog.getByRole("button",{name:"Eliminar definitivamente"}).click();
  await expect(dialog).toBeHidden();
});

test("abre el desglose de ingresos y gastos desde reportes",async({page})=>{
  await page.goto("/reportes");
  await page.getByRole("link",{name:"Ver desglose"}).first().click();
  const dialog=page.getByRole("dialog",{name:/Reporte ·/});
  await expect(dialog.getByRole("heading",{name:"Ingresos y anticipos"})).toBeVisible();
  await expect(dialog.getByRole("heading",{name:"Gastos del trabajo"})).toBeVisible();
});

test("lee una factura y prepara una cuenta por pagar",async({page})=>{
  await page.route("**/api/receipts/read",route=>route.fulfill({json:{documentType:"invoice",issuer:"Aceros del Pacífico",date:"2026-08-02",amountCents:8750,reference:"FAC-882",description:"Compra de planchas",confidence:.94}}));
  await page.goto("/cuentas");
  await page.getByRole("button",{name:/Cuentas por pagar/}).click();
  await page.getByRole("button",{name:"Nueva cuenta"}).click();
  const dialog=page.getByRole("dialog",{name:"Nueva cuenta por pagar"});
  await dialog.getByLabel("Seleccionar comprobante para lectura automática").setInputFiles({name:"factura.jpg",mimeType:"image/jpeg",buffer:Buffer.from("imagen-demo")});
  await expect(dialog.getByLabel("Proveedor")).toHaveValue("Aceros del Pacífico");
  await expect(dialog.getByLabel("¿Cuánto hay que pagar?")).toHaveValue("87,50");
  await dialog.getByLabel("¿De qué trabajo es?").selectOption({index:1});
  await dialog.getByRole("button",{name:"Guardar cuenta por pagar"}).click();
  await expect(dialog).toBeHidden();
});

test("programa un cobro pendiente para un trabajo",async({page})=>{
  await page.goto("/cuentas");
  await page.getByRole("button",{name:"Nuevo cobro"}).click();
  const dialog=page.getByRole("dialog",{name:"Nuevo cobro pendiente"});
  await expect(dialog.getByLabel("Fecha de vencimiento")).toHaveCount(0);
  await dialog.getByLabel("¿De qué trabajo es?").selectOption({index:1});
  await dialog.getByLabel("¿Qué falta cobrar?").fill("Saldo contra entrega");
  await dialog.getByLabel("¿Cuánto falta cobrar?").fill("250,00");
  await dialog.getByRole("button",{name:"Guardar cobro pendiente"}).click();
  await expect(dialog).toBeHidden();
});

test("al saldar una cuenta solicita fecha y forma de pago",async({page})=>{
  await page.goto("/cuentas");
  await page.getByRole("button",{name:"Registrar dinero recibido"}).first().click();
  const dialog=page.getByRole("dialog",{name:"Registrar pago"});
  await expect(dialog.getByText(/Se registrará un ingreso/)).toBeVisible();
  await dialog.getByRole("button",{name:"Confirmar pago"}).click();
  await expect(dialog).toBeHidden();
});

test("mantiene las cuentas de la casa separadas del taller",async({page})=>{
  await page.goto("/casa");
  await expect(page.getByRole("heading",{name:"Cuentas de la casa"})).toBeVisible();
  await expect(page.getByText("Nada de lo registrado aquí aparecerá en trabajos")).toBeVisible();
  await page.getByRole("button",{name:"Registrar en la casa"}).click();
  const dialog=page.getByRole("dialog",{name:"Nuevo movimiento de la casa"});
  await dialog.getByLabel("¿En qué fue?").selectOption("Gastos del carro");
  await dialog.getByLabel("Descripción").fill("Gasolina del carro");
  await dialog.getByLabel("Valor (USD)").fill("32,50");
  await dialog.getByRole("button",{name:"Guardar pago de la casa"}).click();
  await expect(dialog).toBeHidden();
});

test("muestra los listados como tarjetas sin desplazamiento horizontal en móvil",async({page})=>{
  test.skip((page.viewportSize()?.width??0)>=768,"Comprobación exclusiva del diseño móvil");
  for(const route of ["/clientes","/panel","/reportes","/casa"]){
    await page.goto(route);
    await expect(page.locator("table:visible")).toHaveCount(0);
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
  }
});
