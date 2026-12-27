import { notFound } from "next/navigation";
import { listarConvites } from "@mypet/plataforma/convites";
import { dominiosDaLoja } from "@mypet/plataforma/lojas";
import { listarMembros } from "@mypet/plataforma/membros";
import { pode } from "@mypet/plataforma/permissoes";
import { exigirAcesso } from "@/lib/sessao";
import { AreaMantida, CampoMantido, SelecaoMantida } from "../../../_componentes/campo-mantido";
import { FormAcao } from "../../../_componentes/form-acao";
import { cancelarConviteDaLoja, convidar, mudarPapel, mudarSituacaoDaLoja, mudarUsuario, novaSenha, remover, renomear, salvarDominios } from "./actions";
import { ComAvisoDeRemocao, Remover } from "./usuarios";

const VALIDADE = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const SECAO = "mb-6 rounded-xl border border-slate-200 bg-white p-4 sm:p-6";

export default async function Configuracoes({ params }: PageProps<"/lojas/[slug]/configuracoes">) {
  const { slug } = await params;
  const acesso = await exigirAcesso(slug);
  if (!pode(acesso.papel, "loja.renomear")) notFound();
  const [membros, convites, dominios] = await Promise.all([
    listarMembros(acesso),
    listarConvites(acesso),
    dominiosDaLoja(acesso.loja.id),
  ]);
  const geral = pode(acesso.papel, "usuario.desativar");
  const suspensa = acesso.loja.situacao === "suspensa";

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Configurações</h1>

      <section className={SECAO}>
        <h2 className="mb-4 font-semibold">Nome da loja</h2>
        <FormAcao acao={renomear.bind(null, slug)} botao="Salvar nome">
          <CampoMantido rotulo="Nome" name="nome" defaultValue={acesso.loja.nome} required maxLength={80} />
        </FormAcao>
      </section>

      <section className={SECAO}>
        <h2 className="mb-4 font-semibold">Usuários</h2>
        <ComAvisoDeRemocao>
          <ul className="mb-6 divide-y divide-slate-200">
            {membros.map((m) => {
              const outroPapel = m.papel === "dono" ? "operador" : "dono";
              // O acesso geral continua entrando mesmo sem o vínculo, então não perde nada.
              const perdeAcesso = m.usuarioId === acesso.usuarioId && acesso.papel !== "geral";
              return (
                <li key={m.usuarioId} className="py-4 break-words">
                  <p className="font-medium">{m.nome}</p>
                  <p className="mb-3 text-sm text-slate-500">
                    {m.email} · {m.papel === "dono" ? "Dono" : "Operador"}
                    {m.situacao === "inativo" && " · Desativado"}
                  </p>
                  {/* Os botões ficam lado a lado; avisos e links de todos vêm depois, em linha inteira. */}
                  <div className="flex flex-wrap items-start gap-x-2 [&>form]:contents [&>form>*]:order-1 [&>form>*]:w-full [&>form>button]:order-none [&>form>button]:mb-2 [&>form>button]:w-auto [&>form>div:empty]:sr-only">
                    <FormAcao
                      acao={mudarPapel.bind(null, slug, m.usuarioId, outroPapel)}
                      botao={m.papel === "dono" ? "Tornar operador" : "Tornar dono"}
                      secundario
                      avisoAbaixo
                      confirmar={
                        perdeAcesso && outroPapel === "operador"
                          ? "Você vai perder o acesso às configurações desta loja."
                          : `Tornar ${m.nome} ${outroPapel} desta loja?`
                      }
                    />
                    <Remover
                      botao="Remover da loja"
                      mensagem={`Acesso de ${m.nome} removido.`}
                      acao={remover.bind(null, slug, m.usuarioId)}
                      confirmar={
                        perdeAcesso ? "Remover o seu próprio acesso? Você vai perder o acesso a esta loja." : `Remover ${m.nome} desta loja?`
                      }
                    />
                    {geral && (
                      <>
                        <FormAcao acao={novaSenha.bind(null, slug, m.usuarioId)} botao="Gerar link de senha" secundario avisoAbaixo />
                        <FormAcao
                          acao={mudarUsuario.bind(null, slug, m.usuarioId, m.situacao === "ativo" ? "inativo" : "ativo")}
                          botao={m.situacao === "ativo" ? "Desativar" : "Reativar"}
                          secundario
                          avisoAbaixo
                          confirmar={m.situacao === "ativo" ? `Desativar ${m.nome} em todas as lojas?` : undefined}
                        />
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </ComAvisoDeRemocao>
        <h3 className="mb-3 text-sm font-semibold">Convidar</h3>
        <FormAcao acao={convidar.bind(null, slug)} botao="Criar convite">
          <CampoMantido rotulo="E-mail" name="email" type="email" required />
          <label htmlFor="papel" className="mb-1 block text-sm font-medium text-slate-700">
            Perfil
          </label>
          <SelecaoMantida id="papel" name="papel" defaultValue="operador" className="mb-4 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base sm:text-sm">
            <option value="operador">Operador</option>
            <option value="dono">Dono</option>
          </SelecaoMantida>
        </FormAcao>
        <h3 className="mt-6 mb-3 text-sm font-semibold">Convites pendentes</h3>
        <ComAvisoDeRemocao>
          {convites.length === 0 && <p className="text-sm text-slate-500">Nenhum convite pendente.</p>}
          <ul className="divide-y divide-slate-200">
            {convites.map((c) => (
              <li key={c.id} className="py-4 break-words">
                <p className="font-medium">{c.email}</p>
                <p className="mb-3 text-sm text-slate-500">
                  {c.papel === "dono" ? "Dono" : "Operador"} · Vale até {VALIDADE.format(c.expiraEm)}
                </p>
                <Remover
                  botao="Cancelar"
                  mensagem={`Convite de ${c.email} cancelado.`}
                  acao={cancelarConviteDaLoja.bind(null, slug, c.id)}
                  confirmar={`Cancelar o convite de ${c.email}? O link deixa de funcionar.`}
                />
              </li>
            ))}
          </ul>
        </ComAvisoDeRemocao>
      </section>

      {pode(acesso.papel, "loja.dominios") && (
        <section className={SECAO}>
          <h2 className="mb-4 font-semibold">Domínios</h2>
          <FormAcao acao={salvarDominios.bind(null, slug)} botao="Salvar domínios">
            <label htmlFor="dominios" className="mb-1 block text-sm font-medium text-slate-700">
              Um por linha; o primeiro é o principal
            </label>
            <AreaMantida
              id="dominios"
              name="dominios"
              rows={3}
              defaultValue={dominios.map((d) => d.dominio).join("\n")}
              className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
            />
          </FormAcao>
        </section>
      )}

      {pode(acesso.papel, "loja.suspender") && (
        <section className={SECAO}>
          <h2 className="mb-4 font-semibold">Situação</h2>
          <FormAcao
            acao={mudarSituacaoDaLoja.bind(null, slug, suspensa ? "ativa" : "suspensa")}
            botao={suspensa ? "Reativar loja" : "Suspender loja"}
            secundario
            confirmar={suspensa ? undefined : "Suspender? Donos e operadores perdem o acesso ao painel."}
          />
        </section>
      )}
    </>
  );
}
