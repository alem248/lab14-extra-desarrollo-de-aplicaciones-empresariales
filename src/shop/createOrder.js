// TODO (parte 4): la lógica del SERVIDOR al recibir un pedido (en el curso sería la vista de Django REST Framework).
//
//   payload  { customer, lines, payment, total? }   `total` es el que calculó el navegador: NO se usa
//   catalog  el catálogo del servidor
//
// 1. Valida el pedido COMPLETO con validateOrder. Si hay errores, lanza un Error("Pedido inválido") con una propiedad
//    `errors` (el arreglo de validateOrder): Object.assign(new Error("Pedido inválido"), { errors }).
// 2. Calcula subtotal, envío y total con orderTotal y el catálogo.
// 3. Devuelve el pedido creado: { id, status: "creado", customer, payment, lines, subtotal, shipping, total }
//    - id con la forma "PED-0001", "PED-0002"... (un contador del módulo)
//    - lines: [{ productId, name, qty, unitPrice }] con el nombre y el precio del CATÁLOGO (el precio de ese momento)
//
// Es una función async: devuelve una promesa. Pista: src/test/createOrder.test.js.
export async function createOrder(payload, catalog) {
  const errors = validateOrder(payload, catalog);
  if (errors.length) {
    throw Object.assign(new Error("Pedido inválido"), { errors });
  }

  const totals = orderTotal(payload.lines, catalog);
  const lines = payload.lines.map((line) => {
    const product = catalog.find((item) => item.id === line.productId);
    return {
      productId: product.id,
      name: product.name,
      qty: line.qty,
      unitPrice: product.price,
    };
  });

  return {
    id: `PED-${String(nextOrderNumber++).padStart(4, "0")}`,
    status: "creado",
    customer: { ...payload.customer },
    payment: { ...payload.payment },
    lines,
    ...totals,
  };
}
import { orderTotal } from "./orderTotal.js";
import { validateOrder } from "./validateOrder.js";

let nextOrderNumber = 1;

