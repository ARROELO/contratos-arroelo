"use client";

import { useEffect, useMemo, useState, type InputHTMLAttributes } from "react";
import { ContractDocument } from "@/components/contract-document";
import { SignaturePad } from "@/components/signature-pad";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BANK_ACCOUNT, buildContract } from "@/lib/contract";
import {
  formatAmount,
  formatPrecioWeb,
  isTariffId,
  ivaIncluido,
  parsePrecio,
  TARIFFS,
  type TariffId,
} from "@/lib/tariffs";
import { tariffPriceDrift, toReadyContract, validateFields, type ContractFields } from "@/lib/validate";
import { cn } from "cn";

const EMPTY: ContractFields = {
  nombre: "",
  apellido: "",
  dni: "",
  direccion: "",
  codigoPostal: "",
  email: "",
  precio: "",
  tarifaId: "",
};

type Signed = {
  downloadUrl: string;
  fechaFirma: string;
  email: string;
  nombre: string;
};

export function SignFlow() {
  const [fields, setFields] = useState<ContractFields>(EMPTY);
  const [acepta, setAcepta] = useState(false);
  const [noImagen, setNoImagen] = useState(false);
  const [firmaPng, setFirmaPng] = useState<string | null>(null);
  const [nombreEscrito, setNombreEscrito] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signed, setSigned] = useState<Signed | null>(null);

  const errors = validateFields(fields);
  const ready = toReadyContract(fields);
  const drift = tariffPriceDrift(fields.tarifaId, fields.precio);
  const hasSignature = Boolean(firmaPng) || nombreEscrito.trim().length >= 2;
  const canSign = Boolean(ready) && acepta && hasSignature;

  const blocks = useMemo(() => {
    if (!isTariffId(fields.tarifaId)) return null;
    const precio = parsePrecio(fields.precio);
    if (precio == null) return null;
    return buildContract(
      {
        nombre: fields.nombre,
        apellido: fields.apellido,
        dni: fields.dni,
        direccion: fields.direccion,
        codigoPostal: fields.codigoPostal,
        email: fields.email,
        tarifaId: fields.tarifaId,
        precioMasIva: precio,
      },
      { record: null, aceptaMarcada: acepta }
    );
  }, [acepta, fields]);

  function update<K extends keyof ContractFields>(key: K, value: ContractFields[K]) {
    setFields((current) => ({ ...current, [key]: value }));
    setSigned(null);
  }

  function chooseTariff(id: TariffId) {
    const tariff = TARIFFS.find((item) => item.id === id);
    setFields((current) => ({
      ...current,
      tarifaId: id,
      precio: tariff ? String(tariff.precioMasIva) : current.precio,
    }));
    setSigned(null);
  }

  async function submit() {
    setShowErrors(true);
    setError(null);
    if (submitting || !canSign || !ready) return;
    setSubmitting(true);
    try {
      const response = await fetch("/api/contratos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...fields,
          acepta: true,
          firmaPng,
          nombreEscrito: nombreEscrito.trim() || null,
          noConsienteImagenes: noImagen,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        downloadUrl?: string;
        contract?: { fechaFirma: string };
      };
      if (!response.ok || !data.downloadUrl || !data.contract) {
        setError(data.error ?? "No se ha podido firmar el contrato.");
        return;
      }
      setSigned({
        downloadUrl: data.downloadUrl,
        fechaFirma: data.contract.fechaFirma,
        email: ready.email,
        nombre: ready.nombre,
      });
    } catch {
      setError("No hay conexión con la aplicación local. Comprueba que sigue en marcha.");
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    if (!signed) return;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [signed]);

  if (signed) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
        <div className="mb-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-espacio-arroelo.png"
            alt="Espacio Arroelo · Coworking Pontevedra"
            width={1025}
            height={588}
            className="h-auto w-40 bg-transparent sm:w-52"
          />
        </div>
        <p className="text-sm font-medium tracking-wide text-terracotta-deep uppercase">Todo listo</p>
        <h1 className="mt-2 font-serif text-3xl leading-tight text-ink sm:text-5xl">
          Gracias, {signed.nombre}
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink/80">
          Tu contrato ya está firmado. En unos minutos recibirás un correo en{" "}
          <span className="font-medium text-ink">{signed.email}</span> con el PDF y los pasos para hacer el
          primer ingreso.
        </p>

        <section className="mt-8 max-w-2xl" aria-labelledby="siguientes-pasos">
          <h2 id="siguientes-pasos" className="font-serif text-2xl text-ink">
            Qué ocurre ahora
          </h2>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-base leading-relaxed text-ink/80">
            <li>Revisa el email con tu contrato firmado.</li>
            <li>
              Realiza el primer pago a la cuenta Abanca{" "}
              <span className="font-medium text-ink">{BANK_ACCOUNT.iban.replace(/^Abanca\s+/, "")}</span>, a
              nombre de {BANK_ACCOUNT.titular}.
            </li>
            <li>Guarda el justificante: se exige factura acreditativa del pago.</li>
          </ol>
          <p className="mt-4 text-sm leading-relaxed text-ink/60">
            Firma registrada el {signed.fechaFirma}.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href={signed.downloadUrl} className={cn(buttonVariants(), "h-11 px-4")}>
              Descargar el PDF
            </a>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-espacio-arroelo.png"
          alt="Espacio Arroelo · Coworking Pontevedra"
          width={1025}
          height={588}
          className="h-auto w-40 bg-transparent sm:w-52"
        />
      </div>
      <h1 className="font-serif text-3xl leading-tight text-ink sm:text-5xl">Tu plaza en Arroelo</h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink/80">
        Cuéntanos quién eres, elige tu tarifa y revisa el contrato con calma antes de firmar.
      </p>

      <section className="mt-8" aria-labelledby="datos-titulo">
        <h2 id="datos-titulo" className="font-serif text-2xl text-ink">
          Tus datos
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field
            id="nombre"
            label="Nombre"
            value={fields.nombre}
            error={showErrors ? errors.nombre : undefined}
            autoComplete="given-name"
            onChange={(value) => update("nombre", value)}
          />
          <Field
            id="apellido"
            label="Apellido"
            value={fields.apellido}
            error={showErrors ? errors.apellido : undefined}
            autoComplete="family-name"
            onChange={(value) => update("apellido", value)}
          />
          <Field
            id="dni"
            label="DNI"
            value={fields.dni}
            error={showErrors ? errors.dni : undefined}
            autoComplete="off"
            hint="También vale NIE o CIF."
            onChange={(value) => update("dni", value)}
            className="sm:col-span-2"
          />
          <Field
            id="direccion"
            label="Dirección"
            value={fields.direccion}
            error={showErrors ? errors.direccion : undefined}
            autoComplete="street-address"
            onChange={(value) => update("direccion", value)}
            className="sm:col-span-2"
          />
          <Field
            id="codigoPostal"
            label="Código postal"
            value={fields.codigoPostal}
            error={showErrors ? errors.codigoPostal : undefined}
            inputMode="numeric"
            autoComplete="postal-code"
            onChange={(value) => update("codigoPostal", value)}
          />
          <Field
            id="email"
            label="Email"
            type="email"
            value={fields.email}
            error={showErrors ? errors.email : undefined}
            autoComplete="email"
            onChange={(value) => update("email", value)}
          />
        </div>
      </section>

      <section className="mt-10" aria-labelledby="tarifa-titulo">
        <h2 id="tarifa-titulo" className="font-serif text-2xl text-ink">
          Tarifa
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink/70">
          Precios de espacioarroelo.es en diciembre de 2026, sin IVA.
        </p>
        <div className="mt-4 grid gap-3" role="radiogroup" aria-label="Tarifa">
          {TARIFFS.map((tariff) => {
            const selected = fields.tarifaId === tariff.id;
            return (
              <button
                key={tariff.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => chooseTariff(tariff.id)}
                className={cn(
                  "rounded-xl border px-4 py-4 text-left transition-colors",
                  selected
                    ? "border-terracotta-deep bg-cream/70 ring-2 ring-terracotta-deep/40"
                    : "border-ink/10 bg-paper hover:border-terracotta/70"
                )}
              >
                <span className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-serif text-lg text-ink">{tariff.nombre}</span>
                  <span className="font-medium text-terracotta-deep">{formatPrecioWeb(tariff.precioMasIva)}</span>
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-ink/70">{tariff.resumen}</span>
              </button>
            );
          })}
        </div>
        {showErrors && errors.tarifaId ? (
          <p className="mt-2 text-sm text-destructive">{errors.tarifaId}</p>
        ) : null}

        <div className="mt-5 max-w-sm">
          <Label htmlFor="precio-final">Precio al mes (con IVA)</Label>
          <Input
            id="precio-final"
            readOnly
            value={
              parsePrecio(fields.precio) != null
                ? `${formatAmount(ivaIncluido(parsePrecio(fields.precio)!))} € IVA incluido`
                : ""
            }
            placeholder="Elige una tarifa"
            className="mt-2 h-11 text-base font-medium"
            aria-label="Precio al mes con IVA incluido"
          />
          {drift ? <p className="mt-2 text-sm text-terracotta-deep">{drift}</p> : null}
          {showErrors && errors.precio ? <p className="mt-2 text-sm text-destructive">{errors.precio}</p> : null}
        </div>
      </section>

      <section id="contrato" className="mt-10" aria-labelledby="contrato-titulo">
        <h2 id="contrato-titulo" className="font-serif text-2xl text-ink">
          Contrato
        </h2>
        {blocks ? (
          <div className="mt-4 rounded-2xl bg-paper px-4 py-6 shadow-sm ring-1 ring-ink/10 sm:px-8">
            <ContractDocument blocks={blocks} signatureUrl={firmaPng} typedName={nombreEscrito} />
          </div>
        ) : (
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>El contrato aparece al elegir la tarifa</CardTitle>
              <CardDescription>
                Hace falta una tarifa y un precio para insertar el importe. El resto de huecos se rellenan a medida que
                escribes.
              </CardDescription>
            </CardHeader>
          </Card>
        )}
      </section>

      <section id="firmar" className="mt-10 mb-16" aria-labelledby="firma-titulo">
        <h2 id="firma-titulo" className="font-serif text-2xl text-ink">
          Aceptación y firma
        </h2>
        <label
          className={cn(
            "mt-4 flex cursor-pointer items-start gap-3 rounded-xl bg-mist px-4 py-4",
            showErrors && !acepta && "ring-2 ring-destructive"
          )}
        >
          <Checkbox
            checked={acepta}
            onCheckedChange={(checked) => {
              setAcepta(checked);
              setSigned(null);
            }}
            className="mt-0.5 size-5"
            aria-label="He leído y acepto las condiciones"
          />
          <span className="text-base leading-snug">
            He leído y acepto las condiciones del contrato y el Manual de uso de la wiki de Arroelo.
          </span>
        </label>
        {showErrors && !acepta ? (
          <p className="mt-2 text-sm text-destructive">Marca la casilla para poder firmar.</p>
        ) : null}

        <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl border border-ink/10 px-4 py-4">
          <Checkbox
            checked={noImagen}
            onCheckedChange={(checked) => {
              setNoImagen(checked);
              setSigned(null);
            }}
            className="mt-0.5 size-5"
          />
          <span className="text-sm leading-relaxed text-ink/80">
            No consiento la utilización de imágenes en las que yo pueda aparecer para los fines descritos en el contrato.
            Esta casilla es opcional.
          </span>
        </label>

        <div className="mt-6">
          <Label htmlFor="nombre-firma">Nombre escrito como firma</Label>
          <Input
            id="nombre-firma"
            value={nombreEscrito}
            onChange={(event) => {
              setNombreEscrito(event.target.value);
              setSigned(null);
            }}
            className="mt-2 h-11 text-base"
            placeholder="Tu nombre y apellido"
            autoComplete="name"
          />
        </div>

        <div className="mt-4">
          <p className="mb-2 text-sm font-medium">Firma dibujada</p>
          <SignaturePad
            onChange={(value) => {
              setFirmaPng(value);
              setSigned(null);
            }}
          />
          {showErrors && !hasSignature ? (
            <p className="mt-2 text-sm text-destructive">Dibuja la firma o escribe tu nombre.</p>
          ) : null}
        </div>

        {error ? (
          <p className="mt-3 text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <Button type="button" className="mt-5 h-12 px-5 text-base" disabled={submitting} onClick={() => void submit()}>
          {submitting ? "Generando el PDF…" : "Firmar y generar el PDF"}
        </Button>
      </section>
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  type = "text",
  autoComplete,
  inputMode,
  className,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  type?: string;
  autoComplete?: string;
  inputMode?: InputHTMLAttributes<HTMLInputElement>["inputMode"];
  className?: string;
}) {
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        inputMode={inputMode}
        aria-invalid={Boolean(error)}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 h-11 text-base"
      />
      {hint && !error ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
      {error ? <p className="mt-1 text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
