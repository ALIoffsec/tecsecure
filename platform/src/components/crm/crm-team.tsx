"use client";

import Link from "next/link";
import type { CrmPower } from "@/lib/crm-rules";
import type { CrmTeamView } from "@/lib/crm-requests";
import { CrmTabs, sumText, useCrmWords } from "./crm-shared";

/** Counts as bars of one colour, each with its name and number beside it. */
function Bars({ title, rows, empty }: { title: string; rows: { label: string; count: number }[]; empty: string }) {
  const most = Math.max(1, ...rows.map(row => row.count));
  const any = rows.some(row => row.count > 0);
  return <section className="panel-card crm-panel" aria-label={title}>
    <h2 className="crm-heading">{title}</h2>
    {any ? <ul className="crm-bars">{rows.map(row => <li key={row.label}><span>{row.label}</span><i aria-hidden="true"><b style={{ width: `${row.count / most * 100}%` }} /></i><strong>{row.count}</strong></li>)}</ul> : <p className="muted">{empty}</p>}
  </section>;
}

/** Each person's load now and results for the period; where requests come from, how far they get and why they are lost. */
export function AdminCrmTeam({ data, periods, power }: { data: CrmTeamView; periods: readonly number[]; power: CrmPower }) {
  const { w } = useCrmWords();
  const t = w.team;
  const tiles: { value: string; label: string; hint?: string }[] = [
    { value: String(data.totals.received), label: t.received }, { value: String(data.totals.won), label: t.won }, { value: String(data.totals.lost), label: t.lostN },
    { value: data.totals.rate === null ? "—" : `${data.totals.rate}%`, label: t.rate, hint: t.rateHint },
    { value: sumText(data.money.expected, w), label: t.expected, hint: `${t.expectedHint}. ${data.money.priced} / ${data.money.openCount} ${t.priced}.` }
  ];
  return <div className="container page-shell admin-crm">
    <h1 className="admin-page-title">{w.tabs.team}</h1>
    <CrmTabs active="team" power={power} />
    <nav className="crm-switch" aria-label={t.period}>{periods.map(days => <Link key={days} href={`/admin/crm/team?days=${days}`} aria-current={days === data.days ? "true" : undefined}>{days} {t.days}</Link>)}</nav>
    <ul className="crm-tiles crm-stats">{tiles.map(tile => <li key={tile.label}><div className="crm-tile"><strong>{tile.value}</strong><span>{tile.label}{tile.hint && <small>{tile.hint}</small>}</span></div></li>)}</ul>
    {data.free > 0 && <p className="notice crm-take"><span>{data.free} {t.freeN}</span><Link className="button small" href="/admin/crm/requests?view=list&who=free">{t.show}</Link></p>}
    <section className="panel-card crm-panel" aria-label={t.people}>
      <h2 className="crm-heading">{t.people}</h2>
      {data.people.length === 0 ? <p className="muted">{t.noData}</p> : <div className="crm-table-scroll" tabIndex={0} aria-label={t.people}><table className="crm-table">
        <thead><tr><th>{t.person}</th><th className="is-number">{t.now}</th><th className="is-number">{t.late}</th><th className="is-number">{t.received}</th><th className="is-number">{t.won}</th><th className="is-number">{t.lostN}</th><th className="is-number">{t.rate}</th><th className="is-number">{t.reply}</th><th className="is-number">{t.inTime}</th><th className="is-number">{t.income}</th></tr></thead>
        <tbody>{data.people.map(person => <tr key={person.id}>
          <td><Link className="text-link" href={`/admin/crm/requests?view=list&who=${person.id}`}>{person.name}</Link><small>{[person.role ? w.roles[person.role as keyof typeof w.roles] ?? person.role : w.set.noRole, person.role ? person.present ? t.presentNow : t.awayNow : null].filter(Boolean).join(" · ")}</small></td>
          <td className="is-number">{person.open}{person.capacity > 0 && ` / ${person.capacity}`}</td>
          <td className={`is-number ${person.lateTasks ? "crm-due is-late" : ""}`}>{person.lateTasks}</td>
          <td className="is-number">{person.received}</td><td className="is-number">{person.won}</td><td className="is-number">{person.lost}</td>
          <td className="is-number">{person.rate === null ? "—" : `${person.rate}%`}</td>
          <td className="is-number">{person.medianMinutes === null ? "—" : person.medianMinutes < 120 ? `${person.medianMinutes} ${w.units.m}` : `${Math.round(person.medianMinutes / 60)} ${w.units.h}`}</td>
          <td className="is-number">{person.inTime === null ? "—" : `${person.inTime}%`}</td>
          <td className="is-number">{person.income ? sumText(person.income, w) : "—"}</td>
        </tr>)}</tbody>
      </table></div>}
      <p className="small muted">{t.reply}: {t.median}.</p>
    </section>
    <div className="crm-columns crm-columns-3">
      <Bars title={t.funnel} empty={t.noData} rows={data.funnel.map(row => ({ label: w.stages[row.stage], count: row.count }))} />
      <Bars title={t.losses} empty={t.noData} rows={data.losses.map(row => ({ label: row.reason ? w.lost[row.reason as keyof typeof w.lost] ?? row.reason : t.noReason, count: row.count }))} />
      <Bars title={t.sources} empty={t.noData} rows={data.sources.map(row => ({ label: w.sources[row.source as keyof typeof w.sources] ?? row.source, count: row.count }))} />
    </div>
  </div>;
}
