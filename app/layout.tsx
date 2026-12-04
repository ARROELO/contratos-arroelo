import type { Metadata } from "next";
import { Lora, Source_Sans_3 } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-source-sans",
});

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-lora",
});

export const metadata: Metadata = {
  title: "Contrato de coworking · Espacio Arroelo",
  description:
    "Firma local del contrato de prestación de servicios de Espacio Arroelo, en Pontevedra. No está publicada.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${sourceSans.variable} ${lora.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-fog text-ink">
        <header className="border-b border-ink/10 bg-fog/90">
          <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <Link href="/" className="min-w-0">
              <span className="block font-serif text-xl leading-none text-ink">Espacio Arroelo</span>
              <span className="mt-1 block text-sm text-ink/60">Cobián Roffignac 6, Pontevedra</span>
            </Link>
            <nav className="flex shrink-0 gap-4 text-sm">
              <Link href="/" className="text-ink/80 hover:text-ink">
                Firmar
              </Link>
              <Link href="/archivo" className="text-ink/80 hover:text-ink">
                Archivo
              </Link>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
