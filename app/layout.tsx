import type { Metadata } from "next";
import { Lora, Source_Sans_3 } from "next/font/google";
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
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
