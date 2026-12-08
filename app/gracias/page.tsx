"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { BANK_ACCOUNT } from "@/lib/contract";
import { GRACIAS_STORAGE_KEY, type GraciasPayload } from "@/lib/gracias";
import { cn } from "cn";

export default function GraciasPage() {
  const [signed, setSigned] = useState<GraciasPayload | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(GRACIAS_STORAGE_KEY);
      if (!raw) return;
      setSigned(JSON.parse(raw) as GraciasPayload);
    } catch {
      setSigned(null);
    }
  }, []);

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
        {signed ? `Gracias, ${signed.nombre}` : "Gracias"}
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink/80">
        {signed ? (
          <>
            Tu contrato ya está firmado. En unos minutos recibirás un correo en{" "}
            <span className="font-medium text-ink">{signed.email}</span> con el PDF y los pasos para hacer el
            primer ingreso.
          </>
        ) : (
          <>
            Tu contrato ya está firmado. En unos minutos recibirás un correo con el PDF y los pasos para hacer el
            primer ingreso.
          </>
        )}
      </p>

      <section className="mt-8 max-w-2xl" aria-labelledby="siguientes-pasos">
        <h2 id="siguientes-pasos" className="font-serif text-2xl text-ink">
          Qué ocurre ahora
        </h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-base leading-relaxed text-ink/80">
          <li>Revisa el email con tu contrato firmado.</li>
          <li>
            Realiza el primer pago a la cuenta Abanca{" "}
            <span className="font-medium text-ink">{BANK_ACCOUNT.iban.replace(/^Abanca\s+/, "")}</span>, a nombre
            de {BANK_ACCOUNT.titular}.
          </li>
          <li>Guarda el justificante: se exige factura acreditativa del pago.</li>
        </ol>
        {signed ? (
          <p className="mt-4 text-sm leading-relaxed text-ink/60">Firma registrada el {signed.fechaFirma}.</p>
        ) : null}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          {signed?.downloadUrl ? (
            <a href={signed.downloadUrl} className={cn(buttonVariants(), "h-11 px-4")}>
              Descargar el PDF
            </a>
          ) : null}
          <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "h-11 px-4")}>
            Volver al inicio
          </Link>
        </div>
      </section>
    </div>
  );
}
