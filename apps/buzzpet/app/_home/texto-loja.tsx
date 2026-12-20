import Link from "next/link";

export function TextoLoja() {
  return (
    <section className="mx-auto max-w-[1240px] px-4 py-12 text-center md:px-6 md:py-16">
      <h2 className="font-display text-[clamp(30px,3.8vw,44px)] text-cobalto-noite">Todo banho termina com estilo</h2>
      <p className="mx-auto mt-3 max-w-[60ch] text-[17px] text-[#3a3f50]">
        A BuzzPet vende laços e bandanas para pet shops e banho e tosa de todo o Brasil. O laço fecha o atendimento, o tutor posta a foto e o seu salão aparece. Tem pacote para cada tamanho de salão e a bandana da data para quem compra para o próprio pet.
      </p>
      <Link href="/categoria/lacos" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-cobalto px-6 font-bold text-white">Ver laços</Link>
    </section>
  );
}
