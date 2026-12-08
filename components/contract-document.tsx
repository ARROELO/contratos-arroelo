import type { ContractBlock } from "@/lib/contract";
import { MANUAL_WIKI_URL } from "@/lib/contract";

function LinkedText({ text }: { text: string }) {
  if (!text.includes(MANUAL_WIKI_URL) && !text.includes("wiki.espacioarroelo.es")) {
    return <>{text}</>;
  }
  const parts = text.split(/(https:\/\/wiki\.espacioarroelo\.es\/?)/g);
  return (
    <>
      {parts.map((part, index) =>
        /^https:\/\/wiki\.espacioarroelo\.es\/?$/.test(part) ? (
          <a
            key={index}
            href={MANUAL_WIKI_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-terracotta-deep underline underline-offset-2 hover:text-ink"
          >
            {part}
          </a>
        ) : (
          <span key={index}>{part}</span>
        )
      )}
    </>
  );
}

export function ContractDocument({
  blocks,
  signatureUrl,
  typedName,
}: {
  blocks: ContractBlock[];
  signatureUrl: string | null;
  typedName: string;
}) {
  return (
    <article className="font-serif text-[17px] leading-relaxed text-ink">
      {blocks.map((block, index) => {
        if (block.kind === "title") {
          return (
            <h2 key={index} className="mb-3 text-2xl leading-tight font-semibold tracking-tight">
              {block.text}
            </h2>
          );
        }
        if (block.kind === "heading") {
          return (
            <h3 key={index} className="mt-8 mb-3 text-xl leading-snug font-semibold">
              {block.text}
            </h3>
          );
        }
        if (block.kind === "subheading") {
          return (
            <h4 key={index} className="mt-5 mb-2 text-[17px] font-semibold">
              {block.text}
            </h4>
          );
        }
        if (block.kind === "field") {
          return (
            <p key={index} className="my-1">
              <span className="font-semibold">{block.label}: </span>
              <span className={block.filled ? "bg-cream/80 px-1" : "text-muted-foreground"}>
                {block.value}
              </span>
            </p>
          );
        }
        if (block.kind === "bullet") {
          return (
            <p key={index} className="my-1 pl-4">
              <span className="mr-2 text-terracotta-deep">•</span>
              <LinkedText text={block.text} />
            </p>
          );
        }
        if (block.kind === "check") {
          return (
            <p key={index} className="my-3 rounded-lg bg-mist px-3 py-2">
              <span className="mr-2 font-semibold">{block.checked ? "[X]" : "[ ]"}</span>
              {block.label}
            </p>
          );
        }
        if (block.kind === "signatures") {
          return (
            <div key={index} className="my-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-ink/10 bg-fog p-4">
                <p className="text-sm font-semibold tracking-wide uppercase">Persona firmante</p>
                {signatureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={signatureUrl} alt="Firma dibujada" className="mt-3 h-20 w-full object-contain" />
                ) : null}
                {typedName.trim() ? (
                  <p className="mt-3 text-2xl italic">{typedName.trim()}</p>
                ) : (
                  <p className="mt-3 text-sm text-muted-foreground">La firma aparece aquí al dibujarla o al escribir el nombre.</p>
                )}
              </div>
              <div className="rounded-xl border border-ink/10 bg-fog p-4">
                <p className="text-sm font-semibold tracking-wide uppercase">Espacio Arroelo</p>
                <p className="mt-3 text-lg">África Rodríguez García</p>
              </div>
            </div>
          );
        }
        return (
          <p key={index} className="my-2">
            <LinkedText text={block.text} />
          </p>
        );
      })}
    </article>
  );
}
