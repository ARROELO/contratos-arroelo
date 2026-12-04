import {
  formatAmount,
  formatPrecioClausula,
  ivaIncluido,
  tariffById,
  type TariffId,
} from "@/lib/tariffs";

/**
 * Texto del modelo «CONTRATO PRESTACIÓN SERVICIOS ESPACIO ARROELO comparte»,
 * con la cláusula sexta de jornada completa cuando la tarifa es esa.
 * Los importes 151,25 y 217,80 del Word no se usan.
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

const SERVICIOS_COMPARTE = [
  "Uso de los puestos de trabajo destinados a trabajo compartido. Se pone a su disposición: mesa de trabajo compartida, silla, y estante en estantería compartida en la sala de trabajo.",
  "Uso de Salas de reunión: derecho al uso de las Salas. Dispones de 5 horas de uso semanal gratuito.",
  "Uso de office.",
  "Uso de Vestíbulo de Entrada para recepción de clientes.",
  "Uso de Aseo.",
  "Luz.",
  "Agua.",
  "Electricidad.",
  "ADSL.",
  "Suministros varios (papel higiénico, azúcar, material de limpieza…).",
  "Limpieza semanal.",
  "Servicios de impresión. Se incluye un servicio gratuito de 15 hojas. Cuando se supere este número de copias se liquidará como suplido en facturación independiente paralelamente a la liquidación mensual de la renta fijada.",
  "Seguro de responsabilidad civil.",
  "Utilización de las Redes de coworking: Coworking Visa y Coworking Spain Visa.",
  "Recepción de correo postal: el coworker se compromete a recoger el correo certificado que le envíen al espacio. La empresa Espacio Arroelo Coworking SL, no se hace responsable del correo postal que se recibe en el espacio. Bajo ningún concepto, las gestoras del Espacio pueden autorizar con su firma el documento que certifica la recogida del correo certificado.",
  "Los coworkers pueden incorporar aquel equipamiento extraordinario que necesiten, a su cargo y coste, previa autorización de las gestoras.",
];

const SERVICIOS_JORNADA = [
  "Uso del puesto de trabajo destinado a trabajo. Se pone a su disposición: una mesa, una silla y como mínimo tres estantes en estantería compartida en la sala de trabajo y uso de estantes en la zona de archivo.",
  "Uso de Salas de reunión: cada coworker tiene derecho a 10 horas de uso semanal gratuito.",
  "Uso de Vestíbulo de Entrada para recepción de clientes.",
  "Uso de Aseos.",
  "Luz.",
  "Agua.",
  "Electricidad.",
  "ADSL.",
  "Suministros varios (papel higiénico, azúcar, material de limpieza…).",
  "Limpieza semanal.",
  "Servicios de impresión. Se incluye un servicio gratuito de 30 hojas. Cuando se supere este número de copias se liquidará como suplido en facturación independiente paralelamente a la liquidación mensual de la renta fijada.",
  "Seguro de responsabilidad civil.",
  "Utilización de las Redes de coworking: Coworking Visa y Coworking Spain Visa.",
  "Recepción de correo postal: el coworker se compromete a recoger el correo certificado que le envíen al espacio. La empresa Espacio Arroelo Coworking SL, no se hace responsable del correo postal que se recibe en el espacio. Bajo ningún concepto, las gestoras del Espacio pueden autorizar con su firma el documento que certifica la recogida del correo certificado.",
  "Los coworkers pueden incorporar aquel equipamiento extraordinario que necesiten, a su cargo y coste, previa autorización de las gestoras.",
];

function blank(value: string): { value: string; filled: boolean } {
  const trimmed = value.trim();
  if (!trimmed) return { value: "_______________", filled: false };
  return { value: trimmed, filled: true };
}

function clausulaPago(party: ContractParty): string {
  const tarifa = tariffById(party.tarifaId);
  const precio = formatPrecioClausula(party.precioMasIva);
  if (party.tarifaId === "jornada-completa") {
    return `El coworker se compromete a pagar por el período contratado ${precio} correspondiente a la tarifa de Jornada Completa a Espacio Arroelo Coworking Sociedad Limitada que serán abonados dentro de los cinco primeros días hábiles de cada mes, mediante ingreso en la cuenta corriente cuyos datos figuran abajo:`;
  }
  return `El coworker se compromete a pagar conjuntamente por el período contratado ${precio}, correspondiente a la tarifa ${tarifa?.nombre ?? party.tarifaId}, a Espacio Arroelo Coworking Sociedad Limitada que serán abonados dentro de los cinco primeros días hábiles de cada mes, mediante ingreso en la cuenta corriente cuyos datos figuran abajo:`;
}

function aceptacion(record: SignatureRecord | null, marcada: boolean): ContractBlock[] {
  if (record) {
    const medios = [
      record.firmaDibujada ? "firma dibujada en pantalla" : null,
      record.nombreEscrito ? `nombre escrito como firma: ${record.nombreEscrito}` : null,
    ].filter(Boolean);
    return [
      {
        kind: "paragraph",
        text: `Constancia de aceptación. El coworker marcó la casilla «He leído y acepto las condiciones del contrato y del Anexo 1, Manual de uso». Fecha y hora de la firma: ${record.fecha}. Medio: ${medios.join("; ")}.`,
      },
    ];
  }
  return [
    {
      kind: "paragraph",
      text: marcada
        ? "Constancia de aceptación. La casilla «He leído y acepto las condiciones del contrato y del Anexo 1, Manual de uso» está marcada. La fecha, la hora y la firma se registran al generar el PDF."
        : "Constancia de aceptación. La casilla «He leído y acepto las condiciones del contrato y del Anexo 1, Manual de uso» aún no está marcada. Sin esa casilla no se puede firmar.",
    },
  ];
}

export function buildContract(
  party: ContractParty,
  options: { record: SignatureRecord | null; aceptaMarcada: boolean }
): ContractBlock[] {
  const tarifa = tariffById(party.tarifaId);
  const nombre = blank(party.nombre);
  const apellido = blank(party.apellido);
  const dni = blank(party.dni);
  const direccion = blank(party.direccion);
  const cp = blank(party.codigoPostal);
  const email = blank(party.email);
  const nombreCompleto = [party.nombre, party.apellido].filter((part) => part.trim()).join(" ");
  const servicios =
    party.tarifaId === "jornada-completa" ? SERVICIOS_JORNADA : SERVICIOS_COMPARTE;
  const introServicios =
    party.tarifaId === "jornada-completa"
      ? "El contrato de prestación de servicios de JORNADA COMPLETA incluye:"
      : "El contrato de prestación de servicios incluye:";
  const incluido = ivaIncluido(party.precioMasIva);

  const blocks: ContractBlock[] = [
    { kind: "title", text: "Contrato de prestación de servicios de coworking" },
    {
      kind: "paragraph",
      text: options.record
        ? `Lugar de firma: Pontevedra. Fecha y hora: ${options.record.fecha}.`
        : "Lugar de firma: Pontevedra. La fecha y la hora se registran en el momento de la firma.",
    },
    { kind: "heading", text: "Datos de los contratantes" },
    { kind: "subheading", text: "Coworker 1" },
    { kind: "field", label: "Nombre", value: nombre.value, filled: nombre.filled },
    { kind: "field", label: "Apellido", value: apellido.value, filled: apellido.filled },
    { kind: "field", label: "Empresa", value: "—", filled: false },
    { kind: "field", label: "DNI/CIF", value: dni.value, filled: dni.filled },
    { kind: "field", label: "Dirección", value: direccion.value, filled: direccion.filled },
    { kind: "field", label: "Ciudad", value: "—", filled: false },
    { kind: "field", label: "Código postal", value: cp.value, filled: cp.filled },
    { kind: "field", label: "Móvil", value: "—", filled: false },
    { kind: "field", label: "Email", value: email.value, filled: email.filled },
    {
      kind: "field",
      label: "Tarifa",
      value: tarifa?.nombre ?? "_______________",
      filled: Boolean(tarifa),
    },
    {
      kind: "field",
      label: "Precio (+ IVA)",
      value: `${formatAmount(party.precioMasIva)} euros + IVA al mes`,
      filled: true,
    },
    {
      kind: "field",
      label: "Precio (IVA incluido)",
      value: `${formatAmount(incluido)} euros IVA incluido al mes (21 % de IVA sobre el precio + IVA)`,
      filled: true,
    },
    { kind: "heading", text: "Condiciones generales adoptadas por el coworker" },
    { kind: "subheading", text: "Primera. Contrato de servicios" },
    {
      kind: "paragraph",
      text: "ESPACIO ARROELO es un espacio común y como tal debe ser usado. La relación entre Espacio Arroelo Coworking SL y los usuarios coworkers es de prestación de servicios.",
    },
    { kind: "subheading", text: "Segunda. Duración" },
    {
      kind: "paragraph",
      text: "Este contrato tiene una duración de 30 días y se renovará mensualmente de forma automática salvo que alguna de las partes comunique por escrito su intención de rescindirlo. No existe período de permanencia mínima y se establece una primera semana como período de prueba por ambas partes, en el cual se podrá rescindir el contrato sin coste alguno.",
    },
    { kind: "subheading", text: "Tercera. Incumplimiento de fecha de pago" },
    {
      kind: "paragraph",
      text: "En el caso de que el CoWorker se demore más de 7 días en el pago de la Renta fijada, o de las cantidades facturadas mensualmente, el prestador de servicios podrá dar por resuelto el contrato suscrito sin necesidad de resolución judicial, conservándose el derecho a cesar en la prestación de los servicios contratados.",
    },
    {
      kind: "paragraph",
      text: "El CoWorker efectuaría el desalojo del Puesto de Trabajo y su entrega libre, vacío y expedito a libre disposición del prestador de servicios y en el mismo estado en el que lo recibe.",
    },
    {
      kind: "paragraph",
      text: "En caso de incumplimiento, por cualquiera de las partes, de las obligaciones derivadas del presente contrato, la parte que hubiera cumplido, podrá declararlo resuelto, notificándolo de manera fehaciente a la otra parte sin perjuicio del resarcimiento de los daños y de la indemnización de los perjuicios que hubiera lugar.",
    },
    { kind: "subheading", text: "Cuarta. Términos de pago" },
    { kind: "paragraph", text: clausulaPago(party) },
    { kind: "bullet", text: "Titular de la cuenta: Espacio Arroelo Coworking Sociedad Limitada" },
    { kind: "bullet", text: "CIF: B 94079670" },
    { kind: "bullet", text: "Número de cuenta: Abanca ES65 2080 5401 5530 4019 6006" },
    { kind: "paragraph", text: "Se exige factura acreditativa del pago de la misma." },
    { kind: "subheading", text: "Quinta. Actualización de tarifas" },
    {
      kind: "paragraph",
      text: "El precio de los servicios se actualizarán en el momento en que Espacio Arroelo Coworking SL determine, aplicando de forma genérica el canon correspondiente a la anualidad anterior a la variación porcentual experimentado por el Índice General Nacional del Sistema de Indicas de Precios de Consumo (IPC) en un periodo de doce meses inmediatamente anteriores a la fecha de actualización. Se toma como referencia para la primera actualización el que corresponda al último índice que estuviera publicado en la fecha de celebración del contrato y en las sucesivas que corresponda al último publicado.",
    },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL se reserva el derecho a modificar tomando otras referencias, los precios estipulados para sus servicios.",
    },
    { kind: "subheading", text: "Sexta. Servicios incluidos" },
    { kind: "paragraph", text: introServicios },
    ...servicios.map((text) => ({ kind: "bullet" as const, text })),
    { kind: "subheading", text: "Séptima. Acceso a Espacio Arroelo" },
    {
      kind: "paragraph",
      text: "El acceso a Espacio Arroelo se realiza con tarjeta electrónica personal gratuita. En aras de hacer un uso responsable de la tarjeta, el coworker abonará como depósito 10 euros por cada tarjeta. El depósito se devuelve tras la finalización del contrato con Espacio Arroelo Coworking SL.",
    },
    {
      kind: "paragraph",
      text: "En caso de pérdida de la tarjeta el depósito no será devuelto, estando Espacio Arroelo Coworking SL obligado a entregar una nueva tarjeta gratuita al coworker por la que deberá de nuevo realizar el abono del depósito.",
    },
    { kind: "subheading", text: "Octava. Acceso a Espacio Arroelo" },
    {
      kind: "paragraph",
      text: "El CoWorker declara recibir el Puesto de Trabajo objeto de contrato en perfectas condiciones y en normal funcionamiento de todas sus instalaciones y servicios y, en consecuencia, se obliga a devolverlo en el mismo estado a la finalización del contrato.",
    },
    { kind: "subheading", text: "Novena. Seguro de responsabilidad civil" },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL se compromete a suscribir un Seguro que dé cobertura a la Responsabilidad Civil por la actividad desarrollada así como el contenido particular del coworker que se halle en el espacio.",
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
      text: "Espacio Arroelo Coworking SL se reserva el derecho a incorporar cuantas medidas de seguridad considere oportunas, sin previo aviso a los CoWorkers con el único fin de garantizar en todo momento la seguridad de los recursos humanos, materiales o de otro tipo que se encuentran en sus instalaciones.",
    },
    { kind: "subheading", text: "Décima. Prohibición de cesión del contrato" },
    {
      kind: "paragraph",
      text: "El CoWorker no podrá ceder el contrato o recontratar el Puesto de Trabajo a terceros.",
    },
    { kind: "subheading", text: "Decimoprimera. Contrato con personas jurídicas" },
    {
      kind: "paragraph",
      text: "En caso de que Espacio Arroelo Coworking SL preste sus servicios a otra persona jurídica que cuenta con trabajadores contratados en régimen laboral, se exige en todo caso que, a la firma del presente contrato, se incluya un anexo con copia de los contratos laborales de todos aquellos trabajadores que formen parte de la persona jurídica que se incorpora al espacio.",
    },
    { kind: "subheading", text: "Decimosegunda. Cumplimiento de las normas de uso" },
    { kind: "paragraph", text: "El coworker se compromete a cumplir con el Manual de Bienvenida." },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL se reserva el derecho de rescindir el contrato en caso de que el Coworker incumpla el mencionado manual.",
    },
    {
      kind: "subheading",
      text: "Decimotercera. Responsabilidad profesional de Espacio Arroelo Coworking SL",
    },
    {
      kind: "paragraph",
      text: "Espacio Arreolo Coworking SL quedará exento de responsabilidad en cualquier campo (jurídico, económico, social o de otro tipo) relacionado con los usuarios que utilizan sus instalaciones únicamente como un lugar físico para desarrollar su trabajo. La actividad de cada usuario del coworking es propia y en ningún caso implica a Espacio Arroelo Coworking SL ya que son empresas, organización, personas individuales o jurídicas o de otro tipo con objetos sociales o actividades independientes que nada tienen que ver con Espacio Arroelo Coworking SL.",
    },
    { kind: "subheading", text: "Decimocuarta. Causas de resolución del contrato" },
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
      text: "Incumplimiento del Manual de Uso previsto en el Anexo 1 de este contrato.",
    },
    { kind: "bullet", text: "Falta de pago de una o más mensualidades." },
    { kind: "bullet", text: "Terminación del plazo pactado." },
    { kind: "bullet", text: "Desistimiento del CoWorker." },
    { kind: "subheading", text: "Decimoquinta. Confidencialidad de la información" },
    {
      kind: "paragraph",
      text: "Las partes acuerdan que cualquier información, facilitada o creada entre ellas o con el resto de CoWorkers o a la que pudieran tener acceso por cualquier medio, durante la vigencia del presente contrato y, posteriormente, tras la extinción o resolución del mismo, será mantenida en estricta confidencialidad. Se considerará, entre otras, información confidencial:",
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
      text: "Cualquiera de la que el CoWorker y/o el prestador de servicios pudiera tener conocimiento por cualquier medio dentro del Espacio que estuviera relacionada con el desarrollo de la profesión del resto de CoWorkers.",
    },
    {
      kind: "paragraph",
      text: "Es responsabilidad de los coworkers el correcto tratamiento de sus datos, no responsabilizándose Espacio Arroelo Coworking SL ni su dirección de la posible pérdida, sustracción o uso ilegitimo de los mismos.",
    },
    {
      kind: "subheading",
      text: "Decimosexta. Uso de imagen corporativa Espacio Arroelo Coworking SL",
    },
    {
      kind: "paragraph",
      text: "La utilización de la imagen corporativa, logotipos, webs o cualquier otro elemento u objeto relacionado con Espacio Arroelo Coworking SL queda prohibida en su totalidad, y sólo podrá ser utilizada de forma puntual, bajo las condiciones que específicamente y de forma fehaciente exponga la dirección de Espacio Arroelo Coworking SL en un documento redactado únicamente para tal fin.",
    },
    {
      kind: "paragraph",
      text: "Las empresas, organizaciones, personas fiscas o jurídicas o de otro tipo que estén calificadas como Coworkers por Espacio Arroelo Coworking SL pueden utilizar el logotipo, el nombre del Coworking y su dirección física para publicitar que se encuentran sitas en las instalaciones que Espacio Arroelo Coworking SL ha puesto a su disposición. Cualquier utilización de la imagen corporativa, logotipos, webs o elementos físicos o no que realicen los coworkers, sin permiso explícito de los responsables de Espacio Arroelo Coworking SL, podrá ser objeto de denuncia y requerimiento de responsabilidades, por parte de Espacio Arroelo Coworking SL.",
    },
    { kind: "subheading", text: "Decimoséptima. Prohibición de relación de exclusividad" },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking S.L. no se compromete a favorecer ni asegurar ningún tipo de relación de exclusividad para con sus coworkers, pudiendo incorporarse al espacio profesionales con perfiles similares ó idénticos, sin que esto pueda ser causa de reclamación por parte de un coworker.",
    },
    {
      kind: "paragraph",
      text: "Será en todo caso la dirección de la empresa quien se reserva el derecho a decidir las condiciones de aceptación o rechazo de las nuevas incorporaciones.",
    },
    {
      kind: "paragraph",
      text: "Y, en prueba de conformidad con el presente contrato, las partes lo firman en lugar y fecha en el encabezamiento indicados.",
    },
    { kind: "signatures" },
    ...aceptacion(options.record, options.aceptaMarcada),
    { kind: "heading", text: "Anexo 1. Manual de uso" },
    {
      kind: "paragraph",
      text: "Bienvenido/a Espacio Arroelo. Para que tu estancia sea satisfactoria y cumpla con tus expectativas hemos elaborado este Manual de Uso cuyos objetivos son los siguientes:",
    },
    {
      kind: "bullet",
      text: "Establecer los Derechos, Obligaciones y Responsabilidades de los Coworkers internos y de aquellas personas externas que hacen uso de las salas del espacio (coworker externo).",
    },
    {
      kind: "bullet",
      text: "Organizar la Administración del Espacio para su buen mantenimiento y conservación.",
    },
    {
      kind: "bullet",
      text: "Organizar la concurrencia y adecuada utilización de los Servicios y Zonas Comunes.",
    },
    { kind: "subheading", text: "De carácter general" },
    {
      kind: "paragraph",
      text: "Se define como “Puesto de Trabajo”, aquellas dependencias, delimitadas por Espacio Arroelo Coworking SL, destinadas a uso profesional de cada Coworker interno.",
    },
    {
      kind: "paragraph",
      text: "Se define como Zonas de Uso Común, las dependencias y estancias que no comprenden los Puestos de Trabajo, y están destinadas al uso de los CoWorkers internos y externos. Dichas zonas deberán ser utilizadas de conformidad con el uso previsto para las mismas. Espacio Arroelo Coworking SL podrá cerrar temporalmente todo o parte de las zonas comunes donde sea necesario realizar trabajos de reparación o cambios, o cualquier otra causa justificada, debiendo advertir a los CoWorkers con una antelación de 7 días.",
    },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL adoptará todas las decisiones que estime necesarias para la buena marcha y funcionamiento del Espacio, y dichas decisiones obligarán a todos los CoWorkers internos y externos.",
    },
    { kind: "subheading", text: "Imagen de conjunto" },
    {
      kind: "paragraph",
      text: "La imagen del Espacio exige un aspecto armonioso, en concordancia con la imagen corporativa. Por tanto, la concepción estética del Espacio deberá ser respetada por todos los CoWorkers, quedando prohibida la realización de cualquier tipo de obra o modificación, incluso de los elementos móviles delimitadores de espacio.",
    },
    { kind: "subheading", text: "Prohibiciones y limitaciones" },
    {
      kind: "paragraph",
      text: "Las siguientes actividades están expresamente prohibidas para los CoWorkers internos y externos:",
    },
    { kind: "bullet", text: "Usar materiales no permitidos por las Normas de Seguridad e Higiene." },
    {
      kind: "bullet",
      text: "Ejercer cualquier actividad que pueda considerarse peligrosa, insalubre o nociva, o que perturbe la actividad de los restantes CoWorkers.",
    },
    { kind: "bullet", text: "Usar el Espacio como Vivienda o cualquier otro uso no permitido." },
    {
      kind: "bullet",
      text: "Desarrollar cualquier profesión, comercio o actividad no previstos en los contratos de cesión o autorizados previamente o contrarios a la moral, al orden público o a las buenas costumbres, así como la organización de cualquier tipo de manifestaciones políticas, sindicales y/o religiosas.",
    },
    { kind: "bullet", text: "Atacar verbal o físicamente a otros usuarios del espacio." },
    {
      kind: "bullet",
      text: "Acceder a servicios, ordenadores, cuentas o redes a las que el coworker no tenga derecho de uso.",
    },
    {
      kind: "bullet",
      text: "Perturbar el ambiente mediante ruidos, vibraciones, olores, temperaturas o cualquier otra causa que pudiera afectar o producir molestias al resto de CoWorkers.",
    },
    { kind: "subheading", text: "Propiedad intelectual" },
    {
      kind: "paragraph",
      text: "El coworker interno y externo accede a saber de antemano que puede estar expuesto a conocer información confidencial, por lo que se compromete a:",
    },
    {
      kind: "bullet",
      text: "No divulgar, reproducir, entregar, copiar o plagiar la información confidencial a terceras personas por cualquier medio oral, escrito, telemático o electrónico, o a utilizarla para fines distintos a los acordados con su propietario de forma previa.",
    },
    {
      kind: "bullet",
      text: "No usar la información confidencial de forma directa o indirecta de forma que sea en detrimento del usuario legal de dicha información.",
    },
    {
      kind: "paragraph",
      text: "Cualquier información será de la propiedad del usuario legal de la misma.",
    },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL no se hará responsable de cualquier daño o perjuicio que el usuario reciba con relación a la confidencialidad de sus datos, sin embargo, hará lo posible para hacer llegar a la parte afectada información que le solicite para cubrir cualquier aspecto legal.",
    },
    { kind: "subheading", text: "Horario y acceso de visitantes" },
    {
      kind: "paragraph",
      text: "El horario de apertura al público es de lunes a viernes de 10.00 a 14.00 y de 15.30 a 20.00 de la tarde. No obstante, en casos excepcionales, en caso de que se celebre algún tipo de evento autorizado por la dirección del Espacio es posible aumentar la franja horaria de acceso al público.",
    },
    {
      kind: "paragraph",
      text: "El horario de acceso a los puestos de trabajo para los CoWorkers internos es de 8.30 a 20.00 horas de lunes a viernes y el sábado de 10 a 14.00 horas.",
    },
    {
      kind: "paragraph",
      text: "El horario de uso de las tres salas para los coworkers internos es de lunes a viernes de 9:00 a 22:00 horas, y sábados de 10:00 a 14:00h.",
    },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL se reserva el derecho a modificar dichos horarios, previo aviso a los usuarios.",
    },
    {
      kind: "paragraph",
      text: "Además, las salas de uso común se podrán utilizar por coworkers externos siempre bajo reserva.",
    },
    {
      kind: "paragraph",
      text: "Cualquier acceso fuera de este horario será previa autorización de la dirección.",
    },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL se reserva el derecho a denegar la admisión de cualquier persona cuya presencia pueda ser considerada perjudicial para la seguridad, reputación e intereses del mismo, de la propiedad o de los CoWorkers.",
    },
    { kind: "subheading", text: "Zonas de uso común" },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL dispone de las siguientes zonas de uso común:",
    },
    { kind: "bullet", text: "Salas de reunión." },
    { kind: "bullet", text: "Un Office." },
    { kind: "bullet", text: "Un Vestíbulo de Entrada." },
    { kind: "bullet", text: "2 Aseos mixtos." },
    {
      kind: "paragraph",
      text: "Cada CoWorker interno tendrá acceso libre al uso de todas estas zonas comunes, conforme a su destino, siempre y cuando no impida con ello los mismos derechos de los restantes CoWorkers y su buen funcionamiento. El uso de estas zonas se basará siempre en la premisa de no perturbar el trabajo del resto de usuarios del coworking.",
    },
    {
      kind: "paragraph",
      text: "El coworker externo tendrá libre acceso a las siguientes zonas comunes:",
    },
    { kind: "bullet", text: "Vestíbulo de Entrada." },
    { kind: "bullet", text: "2 Aseos mixtos." },
    { kind: "bullet", text: "Office." },
    {
      kind: "bullet",
      text: "Sala que decide utilizar durante el periodo de tiempo que abona previamente a la dirección del Espacio.",
    },
    { kind: "subheading", text: "Salas de reunión" },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Dong dispone de diversas salas de reunión con distinta capacidad.",
    },
    {
      kind: "paragraph",
      text: "Cada coworker interno puede disfrutar sin coste de unas horas semanales de uso. Es necesario solicitar reserva previa a través de google calendar. En caso de que se superen las horas semanales gratuitas puede solicitar, previa reserva, un incremento de horas debiendo abonar la tarifa de uso de sala correspondiente a un coworker externo con un 50% de descuento. No obstante, si la sala no está ocupada es posible utilizarla sin reserva previa.",
    },
    {
      kind: "paragraph",
      text: "En caso de que el coworker interno reserve una sala y finalmente se cancele rogamos informe lo antes posible por teléfono (610602012/ 655081790), vía email (info@espacioarroelo.es) ó directamente a las gestoras en persona para poder cederla al resto de coworkers.",
    },
    {
      kind: "paragraph",
      text: "Por su parte, el espacio podrá ser utilizado para eventos por coworkers externos, previa reserva y acogiéndose al Manual de Uso. Se reserva por teléfono, mail o presencialmente y se abona con carácter previo al uso de la sala. En caso de cancelación de la reserva es preciso informar con 24 horas de antelación presencialmente a las gestoras del espacio, por teléfono (610602012/ 655081790) o vía email (coworkingpontevedra@gmail.com). Tanto los CoWorkers internos como externos pueden disponer sin coste de proyector, pantalla, puntero y pizarras portátiles, debiendo informar y hacer reserva de los mismos con carácter previo a las gestoras del espacio, para preparar el material.",
    },
    { kind: "subheading", text: "Office" },
    {
      kind: "paragraph",
      text: "Existe un office, de libre disposición para los CoWorkers internos y externos. Dispone de nevera, microondas, calentador de agua y cafetera eléctrica.",
    },
    {
      kind: "paragraph",
      text: "Todos los CoWorkers internos y externos harán un uso responsable y respetuoso de las instalaciones. El uso de los utensilios de menaje y cocina (vasos, tazas, platos…) conlleva la limpieza y colocación de los mismos una vez usados.",
    },
    { kind: "subheading", text: "Mantenimiento y limpieza" },
    {
      kind: "paragraph",
      text: "Los CoWorkers internos y externos deberán mantener en todo momento los Puestos de Trabajo, las salas, zonas comunes, accesorios y equipamiento en buen estado de funcionamiento y presentación.",
    },
    {
      kind: "paragraph",
      text: "Las Zonas Comunes y Puestos de Trabajo se mantendrán siempre en buen estado de limpieza. Dichos trabajos serán realizados por Espacio Arroelo Coworking SL con la periodicidad que estime oportuno.",
    },
    { kind: "subheading", text: "Llamadas de teléfono" },
    {
      kind: "paragraph",
      text: "Los CoWorkers internos y externos deberán aplicar el Sentido Común como no hablar en tono alto, evitar discusiones o palabras fuera de lugar. Para llamadas confidenciales o de larga duración se recomienda dirigirse a cualquier de las salas.",
    },
    { kind: "subheading", text: "Impresora/fotocopiadora" },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL pone a disposición de los CoWorkers internos y externos un Máquina Impresora Fotocopiadora. Se liquidará como suplido en facturación independiente paralelamente a la liquidación mensual de la renta fijada.",
    },
    {
      kind: "paragraph",
      text: "El papel suministrado en la fotocopiadora es de uso exclusivo para impresión no así para otro uso que precise el coworker.",
    },
    { kind: "subheading", text: "ADSL / Wi-Fi" },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL dispone de ADSL WiFi, proporcionado por la empresa R, gratuito e ilimitado a libre disposición de los CoWorkers internos y externos.",
    },
    { kind: "subheading", text: "Recomendaciones, orden y limpieza" },
    { kind: "bullet", text: "Respeta el espacio y déjalo tal y como lo encuentras." },
    {
      kind: "bullet",
      text: "No dejes objetos personales desperdigados o desatendidos en las zonas comunes.",
    },
    {
      kind: "bullet",
      text: "Office y comida: Mantén el fregadero vacío y limpia cada vez que utilices algo (vajilla, mesas, manteles, microondas,…).",
    },
    {
      kind: "bullet",
      text: "Los tupper y otros recipientes vacíos no deben permanecer almacenados en los espacios comunes tras su uso.",
    },
    {
      kind: "bullet",
      text: "Por lo general, intenta no hacer ruido y habla bajo en las zonas de trabajo comunes.",
    },
    {
      kind: "bullet",
      text: "Haz un uso legal y racional de Internet. Por supuesto, puedes descargarte (legalmente) aplicaciones y contenidos, pero con mesura.",
    },
    {
      kind: "bullet",
      text: "Para fumar debes salir fuera o a la terraza del espacio, y depositar las colillas en el lugar habilitado para ello.",
    },
    {
      kind: "bullet",
      text: "Intenta mantener un “quid-pro-quo” con los miembros del Espacio. Eres libre de traer lo que quieras para compartir con el resto…",
    },
    { kind: "subheading", text: "Sostenibilidad" },
    {
      kind: "paragraph",
      text: "La calefacción se programa diariamente en los espacios de CoWorkers de 8.00 a 13.00 y de 15.00 a 19.00.",
    },
    {
      kind: "bullet",
      text: "Colabora apagando las luces de zonas, espacios o aparatos que no están siendo utilizados (incluso si no los has encendido tú).",
    },
    {
      kind: "bullet",
      text: "Apaga o al menos “suspende” la actividad de tus equipos, pantallas y dispositivos, cuando no los estés utilizando.",
    },
    { kind: "bullet", text: "Usa racionalmente el agua en el office y los baños." },
    {
      kind: "paragraph",
      text: "Disponemos de un botiquín de primeros auxilios en el aseo por si surge algún pequeño problema.",
    },
    {
      kind: "paragraph",
      text: "La renovación de los servicios es un privilegio, no un derecho. Las decisiones de los gestores al respecto de la permanencia o renovación de membresías o bonos son definitivas y concluyentes, y los pagos realizados previamente no serán reembolsables.",
    },
    { kind: "subheading", text: "Organización de eventos" },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL llevará a cabo una divulgación en medios de las actividades del espacio. Durante la celebración de las mismas realizaremos fotografías y/o videos para su difusión en nuestra red, web, blog y redes sociales. El coworker interno y externo que no esté conforme con este uso de imágenes en las que pueda aparecer deberá marcar la casilla de abajo. Se solicitará el permiso para el uso de las imágenes en especial cuando afecten a clientes de cada coworker.",
    },
    {
      kind: "check",
      label:
        "No consiento la utilización de imágenes en las que yo pueda aparecer para los fines descritos (coworker).",
      checked: options.record?.noConsienteImagenes ?? false,
    },
    { kind: "subheading", text: "Seguridad y vigilancia" },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL asume la responsabilidad en lo referente a la seguridad de los Puestos de Trabajo y Zonas Comunes, que pudieran ocasionarse a las personas, mercancías o cosas, en caso de incendio, robo y en general accidentes de cualquier tipo. No así en caso de hurto.",
    },
    {
      kind: "paragraph",
      text: "El coworker externo que use las salas del espacio se hace responsable de las personas que le acompañan en sus sesiones.",
    },
    {
      kind: "paragraph",
      text: "Espacio Arroelo Coworking SL se reserva el derecho a incorporar cuantas medidas de seguridad considere oportunas, sin previo aviso a los CoWorkers internos y externos, con el único fin de garantizar en todo momento la seguridad de los recursos humanos, materiales o de otro tipo que se encuentran en sus instalaciones.",
    },
    { kind: "subheading", text: "Modificación de las normas" },
    {
      kind: "paragraph",
      text: "Las presentes normas que todo coworker (interno y externo) del coworking está obligado a respetar y cumplir podrán ser objeto de modificación únicamente por parte de Espacio Arroelo Coworking SL con la finalidad de mejorar el servicio.",
    },
    {
      kind: "paragraph",
      text: "Afirmo haber leído y entendido los términos y condiciones y estar de acuerdo con ellos.",
    },
    { kind: "signatures" },
    {
      kind: "paragraph",
      text: options.record
        ? `Coworker: ${nombreCompleto || "_______________"}. Espacio Arroelo: África Rodríguez García. Fecha: ${options.record.fecha}.`
        : `Coworker: ${nombreCompleto || "_______________"}. Espacio Arroelo: África Rodríguez García. La fecha se añade al firmar.`,
    },
  ];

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
          return "Coworker / Espacio Arroelo / África Rodríguez García";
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
