import {
  isTariffId,
  parsePrecio,
  tariffById,
  type TariffId,
} from "@/lib/tariffs";

const DNI_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

export type ContractFields = {
  nombre: string;
  apellido: string;
  dni: string;
  direccion: string;
  codigoPostal: string;
  email: string;
  precio: string;
  tarifaId: string;
};

export type FieldErrors = Partial<Record<keyof ContractFields, string>>;

export function normalizeId(raw: string): string {
  return raw.toUpperCase().replace(/[\s.-]/g, "");
}

export function isValidDniNieOrCif(raw: string): boolean {
  const value = normalizeId(raw);
  const dni = value.match(/^(\d{8})([A-Z])$/);
  if (dni) {
    return DNI_LETTERS[Number(dni[1]) % 23] === dni[2];
  }
  const nie = value.match(/^([XYZ])(\d{7})([A-Z])$/);
  if (nie) {
    const prefix = { X: "0", Y: "1", Z: "2" }[nie[1] as "X" | "Y" | "Z"];
    return DNI_LETTERS[Number(prefix + nie[2]) % 23] === nie[3];
  }
  return /^[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]$/.test(value);
}

export function validateFields(fields: ContractFields): FieldErrors {
  const errors: FieldErrors = {};
  if (fields.nombre.trim().length < 2) {
    errors.nombre = "Escribe el nombre.";
  }
  if (fields.apellido.trim().length < 2) {
    errors.apellido = "Escribe el apellido.";
  }
  if (!fields.dni.trim()) {
    errors.dni = "Escribe el DNI.";
  } else if (!isValidDniNieOrCif(fields.dni)) {
    errors.dni = "Revisa el DNI, NIE o CIF. Un DNI válido es, por ejemplo, 12345678Z.";
  }
  if (fields.direccion.trim().length < 5) {
    errors.direccion = "Escribe la dirección.";
  }
  if (!/^\d{5}$/.test(fields.codigoPostal.trim())) {
    errors.codigoPostal = "El código postal tiene 5 cifras.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())) {
    errors.email = "Revisa el email.";
  }
  if (!isTariffId(fields.tarifaId)) {
    errors.tarifaId = "Elige una de las cuatro tarifas.";
  }
  if (parsePrecio(fields.precio) == null) {
    errors.precio = "Escribe el precio en euros, sin IVA. Por ejemplo, 200.";
  }
  return errors;
}

export type ReadyContract = {
  nombre: string;
  apellido: string;
  dni: string;
  direccion: string;
  codigoPostal: string;
  email: string;
  tarifaId: TariffId;
  precioMasIva: number;
};

export function toReadyContract(fields: ContractFields): ReadyContract | null {
  if (Object.keys(validateFields(fields)).length > 0) return null;
  if (!isTariffId(fields.tarifaId)) return null;
  const precioMasIva = parsePrecio(fields.precio);
  if (precioMasIva == null) return null;
  return {
    nombre: fields.nombre.trim(),
    apellido: fields.apellido.trim(),
    dni: normalizeId(fields.dni),
    direccion: fields.direccion.trim(),
    codigoPostal: fields.codigoPostal.trim(),
    email: fields.email.trim(),
    tarifaId: fields.tarifaId,
    precioMasIva,
  };
}

export function tariffPriceDrift(tarifaId: string, precio: string): string | null {
  const tariff = tariffById(tarifaId);
  const amount = parsePrecio(precio);
  if (!tariff || amount == null || amount === tariff.precioMasIva) return null;
  return `La tarifa publicada es ${tariff.precioMasIva} € + IVA / mes. El precio que has escrito es otro, y es el que figurará en el contrato.`;
}
