import { tariffById, type TariffId } from "@/lib/tariffs";

/**
 * Contrato de prestación de servicios de Espacio Arroelo.
 * La persona firmante se identifica como «la coworker».
 * El manual de uso se remite a la wiki del espacio.
 */

export type ContractParty = {
  nombre: string;
  apellido: string;
  dni: string;
  direccion: string;
  codigoPostal: string;
  email: string;
  tarifaId: TariffId;
  precioMasIva: number;
};

export type SignatureRecord = {
  fecha: string;
  nombreEscrito: string | null;
  firmaDibujada: boolean;
  noConsienteImagenes: boolean;
};

export type ContractBlock =
  | { kind: "title"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "subheading"; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "bullet"; text: string }
  | { kind: "field"; label: string; value: string; filled: boolean }
  | { kind: "check"; label: string; checked: boolean }
  | { kind: "signatures" };

export const BANK_ACCOUNT = {
  titular: "Espacio Arroelo Coworking Sociedad Limitada",
  cif: "B 94079670",
  iban: "Abanca ES65 2080 5401 5530 4019 6006",
} as const;

export const MANUAL_WIKI_URL = "https://wiki.espacioarroelo.es/";

const SERVICIOS_COMPARTE = [
  "Uso de los puestos de trabajo destinados a trabajo compartido. Se pone a su disposición: mesa de trabajo compartida, silla, y estante en estantería compartida en la sala de trabajo.",
  "Uso de Salas de reunión: derecho al uso de las Salas.",
  "Uso de office.",
  "Uso de Vestíbulo de Entrada para recepción de clientes.",
  "Uso de Aseo.",
  "Luz.",
  "Agua.",
  "Electricidad.",
  "Internet.",
  "Suministros varios (papel higiénico, azúcar, material de limpieza…).",
  "Limpieza semanal.",
  "Servicios de impresión. Se incluye un servicio gratuito de 15 hojas. Cuando se supere este número de copias se liquidará como suplido en facturación independiente paralelamente a la liquidación mensual de la renta fijada.",
  "Seguro de responsabilidad civil.",
];

const SERVICIOS_JORNADA = [
  "Uso del puesto de trabajo destinado a trabajo. Se pone a su disposición: una mesa, una silla y como mínimo tres estantes en estantería compartida en la sala de trabajo y uso de estantes en la zona de archivo.",
  "Uso de Salas de reunión: la coworker tiene derecho a 10 horas de uso semanal gratuito.",
  "Uso de Vestíbulo de Entrada para recepción de clientes.",
  "Uso de Aseos.",
  "Luz.",
  "Agua.",
  "Electricidad.",
  "Internet.",
  "Suministros varios (papel higiénico, azúcar, material de limpieza…).",
  "Limpieza semanal.",
  "Servicios de impresión. Se incluye un servicio gratuito de 30 hojas. Cuando se supere este número de copias se liquidará como suplido en facturación independiente paralelamente a la liquidación mensual de la renta fijada.",
  "Seguro de responsabilidad civil.",
];

function blank(value: string): { value: string; filled: boolean } {
  const trimmed = value.trim();
  if (!trimmed) return { value: "_______________", filled: false };
  return { value: trimmed, filled: true };
}

function nombreCompletoDe(party: ContractParty): string {
  return [party.nombre, party.apellido].filter((part) => part.trim()).join(" ");
}

function clausulaPago(): string {
  return "La persona firmante (en adelante, la coworker) se compromete a pagar conjuntamente por el período contratado a Espacio Arroelo Coworking Sociedad Limitada que serán abonados dentro de los cinco primeros días hábiles de cada mes, mediante ingreso en la cuenta corriente cuyos datos figuran abajo:";
}

export function buildContract(
  party: ContractParty,
  options: { record: SignatureRecord | null; aceptaMarcada: boolean }
): ContractBlock[] {
  const nombre = blank(party.nombre);
  const apellido = blank(party.apellido);
  const dni = blank(party.dni);
  const direccion = blank(party.direccion);
  const cp = blank(party.codigoPostal);
  const email = blank(party.email);
  const nombreCompleto = nombreCompletoDe(party);
  const servicios =
    party.tarifaId === "jornada-completa" ? SERVICIOS_JORNADA : SERVICIOS_COMPARTE;
  const introServicios =
    party.tarifaId === "jornada-completa"
      ? "El contrato de prestación de servicios de JORNADA COMPLETA incluye:"
      : "El contrato de prestación de servicios incluye:";

  const identificacion = [
    nombre.filled || apellido.filled
      ? `${nombreCompleto || "_______________"}`
      : "_______________",
    dni.filled ? `con DNI/CIF ${dni.value}` : "con DNI/CIF _______________",
    direccion.filled || cp.filled
      ? `con domicilio en ${direccion.value}${cp.filled ? `, código postal ${cp.value}` : ""}`
      : "con domicilio en _______________",
    email.filled ? `y correo electrónico ${email.value}` : "y correo electrónico _______________",
  ].join(", ");

  const blocks: ContractBlock[] = [
    { kind: "title", text: "Contrato de prestación de servicios de coworking" },
    {
      kind: "paragraph",
      text: options.record
        ? `Lugar de firma: Pontevedra. Fecha y hora: ${options.record.fecha}.`
        : "Lugar de firma: Pontevedra. La fecha y la hora se registran en el momento de la firma.",
    },
    {
      kind: "paragraph",
      text: `De una parte, Espacio Arroelo Coworking Sociedad Limitada, con CIF ${BANK_ACCOUNT.cif}, con domicilio en Cobián Roffignac 6, 36002 Pontevedra.`,
    },
    {
      kind: "paragraph",
      text: `De otra parte, ${identificacion}, la persona firmante (en adelante, la coworker).`,
    },
    {
      kind: "heading",
      text: "Condiciones generales adoptadas por la persona firmante (en adelante, la coworker)",
    },
    { kind: "subheading", text: "Primera. Contrato de servicios" },
    {
      kind: "paragraph",
      text: "ESPACIO ARROELO es un espacio común y como tal debe ser usado. La relación entre Espacio Arroelo Coworking SL y la coworker es de prestación de servicios.",
    },
    { kind: "subheading", text: "Segunda. Duración" },
    {
      kind: "paragraph",
      text: "Este contrato tiene una duración de 30 días y se renovará mensualmente de forma automática salvo que alguna de las partes comunique por escrito su intención de rescindirlo. No existe período de permanencia mínima y se establece una primera semana como período de prueba por ambas partes, en el cual se podrá rescindir el contrato sin coste alguno.",
    },
    { kind: "subheading", text: "Tercera. Incumplimiento de fecha de pago" },
    {
      kind: "paragraph",
      text: "En el caso de que la coworker se demore más de 7 días en el pago de la Renta fijada, o de las cantidades facturadas mensualmente, el prestador de servicios podrá dar por resuelto el contrato suscrito sin necesidad de resolución judicial, conservándose el derecho a cesar en la prestación de los servicios contratados.",
    },
    {
      kind: "paragraph",
      text: "La coworker efectuaría el desalojo del Puesto de Trabajo y su entrega libre, vacío y expedito a libre disposición del prestador de servicios y en el mismo estado en el que lo recibe.",
    },
    {
      kind: "paragraph",
      text: "En caso de incumplimiento, por cualquiera de las partes, de las obligaciones derivadas del presente contrato, la parte que hubiera cumplido, podrá declararlo resuelto, notificándolo de manera fehaciente a la otra parte sin perjuicio del resarcimiento de los daños y de la indemnización de los perjuicios que hubiera lugar.",
    },
    { kind: "subheading", text: "Cuarta. Términos de pago" },
    { kind: "paragraph", text: clausulaPago() },
    { kind: "bullet", text: `Titular de la cuenta: ${BANK_ACCOUNT.titular}` },
    { kind: "bullet", text: `CIF: ${BANK_ACCOUNT.cif}` },
    { kind: "bullet", text: `Número de cuenta: ${BANK_ACCOUNT.iban}` },
    { kind: "paragraph", text: "Se exige factura acreditativa del pago de la misma." },
    { kind: "subheading", text: "Quinta. Servicios incluidos" },
    { kind: "paragraph", text: introServicios },
    ...servicios.map((text) => ({ kind: "bullet" as const, text })),
    { kind: "subheading", text: "Sexta. Seguro de responsabilidad civil" },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL se compromete a suscribir un Seguro que dé cobertura a la Responsabilidad Civil por la actividad desarrollada así como el contenido particular de la coworker que se halle en el espacio.",
    },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL asume la responsabilidad en lo referente a la seguridad de los Puestos de Trabajo y Zonas Comunes, que pudieran ocasionarse a las personas, mercancías o cosas, en caso de incendio, robo forzado y en general accidentes de cualquier tipo. No así en caso de hurto.",
    },
    {
      kind: "paragraph",
      text: "Asimismo, queda prohibido introducir y tener en el espacio materias inflamables, nocivas o peligrosas.",
    },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL se reserva el derecho a incorporar cuantas medidas de seguridad considere oportunas, sin previo aviso a la coworker, con el único fin de garantizar en todo momento la seguridad de los recursos humanos, materiales o de otro tipo que se encuentran en sus instalaciones.",
    },
    { kind: "subheading", text: "Séptima. Prohibición de cesión del contrato" },
    {
      kind: "paragraph",
      text: "La coworker no podrá ceder el contrato o recontratar el Puesto de Trabajo a terceros.",
    },
    { kind: "subheading", text: "Octava. Contrato con personas jurídicas" },
    {
      kind: "paragraph",
      text: "En caso de que Espacio Arroelo Coworking SL preste sus servicios a otra persona jurídica que cuenta con trabajadores contratados en régimen laboral, se exige en todo caso que, a la firma del presente contrato, se incluya un anexo con copia de los contratos laborales de todos aquellos trabajadores que formen parte de la persona jurídica que se incorpora al espacio.",
    },
    { kind: "subheading", text: "Novena. Cumplimiento de las normas de uso" },
    {
      kind: "paragraph",
      text: `La coworker se compromete a cumplir el Manual de uso publicado en ${MANUAL_WIKI_URL}`,
    },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL se reserva el derecho de rescindir el contrato en caso de que la coworker incumpla el mencionado manual.",
    },
    {
      kind: "subheading",
      text: "Décima. Responsabilidad profesional de Espacio Arroelo Coworking SL",
    },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL quedará exento de responsabilidad en cualquier campo (jurídico, económico, social o de otro tipo) relacionado con los usuarios que utilizan sus instalaciones únicamente como un lugar físico para desarrollar su trabajo. La actividad de cada usuario del coworking es propia y en ningún caso implica a Espacio Arroelo Coworking SL ya que son empresas, organización, personas individuales o jurídicas o de otro tipo con objetos sociales o actividades independientes que nada tienen que ver con Espacio Arroelo Coworking SL.",
    },
    { kind: "subheading", text: "Undécima. Causas de resolución del contrato" },
    {
      kind: "paragraph",
      text: "El presente contrato quedará resuelto por alguna de las siguientes causas:",
    },
    {
      kind: "bullet",
      text: "Incumplimiento de cualquiera de las prohibiciones u obligaciones establecidas en este contrato.",
    },
    {
      kind: "bullet",
      text: `Incumplimiento del Manual de uso publicado en ${MANUAL_WIKI_URL}`,
    },
    { kind: "bullet", text: "Falta de pago de una o más mensualidades." },
    { kind: "bullet", text: "Terminación del plazo pactado." },
    { kind: "bullet", text: "Desistimiento de la coworker." },
    { kind: "subheading", text: "Duodécima. Confidencialidad de la información" },
    {
      kind: "paragraph",
      text: "Las partes acuerdan que cualquier información, facilitada o creada entre ellas o con el resto de personas usuarias del espacio o a la que pudieran tener acceso por cualquier medio, durante la vigencia del presente contrato y, posteriormente, tras la extinción o resolución del mismo, será mantenida en estricta confidencialidad. Se considerará, entre otras, información confidencial:",
    },
    {
      kind: "bullet",
      text: "Aquella información que como conjunto o por la configuración o estructuración exacta de sus componentes, no sea generalmente conocida entre los expertos en los campos correspondientes.",
    },
    { kind: "bullet", text: "Toda aquella que no sea de fácil acceso." },
    {
      kind: "bullet",
      text: "Aquella información que no esté sujeta a medidas de protección razonables, de acuerdo con las circunstancias del caso, a fin de mantener su carácter confidencial.",
    },
    {
      kind: "bullet",
      text: "Cualquiera de la que la coworker y/o el prestador de servicios pudiera tener conocimiento por cualquier medio dentro del Espacio que estuviera relacionada con el desarrollo de la profesión del resto de personas usuarias.",
    },
    {
      kind: "paragraph",
      text: "Es responsabilidad de la coworker el correcto tratamiento de sus datos, no responsabilizándose Espacio Arroelo Coworking SL ni su dirección de la posible pérdida, sustracción o uso ilegitimo de los mismos.",
    },
    {
      kind: "subheading",
      text: "Decimotercera. Uso de imagen corporativa Espacio Arroelo Coworking SL",
    },
    {
      kind: "paragraph",
      text: "La utilización de la imagen corporativa, logotipos, webs o cualquier otro elemento u objeto relacionado con Espacio Arroelo Coworking SL queda prohibida en su totalidad, y sólo podrá ser utilizada de forma puntual, bajo las condiciones que específicamente y de forma fehaciente exponga la dirección de Espacio Arroelo Coworking SL en un documento redactado únicamente para tal fin.",
    },
    {
      kind: "paragraph",
      text: "La coworker puede utilizar el logotipo, el nombre del espacio y su dirección física para publicitar que se encuentra en las instalaciones que Espacio Arroelo Coworking SL ha puesto a su disposición. Cualquier utilización de la imagen corporativa, logotipos, webs o elementos físicos o no que realice la coworker, sin permiso explícito de los responsables de Espacio Arroelo Coworking SL, podrá ser objeto de denuncia y requerimiento de responsabilidades, por parte de Espacio Arroelo Coworking SL.",
    },
    { kind: "subheading", text: "Decimocuarta. Prohibición de relación de exclusividad" },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking S.L. no se compromete a favorecer ni asegurar ningún tipo de relación de exclusividad para con la coworker, pudiendo incorporarse al espacio profesionales con perfiles similares ó idénticos, sin que esto pueda ser causa de reclamación por parte de la coworker.",
    },
    {
      kind: "paragraph",
      text: "Será en todo caso la dirección de la empresa quien se reserva el derecho a decidir las condiciones de aceptación o rechazo de las nuevas incorporaciones.",
    },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL podrá realizar fotografías y/o vídeos de las actividades del espacio para su difusión en web, blog y redes sociales. La coworker que no esté conforme con este uso de imágenes en las que pueda aparecer deberá marcar la casilla siguiente.",
    },
    {
      kind: "check",
      label:
        "No consiento la utilización de imágenes en las que yo pueda aparecer para los fines descritos.",
      checked: options.record?.noConsienteImagenes ?? false,
    },
    { kind: "heading", text: "Manual de uso" },
    {
      kind: "paragraph",
      text: `Las normas de uso del espacio están publicadas y actualizadas en ${MANUAL_WIKI_URL}. La coworker declara conocerlas y se compromete a respetarlas.`,
    },
    { kind: "signatures" },
    {
      kind: "paragraph",
      text: options.record
        ? `Persona firmante: ${nombreCompleto || "_______________"}. Espacio Arroelo: África Rodríguez García. Fecha: ${options.record.fecha}.`
        : `Persona firmante: ${nombreCompleto || "_______________"}. Espacio Arroelo: África Rodríguez García. La fecha se añade al firmar.`,
    },
  ];

  void options.aceptaMarcada;
  return blocks;
}

export function contractPlainText(blocks: ContractBlock[]): string {
  return blocks
    .map((block) => {
      switch (block.kind) {
        case "field":
          return `${block.label}: ${block.value}`;
        case "check":
          return `${block.checked ? "[X]" : "[ ]"} ${block.label}`;
        case "signatures":
          return "Persona firmante / Espacio Arroelo / África Rodríguez García";
        default:
          return block.text;
      }
    })
    .join("\n");
}

export function formatFirmaStamp(date: Date): string {
  const formatted = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  return `${formatted} (hora de Madrid)`;
}
