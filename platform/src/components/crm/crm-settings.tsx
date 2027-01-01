"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CRM_ROLES, type CrmPower, type CrmRole, type CrmSettings } from "@/lib/crm-rules";
import type { CrmStaffRow } from "@/lib/crm-requests";
import { CrmTabs, useCrmWords, useSend } from "./crm-shared";

function StaffRow({ row, services }: { row: CrmStaffRow; services: { id: string; name: string }[] }) {
  const { w } = useCrmWords();
  const s = w.set;
  const { busy, error, run } = useSend();
  const [role, setRole] = useState<CrmRole | "">((row.member?.role as CrmRole | undefined) ?? "");
  const [receives, setReceives] = useState(row.member?.receives ?? true);
  const [capacity, setCapacity] = useState(String(row.member?.capacity ?? 0));
  const [chosen, setChosen] = useState<string[]>(row.member?.serviceIds ?? []);
  const [regions, setRegions] = useState((row.member?.regions ?? []).join(", "));
  const [saved, setSaved] = useState(false);
  async function save(next: CrmRole | "") {
    setSaved(false);
    if (await run(`/api/admin/crm/members/${row.id}`, "PUT", { role: next || null, receives, capacity: Math.min(500, Math.max(0, Number.parseInt(capacity, 10) || 0)), serviceIds: chosen, regions: regions.split(",").map(item => item.trim()).filter(item => item.length >= 2).slice(0, 30) })) setSaved(true);
  }
  return <li className="crm-staff">
    <div className="crm-staff-head">
      <div><strong>{row.name}</strong><small>{[row.admin ? s.admin : null, row.member ? row.member.available ? w.team.presentNow : w.team.awayNow : null].filter(Boolean).join(" · ")}</small></div>
      <select aria-label={`${s.rolesTitle}: ${row.name}`} value={role} disabled={busy || !row.canOpen} onChange={event => { const next = event.target.value as CrmRole | ""; setRole(next); void save(next); }}>
        <option value="">{s.noRole}</option>{CRM_ROLES.map(item => <option key={item} value={item}>{w.roles[item]}</option>)}
      </select>
    </div>
    {!row.canOpen && <p className="small crm-warning">{s.noModule}. <Link className="text-link" href="/admin?section=users">{s.giveModule}</Link></p>}
    {role && !row.telegram && <p className="small crm-warning">{s.noTelegram}</p>}
    {role && <p className="small muted">{s.about[role]}</p>}
    {role && role !== "TECHNICIAN" && row.canOpen && <details className="crm-more"><summary>{s.details}</summary><div className="form">
      <label className="crm-check"><input type="checkbox" checked={receives} onChange={event => setReceives(event.target.checked)} /><span>{s.receives}</span></label>
      <label className="field"><span>{s.capacity}</span><input type="number" min={0} max={500} value={capacity} onChange={event => setCapacity(event.target.value)} /></label>
      <fieldset className="crm-choices"><legend className="small muted">{s.services}</legend>{services.map(service => <label key={service.id}><input type="checkbox" checked={chosen.includes(service.id)} onChange={event => setChosen(event.target.checked ? [...chosen, service.id] : chosen.filter(id => id !== service.id))} /><span>{service.name}</span></label>)}</fieldset>
      <label className="field"><span>{s.regions}</span><input value={regions} maxLength={600} placeholder="Toshkent, Samarqand" onChange={event => setRegions(event.target.value)} /></label>
      <button type="button" className="button small" disabled={busy} onClick={() => void save(role)}>{w.save}</button>
    </div></details>}
    {saved && !error && <p className="small crm-saved" role="status">{w.saved}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </li>;
}

/** Who does what in the CRM, how new requests are handed out and by when they must be answered. */
export function AdminCrmSettings({ staff, services, settings, power }: { staff: CrmStaffRow[]; services: { id: string; name: string }[]; settings: CrmSettings; power: CrmPower }) {
  const { w } = useCrmWords();
  const s = w.set;
  const { busy, error, run } = useSend();
  const [value, setValue] = useState(settings);
  const [saved, setSaved] = useState(false);
  const set = (change: Partial<CrmSettings>) => { setSaved(false); setValue(current => ({ ...current, ...change })); };
  const whole = (raw: string, most: number, least = 0) => Math.min(most, Math.max(least, Number.parseInt(raw, 10) || 0));
  async function save(event: FormEvent) { event.preventDefault(); setSaved(false); if (await run("/api/admin/crm/settings", "PUT", value)) setSaved(true); }
  return <div className="container page-shell admin-crm">
    <h1 className="admin-page-title">{w.tabs.settings}</h1>
    <CrmTabs active="settings" power={power} />
    <section className="panel-card crm-panel" aria-labelledby="crm-roles">
      <h2 id="crm-roles" className="crm-heading">{s.rolesTitle}</h2>
      <p className="muted small">{s.rolesHint}</p>
      <ul className="crm-staff-list">{staff.map(row => <StaffRow key={row.id} row={row} services={services} />)}</ul>
    </section>
    <form className="crm-columns" onSubmit={save}>
      <section className="panel-card crm-panel form" aria-labelledby="crm-rules">
        <h2 id="crm-rules" className="crm-heading">{s.rulesTitle}</h2>
        <label className="crm-check"><input type="checkbox" checked={value.auto} onChange={event => set({ auto: event.target.checked })} /><span>{s.auto}</span></label>
        <label className="field"><span>{s.method}</span><select value={value.method} onChange={event => set({ method: event.target.value as CrmSettings["method"] })}><option value="TURN">{s.turn}</option><option value="LOAD">{s.load}</option></select></label>
        <label className="crm-check"><input type="checkbox" checked={value.sticky} onChange={event => set({ sticky: event.target.checked })} /><span>{s.sticky}</span></label>
        <p className="small muted">{s.order}</p>
        <fieldset className="crm-chances"><legend>{s.chances}</legend>{(Object.keys(value.chances) as (keyof CrmSettings["chances"])[]).map(stage => <label key={stage} className="field"><span>{w.stages[stage]}</span><input type="number" min={0} max={100} value={value.chances[stage]} onChange={event => set({ chances: { ...value.chances, [stage]: whole(event.target.value, 100) } })} /></label>)}</fieldset>
        <p className="small muted">{s.chancesHint}</p>
      </section>
      <section className="panel-card crm-panel form" aria-labelledby="crm-reply">
        <h2 id="crm-reply" className="crm-heading">{s.replyTitle}</h2>
        <label className="field"><span>{s.reply}</span><input type="number" min={0} max={2880} value={value.replyMinutes} onChange={event => set({ replyMinutes: whole(event.target.value, 2880) })} /></label>
        <label className="field"><span>{s.passes}</span><input type="number" min={0} max={5} value={value.passes} onChange={event => set({ passes: whole(event.target.value, 5) })} /></label>
        <p className="small muted">{s.thenHead}</p>
        <div className="form-row"><label className="field"><span>{s.hours}, {s.from}</span><input type="time" required value={value.workStart} onChange={event => set({ workStart: event.target.value })} /></label><label className="field"><span>{s.hours}, {s.to}</span><input type="time" required value={value.workEnd} onChange={event => set({ workEnd: event.target.value })} /></label></div>
        <fieldset className="crm-choices crm-week"><legend className="small muted">{s.days}</legend>{s.dayNames.map((name, index) => <label key={name}><input type="checkbox" checked={value.workDays.includes(index + 1)} onChange={event => set({ workDays: event.target.checked ? [...value.workDays, index + 1].sort() : value.workDays.filter(day => day !== index + 1) })} /><span>{name}</span></label>)}</fieldset>
        <label className="field"><span>{s.stuck}</span><input type="number" min={1} max={90} value={value.stuckDays} onChange={event => set({ stuckDays: whole(event.target.value, 90, 1) })} /></label>
        {error && <p className="notice error" role="alert">{error}</p>}
        {saved && !error && <p className="notice success" role="status">{w.saved}</p>}
        <button type="submit" className="button" disabled={busy}>{w.save}</button>
      </section>
    </form>
  </div>;
}
