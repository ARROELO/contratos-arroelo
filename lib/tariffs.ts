/** Tarifas publicadas en espacioarroelo.es/tarifas en diciembre de 2026. Sin bonos de días sueltos. */
export const IVA_RATE = 0.21;

export const TARIFF_IDS = [
  "jornada-completa",
  "sala-exclusiva",
  "media-manana",
  "media-tarde",
  "exclusiva-leroy",
] as const;

export type TariffId = (typeof TARIFF_IDS)[number];

export type Tariff = {
  id: TariffId;
  nombre: string;
  resumen: string;
  /** Euros al mes, antes de IVA. */
  precioMasIva: number;
  /** Total al mes con IVA cuando es un importe redondo y 1,21 × base no lo da exacto. */
  precioIvaIncluido?: number;
};

export const TARIFFS: Tariff[] = [
  {
    id: "jornada-completa",
    nombre: "Jornada completa",
    resumen:
      "Mesa exclusiva en espacio compartido, en jornada completa, con acceso 24/7. Horario ilimitado de reserva de salas de reunión.",
    precioMasIva: 200,
  },
  {
    id: "sala-exclusiva",
    nombre: "Sala exclusiva",
    resumen:
      "Sala privada dentro de Arroelo, con acceso 24 horas. Horario ilimitado de reserva de salas de reunión.",
    precioMasIva: 400,
  },
  {
    id: "media-manana",
    nombre: "Media jornada de mañana (8:00–15:00)",
    resumen:
      "De 8:00 a 15:00. 8 horas de reserva de sala de reunión a la semana. El puesto no es permanente.",
    precioMasIva: 110,
  },
  {
    id: "media-tarde",
    nombre: "Media jornada de tarde (15:00–22:00)",
    resumen:
      "De 15:00 a 22:00. 8 horas de reserva de sala de reunión a la semana. El puesto no es permanente.",
    precioMasIva: 100,
  },
  {
    id: "exclusiva-leroy",
    nombre: "Tarifa exclusiva Leroy",
    resumen: "Tres días a la semana.",
    precioMasIva: 82.64,
    precioIvaIncluido: 100,
  },
];

export function tariffById(id: string): Tariff | undefined {
  return TARIFFS.find((tariff) => tariff.id === id);
}

export function isTariffId(id: string): id is TariffId {
  return (TARIFF_IDS as readonly string[]).includes(id);
}

export function ivaIncluido(precioMasIva: number): number {
  const fijo = TARIFFS.find(
    (tariff) => tariff.precioIvaIncluido !== undefined && tariff.precioMasIva === precioMasIva
  );
  if (fijo?.precioIvaIncluido !== undefined) return fijo.precioIvaIncluido;
  return Math.round(precioMasIva * (1 + IVA_RATE) * 100) / 100;
}

export function formatAmount(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const hasDecimals = Math.round(rounded * 100) % 100 !== 0;
  return new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rounded);
}

/** Como en la web: «200 € + IVA / mes». */
export function formatPrecioWeb(precioMasIva: number): string {
  return `${formatAmount(precioMasIva)} € + IVA / mes`;
}

export function formatPrecioIvaIncluido(precioMasIva: number): string {
  return `${formatAmount(ivaIncluido(precioMasIva))} € IVA incluido`;
}

/** Redacción del precio dentro de la cláusula cuarta. */
export function formatPrecioClausula(precioMasIva: number): string {
  const base = formatAmount(precioMasIva);
  const incluido = formatAmount(ivaIncluido(precioMasIva));
  return `${base} euros + IVA (${incluido} euros IVA incluido)`;
}

export function parsePrecio(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, "").replace("€", "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0 || value > 99999) return null;
  return Math.round(value * 100) / 100;
}
