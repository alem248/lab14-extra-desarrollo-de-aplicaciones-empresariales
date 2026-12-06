import { useRef, useState } from "react";
import { orderTotal } from "./orderTotal.js";
import { validateOrder } from "./validateOrder.js";

export const STEPS = ["datos", "pago", "resumen"];
export const EMPTY_FORM = { name: "", email: "", phone: "", address: "", method: "card" };

// TODO (parte 5): el hook del checkout por pasos. Los pasos son "datos" -> "pago" -> "resumen" y, al crearse el
// pedido, "confirmado". Recibe { lines, catalog, createOrder }: createOrder es la función que habla con el servidor
// (se inyecta, como fetchPlans en la S11: así la prueba controla cuándo y cómo responde).
//
// Devuelve { step, form, errors, submitting, order, error, setField, next, back, submit, reset }:
//
//   step, form   el paso actual y todo lo escrito (name, email, phone, address, method). Empieza en "datos" con EMPTY_FORM.
//   setField(name, value)  actualiza un campo del formulario sin tocar los demás.
//   next()       valida SOLO los campos del paso actual con validateOrder (datos: name, email, phone, address; pago: payment).
//                Si hay errores: `errors` queda como { campo: código } (por ejemplo { email: "email" }), no avanza y
//                devuelve false. Si no: borra los errores, avanza un paso y devuelve true. Desde "resumen" no hace nada.
//   back()       vuelve un paso (no baja de "datos"), borra errores y CONSERVA todo lo escrito.
//   submit()     solo en "resumen". Llama UNA vez a createOrder({ customer, lines, payment, total }) donde lines son
//                { productId, qty, price } de las líneas del carrito y total es orderTotal(...).total (provisional).
//                Mientras espera, submitting es true. Si responde: guarda `order` y pasa a "confirmado". Si falla:
//                guarda el error en `error`, vuelve a submitting false y se queda en "resumen" para reintentar.
//                Una segunda llamada mientras hay una en vuelo NO envía otro pedido, ni siquiera si ocurre en el mismo
//                instante (antes de que React dibuje de nuevo).
//   reset()      vuelve a empezar.
//
// Importa validateOrder y orderTotal de "./validateOrder.js" y "./orderTotal.js". Pista: src/test/useCheckout.test.jsx.
export function useCheckout({ lines, catalog, createOrder }) {
  const [step, setStep] = useState("datos");
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);
  const submittingRef = useRef(false);

  const setField = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
  };

  const next = () => {
    if (!STEPS.includes(step)) return false;
    const payload = {
      customer: { name: form.name, email: form.email, phone: form.phone, address: form.address },
      lines,
      payment: { method: form.method },
    };
    const relevantFields = step === "datos"
      ? new Set(["name", "email", "phone", "address"])
      : new Set(["payment"]);
    const fieldErrors = validateOrder(payload, catalog)
      .filter((item) => relevantFields.has(item.field))
      .reduce((result, item) => ({ ...result, [item.field]: item.code }), {});

    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) return false;

    setStep(STEPS[STEPS.indexOf(step) + 1]);
    return true;
  };

  const back = () => {
    const index = STEPS.indexOf(step);
    if (index > 0) setStep(STEPS[index - 1]);
    setErrors({});
  };

  const submit = async () => {
    if (step !== "resumen" || submittingRef.current) return null;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        customer: { name: form.name, email: form.email, phone: form.phone, address: form.address },
        lines: lines.map(({ productId, qty, price }) => ({ productId, qty, price })),
        payment: { method: form.method },
        total: orderTotal(lines, catalog).total,
      };
      const created = await createOrder(payload);
      setOrder(created);
      setStep("confirmado");
      return created;
    } catch (submissionError) {
      setError(submissionError);
      return null;
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const reset = () => {
    setStep("datos");
    setForm(EMPTY_FORM);
    setErrors({});
    setSubmitting(false);
    submittingRef.current = false;
    setOrder(null);
    setError(null);
  };

  return {
    step,
    form,
    errors,
    submitting,
    order,
    error,
    setField,
    next,
    back,
    submit,
    reset,
  };
}
