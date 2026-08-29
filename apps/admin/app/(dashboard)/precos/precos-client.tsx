"use client";

import { useActionState } from "react";
import {
  createRule,
  deleteRule,
  updateDefaultRule,
  updateRule,
  type RegionalPricingFormState,
} from "./actions";

export type RegionalPricingRow = {
  id: string;
  channel: string;
  uf: string | null;
  area: "capital" | "interior" | null;
  surcharge_pct: number | string;
};

const fieldClassName = "rounded-lg border border-slate-300 px-3 py-2 text-sm";
const primaryButtonClassName = "rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60";

function ChannelField() {
  return (
    <div>
      <label htmlFor="pricing-channel" className="mb-1 block text-xs font-medium text-slate-500">Canal: My Pet Brasil</label>
      <select id="pricing-channel" disabled defaultValue="mypetbrasil" className={fieldClassName}>
        <option value="mypetbrasil">My Pet Brasil</option>
      </select>
    </div>
  );
}

function DefaultRuleForm({ defaultRule }: { defaultRule: RegionalPricingRow | null }) {
  const [state, formAction, pending] = useActionState<RegionalPricingFormState, FormData>(
    async (_state, formData) => updateDefaultRule(formData),
    undefined,
  );

  return (
    <form action={formAction} className="mb-8 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <ChannelField />
      <div>
        <label htmlFor="default-surcharge" className="mb-1 block text-xs font-medium text-slate-500">Acréscimo nacional (%)</label>
        <input
          id="default-surcharge"
          name="surchargePct"
          type="number"
          min="0"
          step="0.01"
          required
          defaultValue={defaultRule?.surcharge_pct ?? 0}
          className={`${fieldClassName} w-36`}
        />
      </div>
      <button type="submit" disabled={pending} className={primaryButtonClassName}>
        {pending ? "Salvando…" : "Salvar padrão"}
      </button>
      {state?.error && <p className="w-full text-sm text-red-600">{state.error}</p>}
    </form>
  );
}

function ExceptionFields({
  formId,
  ufs,
  defaultRule,
}: {
  formId: string;
  ufs: readonly string[];
  defaultRule?: RegionalPricingRow;
}) {
  return (
    <>
      <select form={formId} name="uf" defaultValue={defaultRule?.uf ?? ""} required className={fieldClassName}>
        <option value="" disabled>UF</option>
        {ufs.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
      </select>
      <select form={formId} name="area" defaultValue={defaultRule?.area ?? "capital"} required className={fieldClassName}>
        <option value="capital">Capital</option>
        <option value="interior">Interior</option>
      </select>
      <input
        form={formId}
        name="surchargePct"
        type="number"
        min="0"
        step="0.01"
        required
        defaultValue={defaultRule?.surcharge_pct ?? 0}
        aria-label="Acréscimo percentual"
        className={`${fieldClassName} w-28`}
      />
    </>
  );
}

function ExistingExceptionRow({ rule, ufs }: { rule: RegionalPricingRow; ufs: readonly string[] }) {
  const [state, formAction, pending] = useActionState<RegionalPricingFormState, FormData>(updateRule, undefined);
  const formId = `update-rule-${rule.id}`;
  const deleteFormId = `delete-rule-${rule.id}`;

  return (
    <tr className="border-b border-slate-100">
      <td className="px-4 py-3">
        <form id={formId} action={formAction}>
          <input type="hidden" name="id" value={rule.id} />
        </form>
        <ExceptionFields formId={formId} ufs={ufs} defaultRule={rule} />
      </td>
      <td className="px-4 py-3">
        <button form={formId} type="submit" disabled={pending} className="rounded-lg border border-slate-300 px-3 py-1 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
          {pending ? "Salvando…" : "Salvar"}
        </button>
      </td>
      <td className="px-4 py-3">
        <form id={deleteFormId} action={deleteRule}>
          <input type="hidden" name="id" value={rule.id} />
        </form>
        <button form={deleteFormId} type="submit" className="rounded-lg px-3 py-1 text-sm font-semibold text-red-600 hover:bg-red-50">
          Remover
        </button>
      </td>
      <td className="px-4 py-3 text-sm text-red-600">{state?.error}</td>
    </tr>
  );
}

function NewExceptionRow({ ufs }: { ufs: readonly string[] }) {
  const [state, formAction, pending] = useActionState<RegionalPricingFormState, FormData>(createRule, undefined);
  const formId = "create-regional-rule";

  return (
    <tr className="bg-slate-50">
      <td className="px-4 py-3">
        <form id={formId} action={formAction}>
          <ExceptionFields formId={formId} ufs={ufs} />
        </form>
      </td>
      <td className="px-4 py-3" colSpan={2}>
        <button form={formId} type="submit" disabled={pending} className={primaryButtonClassName}>
          {pending ? "Adicionando…" : "＋ Adicionar exceção"}
        </button>
      </td>
      <td className="px-4 py-3 text-sm text-red-600">{state?.error}</td>
    </tr>
  );
}

export default function PrecosClient({
  defaultRule,
  exceptions,
  ufs,
}: {
  defaultRule: RegionalPricingRow | null;
  exceptions: RegionalPricingRow[];
  ufs: readonly string[];
}) {
  return (
    <div>
      <h1 className="mb-6 text-xl font-bold text-slate-800">Preços regionais</h1>
      <DefaultRuleForm defaultRule={defaultRule} />

      <h2 className="mb-3 text-lg font-semibold text-slate-800">Exceções por região</h2>
      <table className="w-full border-collapse overflow-hidden rounded-xl border border-slate-200 bg-white text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-500">
            <th className="px-4 py-3">Região e acréscimo</th>
            <th className="px-4 py-3">Salvar</th>
            <th className="px-4 py-3">Remover</th>
            <th className="px-4 py-3">Mensagem</th>
          </tr>
        </thead>
        <tbody>
          {exceptions.map((rule) => <ExistingExceptionRow key={rule.id} rule={rule} ufs={ufs} />)}
          <NewExceptionRow ufs={ufs} />
        </tbody>
      </table>
    </div>
  );
}
