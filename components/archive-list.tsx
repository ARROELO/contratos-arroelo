"use client";

import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPrecioIvaIncluido, formatPrecioWeb } from "@/lib/tariffs";
import type { StoredContract } from "@/lib/store";

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; contracts: StoredContract[] };

export function ArchiveList() {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/contratos", { cache: "no-store" });
        if (!response.ok) throw new Error("load");
        const data = (await response.json()) as { contracts: StoredContract[] };
        if (!cancelled) setState({ status: "ready", contracts: data.contracts });
      } catch {
        if (!cancelled) setState({ status: "error" });
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <p className="text-sm font-medium tracking-wide text-terracotta-deep uppercase">Archivo local</p>
      <h1 className="mt-2 font-serif text-3xl leading-tight text-ink sm:text-4xl">Contratos firmados</h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink/75">
        Los PDF se guardan en este ordenador, en la carpeta <span className="font-medium">data/contratos</span> del
        proyecto. No se envían por correo y esta página no está publicada.
      </p>

      {state.status === "loading" ? (
        <p className="mt-8 text-muted-foreground">Cargando los contratos de este ordenador…</p>
      ) : null}

      {state.status === "error" ? (
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>No se ha podido abrir el archivo</CardTitle>
            <CardDescription>Vuelve a intentarlo. Si acabas de arrancar la aplicación, espera un momento.</CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      {state.status === "ready" && state.contracts.length === 0 ? (
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Todavía no hay contratos</CardTitle>
            <CardDescription>
              Cuando un coworker firme desde la página de inicio, el PDF aparecerá aquí para descargarlo.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      {state.status === "ready" && state.contracts.length > 0 ? (
        <ul className="mt-8 space-y-3">
          {state.contracts.map((contract) => (
            <li key={contract.id}>
              <Card>
                <CardHeader className="gap-1">
                  <CardTitle className="font-serif text-xl">
                    {contract.nombre} {contract.apellido}
                  </CardTitle>
                  <CardDescription>{contract.fechaFirma}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <dl className="grid gap-2 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-muted-foreground">DNI</dt>
                      <dd>{contract.dni}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Email</dt>
                      <dd className="break-all">{contract.email}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Tarifa</dt>
                      <dd>{contract.tarifaNombre}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Precio</dt>
                      <dd>
                        {formatPrecioWeb(contract.precioMasIva)}
                        <span className="text-muted-foreground"> · {formatPrecioIvaIncluido(contract.precioMasIva)}</span>
                      </dd>
                    </div>
                  </dl>
                  <p className="text-sm text-muted-foreground">
                    Aceptación marcada
                    {contract.firmaDibujada ? " · firma dibujada" : ""}
                    {contract.nombreEscrito ? ` · nombre escrito: ${contract.nombreEscrito}` : ""}
                    {contract.noConsienteImagenes ? " · no consiente el uso de imagen" : ""}
                  </p>
                  <a
                    href={`/api/contratos/${contract.id}`}
                    className={cn(buttonVariants(), "h-10 px-4")}
                  >
                    Descargar PDF
                  </a>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
