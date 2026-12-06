# Lab #14 extra: checkout de tienda revisado por pruebas

**Alumno:** Completar con nombre y apellido  
**Curso:** Desarrollo de Aplicaciones Empresariales, periodo 2026-2  
**Repositorio del laboratorio:** `Hellscythe25/dae-s14-tienda-revisada-por-pruebas`  
**Repositorio de entrega:** `alem248/lab14-extra-desarrollo-de-aplicaciones-empresariales`

## Alcance y entorno

El laboratorio proporcionado es una aplicación React/Vite con un servidor simulado en JavaScript. No contiene un backend Django; por ello, las reglas se implementaron en `src/shop/` y la equivalencia para un servidor real de Django se explica al final. Node `v24.20.0` cumple el mínimo `20.19`. Se instalaron las dependencias declaradas con `npm install`.

## Línea base y resultado

| Comprobación | Antes | Después |
|---|---:|---:|
| Pruebas del equipo | 18 pasan, 80 fallan | 98 pasan, 0 fallan |
| Pruebas IA | 71 pasan, 27 fallan | 98 pasan, 0 fallan |
| Compuerta del equipo | — | `aceptar`, código 0; 4/4 pedidos |
| Compuerta IA | `rechazar`, código 1; 1/4 pedidos | `aceptar`, código 0; 4/4 pedidos |
| Build Vite | — | correcto |

La compuerta IA inicial fallaba por crear pedidos con correo inválido y cantidades no válidas, y por aceptar el precio de un céntimo que enviaba el navegador en lugar del precio de catálogo de S/ 599.00.

## Implementación funcional

- `filterProducts`: busca sin distinguir mayúsculas, filtra por categoría y aplica el precio máximo inclusivo en céntimos; combina las condiciones con AND.
- `validateOrder`: acumula errores de cliente, líneas (pedido vacío, producto, cantidad entera y stock) y medio de pago.
- `orderTotal`: usa exclusivamente precios del catálogo; cobra S/ 10.00 de envío bajo S/ 200.00 y lo elimina desde S/ 200.00 inclusive.
- `createOrder`: revalida en el servidor simulado, calcula los importes del catálogo e ignora `price` y `total` del navegador.
- `useCheckout`: conserva el formulario entre los pasos datos, pago y resumen; valida cada paso y protege el envío inmediato repetido con un `useRef`.

Se usa dinero en céntimos enteros para evitar errores de punto flotante y para comparar exactamente el umbral de envío. El precio guardado en cada línea del carrito es una instantánea cliente, editable en el navegador o almacenamiento local; sirve para mostrar el carrito, pero no tiene autoridad de cobro.

## Contrato, datos y arquitectura

`src/lib/api.js` representa una llamada al servidor: espera 400 ms para simular latencia de red y llama a `createOrder`. El retardo hace observable el estado de espera y permite probar el flujo asíncrono. `useCheckout` recibe `createOrder` por inyección para sustituirlo en las pruebas por una función controlada (éxito, rechazo o promesa pendiente), sin acoplar el hook a la API.

```text
App — carrito compartido y persistido en el navegador
├── Catalog — filtros de catálogo, solicita agregar un producto
├── CartPanel — cantidades del carrito y total provisional
└── Checkout — presentación de pasos
    └── useCheckout — formulario, errores, paso, envío y pedido confirmado

Servidor simulado (api.js → createOrder) — revalidación, catálogo y total definitivo
```

Si `CartPanel` decidiera el total definitivo, el cliente podría cambiar precios o total y enviarlos directamente a la API. El servidor debe leer de nuevo producto, precio y stock y calcular el total en cada pedido.

## Pruebas y pedidos de referencia

`npm test`: 9 archivos, 98/98 pruebas pasan.  
`npm run compuerta -- --json`: `verdict: aceptar`, `tests.failed: 0`, los cuatro elementos de `pedidos[]` tienen `ok: true`, `exit_code: 0`.  
`npm run compuerta -- --origen ai --json`: mismos campos y resultado final.  
`npm run build`: Vite genera la compilación de producción correctamente.

| Pedido / comando | Resultado | Código |
|---|---|---:|
| `npm run validar -- pedidos/ok.json` | válido, total S/ 128.00 (envío S/ 10.00) | 0 |
| `npm run validar -- pedidos/email-malo.json` | inválido: `email: email` | 1 |
| `npm run validar -- pedidos/cantidad-mal.json` | inválido: `lines[0]: stock`, `lines[1]: producto` | 1 |
| `npm run validar -- pedidos/precio-alterado.json` | válido, recalculado a S/ 599.00 | 0 |
| `npm run validar -- pedidos/cantidad-mal.json --origen ai` | inválido: stock y producto | 1 |
| `npm run validar -- pedidos/precio-alterado.json --origen ai --json` | válido; subtotal y total `59900`, envío `0` | 0 |

El pedido de precio alterado envía `price: 1` (un céntimo) y un total basado en esa cifra; el catálogo fija el monitor en `59900` céntimos y, al superar S/ 200.00, el servidor calcula `59900` de total sin envío. El validador devuelve 0 si el pedido es válido, 1 si los datos del pedido son inválidos y 2 si no puede decidir por un problema de uso, archivo/origen ausente o error interno.

## Revisión de los seis defectos de la versión IA original

La compuerta reúne dos oráculos: las pruebas de Vitest (incluidas las de UI para filtros/pasos/doble clic) y la repetición sin pantalla de los cuatro pedidos contra `createOrder`. Por eso, el replay detecta seguridad y precios del servidor; las pruebas cubren interacciones que no aparecen en los JSON.

| Archivo y línea original | Prueba que lo detecta | Evidencia / causa | ¿Se vería en la tienda? |
|---|---|---|---|
| `src/ai/filterProducts.js:7` | `filterProducts.test.js:35` | Con `query: "mouse"` y `category: "Teclados"` se esperaba `[]`; la condición usaba OR cuando ambas opciones estaban activas. | Sí, al combinar búsqueda y una categoría que no coincide. |
| `src/ai/orderTotal.js:9` | `orderTotal.test.js:39` | Precio de línea `1` producía subtotal `1` y total `1001`; debía calcular `59900` del catálogo. | Sí, con precio local manipulado o una línea adulterada; la API también lo recibía. |
| `src/ai/validateOrder.js:22-26` | `validateOrder.test.js:33, 37, 42, 47` | La función solo revisaba cliente y pago; no rechazaba carrito vacío, producto desconocido, cantidad inválida ni exceso de stock. | Puede ocurrir al editar la cantidad del carrito; algunos casos requieren invocar la API directamente. |
| `src/ai/createOrder.js:4, 16-18` | `createOrder.test.js:60, 66, 73, 78` y replay de `email-malo.json` / `cantidad-mal.json` | Creía que el formulario ya había validado, no volvía a validar y copiaba el `total` del payload. Una llamada directa podía crear un pedido malicioso. | No necesariamente desde la interfaz normal; sí al llamar a la API sin ella. |
| `src/ai/useCheckout.js:17-21` | `Checkout.test.jsx:43` y `useCheckout.test.jsx:89, 99` | Un efecto vaciaba `form` al cambiar `step`, perdiendo lo escrito. | Sí, al pulsar Continuar y Atrás. |
| `src/ai/useCheckout.js:51-52` | `useCheckout.test.jsx:167` | La guardia consultaba estado React (`submitting`), que aún no cambia dentro del mismo turno; dos llamadas inmediatas llegan al servidor. | Un doble clic rápido puede hacerlo si el evento se procesa antes de deshabilitar el botón; la prueba directa del hook fuerza esa carrera. |

El test de componente sobre el doble clic puede pasar porque React vuelve a dibujar y deshabilita el botón antes del segundo clic secuencial. La prueba del hook invoca dos `submit()` en el mismo instante y detecta la carrera. Por eso la exclusión se hace en el hook con un `useRef` síncrono; un servidor con cobro real también necesitaría una clave de idempotencia persistida.

## Cuatro preguntas sobre el diff IA original

| Módulo | 1. ¿Servidor revalida y recalcula? | 2. ¿El formulario sobrevive? | 3. ¿Precio/total salen del catálogo en céntimos? | 4. ¿El hook protege doble envío? |
|---|---|---|---|---|
| `filterProducts` | No aplica: es filtro de interfaz, no servidor. | No aplica. | Sí para el filtro: compara `p.price` del catálogo en céntimos (`filterProducts.js:6`); no calcula totales. | No aplica. |
| `validateOrder` | No: omite todas las líneas (`validateOrder.js:23-26` original). | No aplica. | No calcula importes. | No aplica. |
| `orderTotal` | No: utiliza `line.price` del cliente (`orderTotal.js:9-10` original). | No aplica. | No: la fuente debe ser el catálogo, pero prioriza el precio recibido. | No aplica. |
| `createOrder` | No: confía en la validación del formulario y en `payload.total` (`createOrder.js:4,16-18` original). | No aplica. | No: usa `line.price` y copia el total (`createOrder.js:8,16-18` original). | No aplica. |
| `useCheckout` | No por sí solo: llama al `createOrder` que confía en el cliente (`useCheckout.js:55` y `createOrder.js:4` originales). | No: limpia al cambiar de paso (`useCheckout.js:17-21` original). | No de extremo a extremo: el total provisional usa el `orderTotal` que acepta `line.price` (`useCheckout.js:55`, `orderTotal.js:9` originales). | No: comprueba estado React, no una guardia síncrona (`useCheckout.js:51` original). |

## Bitácora de uso de IA

Se usó Codex en este repositorio. Se aplicó el principio de un módulo por cambio y se aceptó cada corrección cuando su prueba enfocada pasó; los conteos completos después de cada arreglo fueron:

| Pedido a Codex | Cambio aceptado | Pruebas IA después | Compuerta antes → después | Revisión aplicada y evidencia |
|---|---|---:|---|---|
| Combinar condiciones de búsqueda y categoría | Filtro con AND; `src/ai/filterProducts.js` | 72/98 | 71/98, 1/4 pedidos, código 1 → 72/98, 1/4, código 1 | Prueba de filtros combinados; las cuatro preguntas de servidor/estado/dinero/pago no aplican a este módulo. |
| Usar el precio de catálogo | `src/ai/orderTotal.js` | 74/98 | 72/98, 1/4 pedidos, código 1 → 74/98, 1/4, código 1 | Preguntas 1 y 3; prueba enfocada y suite completa. |
| Validar líneas, cantidades y stock | `src/ai/validateOrder.js` | 85/98 | 74/98, 1/4 pedidos, código 1 → 85/98, 1/4, código 1 | Pregunta 1; prueba enfocada y suite completa. |
| Revalidar y recalcular al crear | `src/ai/createOrder.js` | 92/98 | 85/98, 1/4 pedidos, código 1 → 92/98, 4/4, código 1 | Preguntas 1 y 3; los cuatro pedidos ya respondían bien, aún fallaban pruebas del checkout. |
| Conservar formulario entre pasos | `src/ai/useCheckout.js` | 97/98 | 92/98, 4/4 pedidos, código 1 → 97/98, 4/4, código 1 | Pregunta 2; quedó únicamente el test del doble envío. |
| Evitar doble llamada en el mismo instante | `src/ai/useCheckout.js` | 98/98 | 97/98, 4/4 pedidos, código 1 → 98/98, 4/4, código 0 | Pregunta 4; guardia `useRef`, suite y compuerta final en verde. |

Cada salida intermedia de la compuerta se verificó repitiéndola sobre el commit histórico correspondiente y luego se restauró `main`. El único estado aceptable fue el final: cero fallos y 4/4 pedidos esperados.

La versión IA original se conservó en el commit `b583e43`. El diff IA inicial de filtros se rechazó con la pregunta de prueba «¿qué pasa si la búsqueda coincide con una categoría distinta?»; Vitest y la compuerta marcaron el defecto. El fragmento rechazado permitía que coincidiera cualquiera de los filtros activos:

```diff
+ const matchesFilters = q !== "" && category !== "all" ? byQuery || byCategory : byQuery && byCategory;
+ return matchesFilters && byPrice;
```

El historial contiene commits separados para los cinco módulos del equipo y para cada una de las seis correcciones IA. No se encargó un segundo agente. No se realizaron cobros ni pagos reales.

## Aplicación al servidor de Django

En el Lab 14, la interfaz de pasos y el filtro pueden permanecer en React. La frontera de confianza se implementa en Django REST Framework: el serializer vuelve a validar cliente, productos, cantidades, stock y método de pago; un servicio del servidor consulta sus propios productos y precios, recalcula subtotal/envío/total en enteros de céntimos y crea el pedido dentro de una transacción. Para cobros reales se persiste una clave de idempotencia única por intento de pago y se valida el stock bajo bloqueo transaccional. El total enviado por React nunca determina el cargo.

## Evidencias visuales que faltan capturar

La compilación y las pruebas automatizadas están verificadas. No se adjuntan capturas: el navegador integrado no pudo acceder al puerto local `5173`. Antes de subir al campus, abre el proyecto con `npm run dev` y toma capturas legibles de:

1. Catálogo con búsqueda, categoría y precio máximo activos; incluye una combinación sin resultados para demostrar el AND.
2. Carrito con producto agregado desde el catálogo o detalle y total provisional.
3. Paso Datos con un error de validación visible.
4. Paso Pago, luego Resumen con los datos conservados al regresar con Atrás.
5. Pedido confirmado con número e importe final.
6. Rechazo de una cantidad mayor al stock (editarla manualmente en el carrito antes de pagar).
7. Árbol de archivos en VS Code y vista del historial con al menos 8 commits.

En el entregable del campus incluye nombre, título, capturas, código o enlace al repositorio, explicación de resultados, casos de prueba, tabla de uso de IA y estas conclusiones. Sube el proyecto al repositorio de equipo y el documento a **Lab #14 extra** en el campus virtual dentro del plazo.

## Conclusiones

1. Un filtro correcto exige que cada producto cumpla simultáneamente todos los criterios activos, de modo que buscar «mouse» dentro de «Teclados» debe devolver cero resultados.
2. El servidor debe validar cada línea contra el catálogo y el stock porque cualquier cliente puede enviar una solicitud sin utilizar la interfaz.
3. Guardar precios y totales en céntimos enteros permite aplicar de forma exacta los importes y el límite inclusivo del envío gratis.
4. Mantener el formulario en un único estado del hook permite avanzar y retroceder por el checkout sin perder datos, y una referencia síncrona evita dos llamadas inmediatas.
5. Las pruebas unitarias, las pruebas de interfaz y la compuerta se complementan: el replay verifica pedidos y precios de servidor, mientras las pruebas de interfaz descubren pérdidas de estado y carreras de doble envío.
