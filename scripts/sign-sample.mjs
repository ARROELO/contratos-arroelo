/** Firma de prueba vía API local para comprobar Drive + correo. */
const base = process.env.APP_URL || "http://127.0.0.1:4317";

const body = {
  nombre: "Lucia",
  apellido: "Soto",
  dni: "12345678Z",
  direccion: "Rúa Cobian Roffignac 6",
  codigoPostal: "36002",
  email: process.env.TEST_EMAIL || "coworkingpontevedra@gmail.com",
  precio: "100",
  tarifaId: "media-tarde",
  acepta: true,
  firmaPng: null,
  nombreEscrito: "Lucia Soto",
  noConsienteImagenes: false,
};

const res = await fetch(`${base}/api/contratos`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
const json = await res.json();
console.log(JSON.stringify(json, null, 2));
if (!res.ok) process.exit(1);
