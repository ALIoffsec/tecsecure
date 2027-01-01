"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SiteDialog } from "@/components/site-dialog";
import { CRM_SOURCES } from "@/lib/crm-rules";
import type { CrmChoices } from "@/lib/crm-requests";
import { readSum, send, useCrmWords } from "./crm-shared";

/** Writes down a request that came by phone, in person or from a social network. */
export function CreateDialog({ choices, money, onClose }: { choices: CrmChoices; money: boolean; onClose: () => void }) {
  const { locale, w } = useCrmWords();
  const c = w.create;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const amountSom = readSum(text("amount"));
    if (amountSom === undefined) { setError(w.one.badAmount); return; }
    setBusy(true); setError("");
    const result = await send("/api/admin/crm/requests", "POST", {
      name: text("name"), phone: text("phone"), serviceId: text("serviceId") || null, city: text("city"), location: text("location"), description: text("description"), source: text("source"), amountSom, high: form.get("high") === "on", give: text("give")
    }, locale);
    setBusy(false);
    if (result.error) { setError(result.error); return; }
    onClose();
    // Kept: the one who wrote it works on it now. Handed out: back to the list.
    if (text("give") === "MINE" && typeof result.data.id === "string") router.push(`/admin/crm/requests/${result.data.id}`); else router.refresh();
  }
  return <SiteDialog title={c.title} className="admin-product-dialog crm-dialog" onClose={onClose}>
    <form className="form" onSubmit={save}>
      <div className="form-row">
        <label className="field"><span>{c.name}</span><input name="name" required minLength={2} maxLength={100} autoComplete="off" /></label>
        <label className="field"><span>{c.phone}</span><input name="phone" type="tel" required minLength={7} maxLength={30} defaultValue="+998 " autoComplete="off" /></label>
      </div>
      <label className="field"><span>{c.about}</span><textarea name="description" required minLength={3} maxLength={5000} rows={3} /></label>
      <div className="form-row">
        <label className="field"><span>{w.list.service}</span><select name="serviceId" defaultValue=""><option value="">—</option>{choices.services.map(service => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
        <label className="field"><span>{c.source}</span><select name="source" defaultValue="PHONE">{CRM_SOURCES.filter(source => source !== "SITE").map(source => <option key={source} value={source}>{w.sources[source]}</option>)}</select></label>
      </div>
      <div className="form-row">
        <label className="field"><span>{c.city}</span><input name="city" maxLength={100} /></label>
        <label className="field"><span>{c.place}</span><input name="location" maxLength={500} /></label>
      </div>
      <div className="form-row">
        <label className="field"><span>{c.give}</span><select name="give" defaultValue="AUTO"><option value="AUTO">{c.auto}</option><option value="MINE">{c.me}</option></select></label>
        {money && <label className="field"><span>{c.amount}</span><input name="amount" inputMode="numeric" maxLength={16} /></label>}
      </div>
      <label className="crm-check"><input type="checkbox" name="high" /><span>{w.one.priority}</span></label>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="hero-actions"><button type="submit" className="button" disabled={busy}>{c.submit}</button><button type="button" className="button secondary" onClick={onClose}>{w.cancel}</button></div>
    </form>
  </SiteDialog>;
}
