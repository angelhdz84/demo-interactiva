// Genera tutorial.manifest.json desde una especificación compacta.
// Las credenciales solo aparecen como nombres de variables de entorno.
import fs from "node:fs";
import path from "node:path";

const aquí = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:\/)/, "$1"));
const salida = path.join(aquí, "tutorial.manifest.json");

const paso = (id, action, o) => ({ id, action, say: o.say, hint: o.hint ?? "", ...o });
const espera = (testid) => ({ testid });
const foco = (id, testid, say, hint) =>
  paso(id, "focus", {
    say,
    hint,
    highlight: [{ target: { testid }, label: testid }],
    expect: espera(testid)
  });

const T = (task) => ({
  ...task,
  media: `media/${task.id}/`,
  steps: task.steps.map((s, i) => {
    const { image, ...resto } = s;
    return { ...resto, image: `${String(i + 1).padStart(2, "0")}-${s.action}.png` };
  })
});

const tareas = [
  T({
    id: "acceso-contador",
    title: "Entrar como contador",
    goal: "Acceder al ERP con usuario y contraseña",
    role: "Contador",
    start_route: "/login",
    steps: [
      paso("01-abrir", "goto", {
        route: "/login",
        say: "Abre la pantalla de acceso. Aquí empieza todo el recorrido por el ERP.",
        hint: "Formulario de usuario y contraseña.",
        expect: espera("login-email")
      }),
      paso("02-usuario", "type", {
        target: { testid: "login-email" },
        value_env: "DEMO_CONTADOR_USER",
        secret: true,
        say: "Escribe tu correo. El sistema reconoce el rol al entrar.",
        hint: "Campo Usuario o correo.",
        expect: espera("login-email")
      }),
      paso("03-clave", "type", {
        target: { testid: "login-password" },
        value_env: "DEMO_CONTADOR_PASS",
        secret: true,
        say: "Completa la contraseña. Los puntos protegen lo que escribes.",
        hint: "Campo Contraseña.",
        expect: espera("login-password")
      }),
      paso("04-entrar", "click", {
        target: { testid: "login-submit" },
        say: "Pulsa Entrar. El ERP lleva a cada persona a su pantalla inicial.",
        hint: "Botón Entrar.",
        expect: espera("sidebar-tienda")
      })
    ]
  }),
  T({
    id: "acceso-cajero",
    title: "Entrar como cajero",
    goal: "Conocer el acceso por PIN y entrar al punto de venta",
    role: "Cajero",
    start_route: "/login",
    steps: [
      paso("01-abrir", "goto", {
        route: "/login",
        say: "Abre el acceso. El cajero puede entrar con PIN de tienda o con su correo.",
        hint: "Pantalla de acceso.",
        expect: espera("login-email")
      }),
      paso("02-modo-pin", "click", {
        target: { testid: "login-mode-pin" },
        say: "Mira Entrar con PIN de tienda. Aparece el selector de tienda y el teclado en pantalla.",
        hint: "Botón bajo el formulario.",
        expect: espera("login-tienda")
      }),
      foco("03-tienda", "login-tienda", "El PIN pertenece a una tienda concreta. Primero eliges la tienda.", "Lista Tienda."),
      foco("04-teclado", "login-pin", "El teclado evita escribir el PIN en un teclado compartido.", "Teclado numérico."),
      paso("05-volver", "click", {
        target: { testid: "login-mode-clave" },
        say: "Vuelve a Entrar con usuario y clave para continuar con la cuenta demo.",
        hint: "Enlace bajo el teclado.",
        expect: espera("login-email")
      }),
      paso("06-usuario", "type", {
        target: { testid: "login-email" },
        value_env: "DEMO_CAJERO_USER",
        secret: true,
        say: "Escribe tu correo de cajero.",
        hint: "Campo Usuario o correo.",
        expect: espera("login-email")
      }),
      paso("07-clave", "type", {
        target: { testid: "login-password" },
        value_env: "DEMO_CAJERO_PASS",
        secret: true,
        say: "Completa tu contraseña.",
        hint: "Campo Contraseña.",
        expect: espera("login-password")
      }),
      paso("08-entrar", "click", {
        target: { testid: "login-submit" },
        say: "Pulsa Entrar. El cajero llega directo al punto de venta.",
        hint: "Botón Entrar.",
        expect: espera("pos")
      })
    ]
  }),
  T({
    id: "panel-negocio",
    title: "Leer el panel del negocio",
    goal: "Revisar indicadores, monedas y actividad reciente",
    role: "Contador",
    account: "contador",
    start_route: "/dashboard",
    steps: [
      paso("01-abrir", "goto", {
        route: "/dashboard",
        say: "El Panel del negocio reúne el estado del día en una sola pantalla.",
        hint: "Pantalla inicial de Contador y Administrador.",
        expect: espera("panel")
      }),
      foco("02-accesos", "accesos", "Los accesos rápidos llevan a las tareas más frecuentes.", "Zona de accesos."),
      foco("03-monedas", "monedas", "El desglose separa CUP, Zelle, USD y EUR sin mezclarlos.", "Tarjeta de monedas."),
      foco("04-actividad", "actividad", "La actividad reciente deja rastro de lo que pasó en el negocio.", "Zona inferior del panel.")
    ]
  }),
  T({
    id: "inventario-consulta",
    title: "Consultar el inventario",
    goal: "Buscar un modelo y revisar su existencia",
    role: "Contador",
    account: "contador",
    start_route: "/inventario",
    steps: [
      paso("01-abrir", "goto", {
        route: "/inventario",
        say: "Abre el inventario para ver existencias por tienda y familia.",
        hint: "Pantalla Inventario.",
        expect: espera("inventario")
      }),
      paso("02-buscar", "type", {
        target: { testid: "filtro-busqueda" },
        value: "Zapatilla",
        wait_for: "tabla-inventario",
        say: "Escribe Zapatilla. La tabla se filtra mientras escribes.",
        hint: "Campo Buscar.",
        expect: espera("tabla-inventario")
      }),
      foco("03-tabla", "tabla-inventario", "Cada fila muestra el modelo, la talla y las unidades disponibles.", "Tabla de resultados."),
      paso("04-exportar", "click", {
        target: { testid: "exportar" },
        say: "Pulsa Exportar para llevar la misma tabla a Excel.",
        hint: "Botón Exportar.",
        expect: espera("inventario")
      })
    ]
  }),
  T({
    id: "pos-venta-cup",
    title: "Cobrar una venta en CUP",
    goal: "Agregar un producto y cobrarlo en efectivo CUP",
    role: "Cajero",
    account: "cajero",
    start_route: "/pos",
    steps: [
      paso("01-abrir", "goto", {
        route: "/pos",
        say: "Abre el punto de venta. El catálogo queda a la izquierda y el ticket a la derecha.",
        hint: "Pantalla Punto de venta.",
        expect: espera("pos")
      }),
      paso("02-buscar", "type", {
        target: { testid: "buscador" },
        value: "Plantilla",
        wait_for: "add-PLANT-A02",
        say: "Busca Plantilla Gel para encontrar el producto sin recorrer el catálogo.",
        hint: "Campo Buscar del POS.",
        expect: espera("add-PLANT-A02")
      }),
      paso("03-agregar", "click", {
        target: { testid: "add-PLANT-A02" },
        say: "Pulsa Agregar. El producto entra al ticket y el total se actualiza al instante.",
        hint: "Botón Agregar de la ficha.",
        expect: espera("total")
      }),
      paso("04-cobrar", "click", {
        target: { testid: "cobrar" },
        say: "Pulsa Cobrar. Se abre el panel de pagos con el total de la venta.",
        hint: "Botón Cobrar del ticket.",
        expect: espera("add-cup")
      }),
      paso("05-anadir-pago", "click", {
        target: { testid: "add-cup" },
        say: "Añade un pago en Efectivo CUP.",
        hint: "Botón Añadir Efectivo CUP.",
        expect: espera("pago-0")
      }),
      paso("06-monto", "type", {
        target: { testid: "pago-0" },
        value: "1200",
        say: "Escribe 1200, el importe exacto del producto. El sistema calcula el cambio.",
        hint: "Campo Efectivo CUP.",
        expect: espera("pago-0")
      }),
      paso("07-confirmar-pago", "press", {
        target: { testid: "pago-0" },
        value: "Tab",
        say: "Confirma el monto con Tab. El botón Confirmar venta queda habilitado.",
        hint: "Mismo campo de pago.",
        expect: espera("confirmar-venta")
      }),
      paso("08-confirmar", "click", {
        target: { testid: "confirmar-venta" },
        say: "Pulsa Confirmar venta. Ya puedes imprimir el comprobante.",
        hint: "Botón Confirmar venta.",
        expect: espera("comprobante-pos")
      })
    ]
  }),
  T({
    id: "pos-pago-mixto",
    title: "Cobrar con pagos mixtos",
    goal: "Combinar efectivo CUP y USD en una misma venta",
    role: "Cajero",
    account: "cajero",
    start_route: "/pos",
    steps: [
      paso("01-abrir", "goto", {
        route: "/pos",
        say: "Abre el punto de venta para preparar otra venta.",
        hint: "Pantalla Punto de venta.",
        expect: espera("pos")
      }),
      paso("02-buscar", "type", {
        target: { testid: "buscador" },
        value: "Plantilla",
        wait_for: "add-PLANT-A02",
        say: "Busca Plantilla Gel. El mismo producto sirve para mostrar el cobro mixto.",
        hint: "Campo Buscar del POS.",
        expect: espera("add-PLANT-A02")
      }),
      paso("03-agregar", "click", {
        target: { testid: "add-PLANT-A02" },
        say: "Pulsa Agregar para poner el producto en el ticket.",
        hint: "Botón Agregar de la ficha.",
        expect: espera("total")
      }),
      paso("04-cobrar", "click", {
        target: { testid: "cobrar" },
        say: "Pulsa Cobrar. El panel de pagos admite varias monedas a la vez.",
        hint: "Botón Cobrar del ticket.",
        expect: espera("add-cup")
      }),
      paso("05-cup", "click", {
        target: { testid: "add-cup" },
        say: "Añade Efectivo CUP y escribe 560.",
        hint: "Botón Añadir Efectivo CUP.",
        expect: espera("pago-0")
      }),
      paso("06-monto-cup", "type", {
        target: { testid: "pago-0" },
        value: "560",
        say: "Escribe 560 CUP. Falta el resto del total.",
        hint: "Primer campo de pago.",
        expect: espera("pago-0")
      }),
      paso("07-usd", "click", {
        target: { testid: "add-usd" },
        say: "Añade Efectivo USD. La tasa del día convierte el monto a CUP.",
        hint: "Botón Añadir Dólar.",
        expect: espera("pago-2")
      }),
      paso("08-monto-usd", "type", {
        target: { testid: "pago-2" },
        value: "2",
        say: "Escribe 2 USD en su campo. Con la tasa de 320, completa los 1200 CUP.",
        hint: "Campo de pago en USD.",
        expect: espera("pago-2")
      }),
      paso("09-confirmar-pago", "press", {
        target: { testid: "pago-2" },
        value: "Tab",
        say: "Confirma con Tab. El sistema suma ambos pagos y habilita la venta.",
        hint: "Campo de pago en USD.",
        expect: espera("confirmar-venta")
      }),
      paso("10-confirmar", "click", {
        target: { testid: "confirmar-venta" },
        say: "Pulsa Confirmar venta. La venta mixta queda registrada.",
        hint: "Botón Confirmar venta.",
        expect: espera("comprobante-pos")
      })
    ]
  }),
  T({
    id: "recepcion-boleta",
    title: "Preparar una boleta de contingencia",
    goal: "Registrar los datos de una boleta escrita en papel",
    role: "Cajero",
    account: "cajero",
    start_route: "/recepcion-gestor",
    steps: [
      paso("01-abrir", "goto", {
        route: "/recepcion-gestor",
        say: "Abre Recepción de Gestor. Aquí se cargan las ventas anotadas en papel.",
        hint: "Pantalla Recepción de Gestor.",
        expect: espera("recepcion-gestor")
      }),
      paso("02-folio", "type", {
        target: { testid: "folio" },
        value: "B-77",
        say: "Escribe el folio de la boleta para encontrarla después.",
        hint: "Campo Folio de la boleta.",
        expect: espera("folio")
      }),
      paso("03-firma", "type", {
        target: { testid: "firma" },
        value: "Ernesto",
        say: "Escribe quién recibió el efectivo. El dato queda en la auditoría.",
        hint: "Campo Firma en el papel.",
        expect: espera("firma")
      }),
      paso("04-linea", "click", {
        target: { testid: "agregar-linea" },
        say: "Pulsa Otra línea para anotar los productos de la boleta.",
        hint: "Botón Otra línea.",
        expect: espera("linea-boleta")
      }),
      foco("05-revisar", "total-boleta", "Revisa el total antes de cargar la boleta al sistema.", "Total de la boleta.")
    ]
  }),
  T({
    id: "cierre-turno",
    title: "Cerrar el turno y cuadrar la caja",
    goal: "Explicar un descuadre y cerrar la caja con auditoría",
    role: "Cajero",
    account: "cajero",
    start_route: "/turno/cierre",
    steps: [
      paso("01-abrir", "goto", {
        route: "/turno/cierre",
        say: "Abre el cierre de caja. Aquí se cuadra el efectivo contado.",
        hint: "Pantalla Cerrar turno.",
        expect: espera("arqueo")
      }),
      foco("02-esperado", "a-entregar", "Este es el efectivo que debería haber en el cajón.", "Bloque de resultado."),
      paso("03-contado", "type", {
        target: { testid: "contado" },
        value: "0",
        wait_for: 700,
        say: "Escribe el efectivo contado. Para la demo dejamos cero y aparece el descuadre.",
        hint: "Campo Efectivo contado (CUP).",
        expect: espera("diferencia")
      }),
      paso("04-motivo", "type", {
        target: { testid: "motivo" },
        value: "Descuadre de prueba en la demo",
        wait_for: 700,
        say: "Explica el descuadre. El motivo es obligatorio y queda registrado.",
        hint: "Campo Motivo del descuadre.",
        expect: espera("motivo")
      }),
      paso("05-revisar", "click", {
        target: { testid: "confirmar-cierre" },
        say: "Pulsa Confirmar cierre. Aparece el aviso final antes de bloquear la caja.",
        hint: "Botón Confirmar cierre.",
        expect: { text: "El turno se bloqueará" }
      }),
      paso("06-cerrar", "click", {
        target: { testid: "cerrar-turno" },
        say: "Confirma el cierre. Se genera el ticket y la sesión del cajero termina.",
        hint: "Botón Sí, cerrar turno.",
        expect: { url: "/ticket" }
      })
    ]
  }),
  T({
    id: "ventas-historial",
    title: "Revisar el historial de ventas",
    goal: "Consultar ventas, comprobantes y exportación",
    role: "Administrador",
    account: "admin",
    start_route: "/ventas",
    steps: [
      paso("01-abrir", "goto", {
        route: "/ventas",
        say: "Abre el historial de ventas. Cada folio abre su comprobante.",
        hint: "Pantalla Ventas.",
        expect: espera("ventas")
      }),
      foco("02-tabla", "tabla-ventas", "La tabla reúne folio, tienda, importe y estado de cada venta.", "Tabla de ventas."),
      foco("03-exportar", "exportar", "El botón Exportar baja la misma tabla filtrada a Excel.", "Botón Exportar."),
      paso("04-exportar", "click", {
        target: { testid: "exportar" },
        say: "Pulsa Exportar. La descarga respeta los filtros que veías en pantalla.",
        hint: "Botón Exportar.",
        expect: espera("ventas")
      })
    ]
  }),
  T({
    id: "gastos-consulta",
    title: "Consultar los gastos",
    goal: "Revisar gastos por tienda y categoría",
    role: "Contador",
    account: "contador",
    start_route: "/gastos",
    steps: [
      paso("01-abrir", "goto", {
        route: "/gastos",
        say: "Abre la lista de gastos. Los filtros por fecha, tienda y categoría están arriba.",
        hint: "Pantalla Gastos.",
        expect: espera("gastos")
      }),
      foco("02-tabla", "tabla-gastos", "Cada gasto muestra su categoría, centro de costo e importe.", "Tabla de gastos."),
      foco("03-total", "total-gastos", "El total resume lo registrado en el periodo consultado.", "Total de gastos."),
      paso("04-exportar", "click", {
        target: { testid: "exportar" },
        say: "Pulsa Exportar para trabajar los gastos en Excel.",
        hint: "Botón Exportar.",
        expect: espera("gastos")
      })
    ]
  }),
  T({
    id: "rrhh-nomina",
    title: "Revisar la nómina",
    goal: "Consultar el cálculo de nómina y exportarlo",
    role: "Contador",
    account: "contador",
    start_route: "/rrhh",
    steps: [
      paso("01-abrir", "goto", {
        route: "/rrhh",
        say: "Abre RRHH y nómina. La regla aplica el 2 % de ventas netas con tope.",
        hint: "Pantalla RRHH.",
        expect: espera("rrhh")
      }),
      paso("02-vista", "click", {
        target: { testid: "vista-nomina" },
        say: "Cambia a la vista de nómina para ver el cálculo por periodo.",
        hint: "Pestaña Nómina.",
        expect: espera("tabla-nomina")
      }),
      foco("03-total", "total-nomina", "El total de nómina se calcula con la regla vigente de cada tienda.", "Total de nómina."),
      paso("04-exportar", "click", {
        target: { testid: "exportar" },
        say: "Pulsa Exportar para entregar la nómina del periodo.",
        hint: "Botón Exportar.",
        expect: espera("rrhh")
      })
    ]
  }),
  T({
    id: "reportes-financieros",
    title: "Leer los reportes financieros",
    goal: "Alternar entre resultados y flujo, y descargar el informe",
    role: "Contador",
    account: "contador",
    start_route: "/reportes",
    steps: [
      paso("01-abrir", "goto", {
        route: "/reportes",
        say: "Abre Reportes. Los filtros de fecha y tienda se aplican a las dos vistas.",
        hint: "Pantalla Reportes.",
        expect: espera("reportes")
      }),
      paso("02-flujo", "click", {
        target: { testid: "pestana-flujo" },
        say: "Mira el flujo de efectivo: entradas, salidas y saldo del periodo.",
        hint: "Pestaña Flujo.",
        expect: espera("tabla-flujo")
      }),
      paso("03-resultados", "click", {
        target: { testid: "pestana-resultados" },
        say: "Vuelve a Resultados para ver el detalle por concepto.",
        hint: "Pestaña Resultados.",
        expect: espera("tabla-resultados")
      }),
      foco("04-excel", "exportar-excel", "Puedes bajar la tabla a Excel con un solo clic.", "Botón Exportar Excel."),
      paso("05-pdf", "click", {
        target: { testid: "exportar-pdf" },
        say: "Pulsa Exportar PDF para compartir el informe.",
        hint: "Botón Exportar PDF.",
        expect: espera("reportes")
      })
    ]
  }),
  T({
    id: "clientes-ficha",
    title: "Consultar los clientes",
    goal: "Ver la ficha de cliente y su historial de compras",
    role: "Contador",
    account: "contador",
    start_route: "/clientes",
    steps: [
      paso("01-abrir", "goto", {
        route: "/clientes",
        say: "Abre Clientes. Cada ficha guarda contacto, talla habitual y compras.",
        hint: "Pantalla Clientes.",
        expect: espera("clientes")
      }),
      foco("02-lista", "lista-clientes", "La lista se filtra por nombre, teléfono o correo.", "Lista de clientes."),
      paso("03-abrir", "click", {
        target: { testid: "tarjeta-cliente-1" },
        say: "Abre la ficha de un cliente con compras. El panel lateral guarda su historial.",
        hint: "Primera tarjeta de la lista.",
        expect: espera("drawer-cliente")
      }),
      foco("04-compras", "tabla-compras", "El historial de compras ayuda a entender la talla habitual.", "Tabla de compras."),
      foco("05-nuevo", "nuevo-cliente", "Puedes abrir el formulario para dar de alta a otra persona.", "Botón Nuevo cliente.")
    ]
  }),
  T({
    id: "configuracion-tasas",
    title: "Revisar tasas y reglas de nómina",
    goal: "Comprobar tasas del día y reglas configuradas por tienda",
    role: "Administrador",
    account: "admin",
    start_route: "/configuracion",
    steps: [
      paso("01-abrir", "goto", {
        route: "/configuracion",
        say: "Abre Configuración. Aquí viven tiendas, monedas, tasas y reglas.",
        hint: "Pantalla Configuración.",
        expect: espera("configuracion")
      }),
      paso("02-tasas", "click", {
        target: { testid: "seccion-tasas" },
        say: "Entra a Tasas de cambio. Cada moneda tiene su tasa del día.",
        hint: "Sección Tasas de cambio.",
        expect: espera("tabla-tasas")
      }),
      foco("03-tabla", "tabla-tasas", "La tabla muestra CUP, Zelle, USD y EUR en ese orden.", "Tabla de tasas."),
      paso("04-nomina", "click", {
        target: { testid: "seccion-nomina" },
        say: "Ahora abre Reglas de nómina. Puedes activar o desactivar la regla por tienda.",
        hint: "Sección Reglas de nómina.",
        expect: espera("reglas-tiendas")
      }),
      foco("05-reglas", "reglas-tiendas", "El porcentaje y el tope se aplican solo donde la regla está activa.", "Reglas por tienda.")
    ]
  }),
  T({
    id: "catalogo-producto",
    title: "Conocer el alta de producto",
    goal: "Recorrer el formulario de producto con precios por tienda",
    role: "Administrador",
    account: "admin",
    start_route: "/productos/crear",
    steps: [
      paso("01-abrir", "goto", {
        route: "/productos/crear",
        say: "Abre el formulario de producto. Un mismo producto puede tener varias tallas.",
        hint: "Formulario Nuevo producto.",
        expect: espera("formulario-producto")
      }),
      foco("02-nombre", "producto-nombre", "Empieza por el nombre que verá la clienta en el POS.", "Campo Nombre."),
      foco("03-variantes", "variantes", "Cada variante lleva SKU, color, talla, precio y stock inicial.", "Zona de variantes."),
      foco("04-guardar", "guardar-producto", "Al guardar, el producto queda disponible según los precios por tienda.", "Botón Guardar producto.")
    ]
  }),
  T({
    id: "importar-productos",
    title: "Importar productos desde Excel",
    goal: "Descargar la plantilla viva y preparar la carga",
    role: "Administrador",
    account: "admin",
    start_route: "/inventario/importar",
    steps: [
      paso("01-abrir", "goto", {
        route: "/inventario/importar",
        say: "Abre la importación. La plantilla incluye tiendas, familias y colores actuales.",
        hint: "Pantalla Importar productos.",
        expect: espera("importar")
      }),
      foco("02-plantilla", "descargar-plantilla", "Descarga la plantilla viva: ya trae tiendas, familias y colores del catálogo.", "Botón Descargar plantilla."),
      foco("03-archivo", "importar-archivo", "Carga el Excel cumplimentado. Las fotos se añaden en un campo aparte.", "Campo Archivo Excel."),
      foco("04-analizar", "analizar-importacion", "Analiza antes de guardar: la vista previa señala cada fila y su motivo.", "Botón Analizar.")
    ]
  }),
  T({
    id: "produccion-lotes",
    title: "Seguir los lotes de producción",
    goal: "Consultar lotes y su ficha de costo",
    role: "Administrador",
    account: "admin",
    start_route: "/produccion",
    steps: [
      paso("01-abrir", "goto", {
        route: "/produccion",
        say: "Abre Producción. Cada lote avanza por etapas hasta quedar listo.",
        hint: "Pantalla Producción.",
        expect: espera("lotes")
      }),
      foco("02-lotes", "fila-lote", "La lista muestra los lotes con su estado y fecha de entrega.", "Filas de lotes."),
      paso("03-avanzar", "click", {
        target: { testid: "avanzar-lote" },
        say: "Avanza el lote de Corte a Costura. Cada etapa queda registrada.",
        hint: "Botón A costura del primer lote.",
        expect: espera("avanzar-lote")
      }),
      paso("04-ficha", "click", {
        target: { testid: "avanzar-lote" },
        say: "Vuelve a pulsar Avanzar en Costura para abrir la ficha de costo.",
        hint: "Botón Terminar del mismo lote.",
        expect: espera("ficha-costo")
      }),
      foco("05-nuevo", "nuevo-lote", "Puedes crear otro lote desde este botón.", "Botón Nuevo lote.")
    ]
  }),
  T({
    id: "compras-proveedores",
    title: "Consultar proveedores y órdenes",
    goal: "Alternar entre proveedores y órdenes de compra",
    role: "Contador",
    account: "contador",
    start_route: "/compras",
    steps: [
      paso("01-abrir", "goto", {
        route: "/compras",
        say: "Abre Compras. Aquí se organizan proveedores y órdenes.",
        hint: "Pantalla Compras.",
        expect: espera("panel")
      }),
      paso("02-proveedores", "click", {
        target: { testid: "pestana-proveedores" },
        say: "Mira la pestaña Proveedores. Cada proveedor mantiene su historial.",
        hint: "Pestaña Proveedores.",
        expect: espera("fila-proveedor")
      }),
      foco("03-fila", "fila-proveedor", "La fila muestra los datos de contacto del proveedor.", "Lista de proveedores."),
      paso("04-ordenes", "click", {
        target: { testid: "pestana-ordenes" },
        say: "Cambia a Órdenes para ver las compras pendientes y recibidas.",
        hint: "Pestaña Órdenes.",
        expect: espera("fila-orden")
      })
    ]
  })
];

const manifest = {
  contract: 1,
  app: {
    name: "JSM Oriente",
    base_url: "http://127.0.0.1:8080",
    viewport: { width: 1280, height: 720 },
    locale: "es-CU",
    theme: "light",
    subtitle: "Tutorial interactivo · Demo"
  },
  run: {
    start: "Iniciar ERP.bat",
    stop: "detener los procesos nginx, php-cgi y mysqld del paquete portable",
    healthcheck: "/login",
    notes: "ERP portable en F:\\REPOSITORIOS GitHUB\\Jimena\\output\\erp-portable. Requiere MySQL, PHP-CGI y Nginx del paquete. Credenciales solo por variables de entorno."
  },
  demo: {
    dataset: "jimena-demo-v1",
    reset: "php artisan migrate:fresh --seed --force --no-interaction",
    frozen_date: "2026-11-28",
    mode_param: "?demo=1"
  },
  auth: {
    route: "/login",
    login: {
      user: { testid: "login-email" },
      pass: { testid: "login-password" },
      submit: { testid: "login-submit" }
    },
    success: { testid: "sidebar-tienda" }
  },
  accounts: [
    { id: "contador", role: "Contador", user_env: "DEMO_CONTADOR_USER", pass_env: "DEMO_CONTADOR_PASS" },
    { id: "cajero", role: "Cajero", user_env: "DEMO_CAJERO_USER", pass_env: "DEMO_CAJERO_PASS" },
    { id: "admin", role: "Administrador", user_env: "DEMO_ADMIN_USER", pass_env: "DEMO_ADMIN_PASS" }
  ],
  tasks: tareas
};

fs.writeFileSync(salida, JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log(`manifest: ${salida} · ${tareas.length} tareas · ${tareas.reduce((n, t) => n + t.steps.length, 0)} pasos`);
