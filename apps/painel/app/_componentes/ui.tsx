import type { ComponentProps, ReactNode } from "react";

export function Cartao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="mb-6 text-xl font-bold">{titulo}</h1>
        {children}
      </div>
    </main>
  );
}

export function Campo({ rotulo, dica, ...props }: { rotulo: string; dica?: string } & ComponentProps<"input">) {
  const id = props.id ?? props.name;
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        {rotulo}
      </label>
      <input
        {...props}
        id={id}
        aria-describedby={dica ? `${id}-dica` : undefined}
        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base outline-none focus:border-slate-600 focus:ring-2 focus:ring-slate-300 sm:text-sm"
      />
      {dica && (
        <p id={`${id}-dica`} className="mt-1 text-xs text-slate-500">
          {dica}
        </p>
      )}
    </div>
  );
}

export function Botao({ secundario, className = "", ...props }: { secundario?: boolean } & ComponentProps<"button">) {
  const cor = secundario ? "border border-slate-300 bg-white text-slate-800" : "bg-slate-800 text-white";
  return <button {...props} className={`min-h-11 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60 ${cor} ${className}`} />;
}

export function Aviso({ tipo, children }: { tipo: "erro" | "ok"; children: ReactNode }) {
  const cor = tipo === "erro" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800";
  const texto = children ? <p className={`mb-4 rounded-lg px-3 py-2 text-sm break-words ${cor}`}>{children}</p> : null;
  // O contêiner de status fica montado mesmo vazio, para o leitor de tela anunciar o texto quando ele chega.
  if (tipo === "ok") return <div role="status">{texto}</div>;
  return texto && <div role="alert">{texto}</div>;
}
