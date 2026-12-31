"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type CSSProperties, type FormEvent, useEffect, useRef, useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { ToastMessage } from "./toast-provider";
import { OAuthSignIn } from "./oauth-sign-in";
import { TwoFactorStep } from "./two-factor";
import { UiIcon } from "./ui-icon";
import { authAside, authReturnNote } from "@/lib/auth-copy";
import { growthCopy } from "@/lib/growth-copy";
import { landingFor, loginPath, safeNext } from "@/lib/safe-next";
import { staffNextPath } from "@/lib/staff-area";

type Mode = "login" | "register";
type Props = { mode: Mode; audience?: "customer" | "staff"; redirectTo?: string };

export function AuthForm({ mode, audience = "customer", redirectTo }: Props) {
  const router = useRouter();
  const { t, locale } = useSitePreferences();
  const info = authAside[locale];
  const note = authReturnNote(redirectTo, locale);
  const g = growthCopy[locale].auth;
  const [active, setActive] = useState<Mode>(mode);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);
  const [filled, setFilled] = useState(0);
  const root = useRef<HTMLElement>(null);
  /** How much of the open form is filled in (0 to 1): the keyhole in the picture glows brighter with it. */
  function measure(kind: Mode) {
    const inputs = [...root.current?.querySelectorAll<HTMLInputElement>(`[data-kind="${kind}"] input`) ?? []];
    setFilled(inputs.length ? inputs.filter(input => input.value).length / inputs.length : 0);
  }
  useEffect(() => {
    const sync = () => { if (audience === "customer") { setActive(location.pathname === "/register" ? "register" : "login"); setError(""); } };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [audience]);

  function switchMode(next: Mode) {
    if (busy || next === active || audience === "staff") return;
    setError("");
    setActive(next);
    measure(next);
    window.history.pushState(null, "", `/${next}${redirectTo ? `?next=${encodeURIComponent(redirectTo)}` : ""}`);
    requestAnimationFrame(() => root.current?.querySelector<HTMLInputElement>(`[data-kind="${next}"] input`)?.focus({ preventScroll: true }));
  }

  async function submit(event: FormEvent<HTMLFormElement>, kind: Mode) {
    event.preventDefault();
    if (busy || kind !== active) return;
    setError(""); setBusy(true);
    const data = { ...Object.fromEntries(new FormData(event.currentTarget)), audience };
    try {
      const response = await fetch(`/api/auth/${kind}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data)
      });
      const result = await response.json();
      if (!response.ok) { setError(result.error ?? t("requestFailed")); return; }
      // Two-factor on: the password was right, now the authenticator code.
      if (typeof result.twoFactor === "string") { setTicket(result.twoFactor); return; }
      // The role decides the landing: staff go to the admin panel (or the admin page they asked for).
      router.replace(landingFor(typeof result.user?.role === "string" ? result.user.role : "CUSTOMER", redirectTo));
      router.refresh();
    } catch { setError(t("serverUnavailable")); }
    finally { setBusy(false); }
  }

  if (ticket) return <section className="panel-card code-card two-factor-panel">
    <TwoFactorStep ticket={ticket} onRestart={() => setTicket(null)} onDone={next => { router.replace(staffNextPath(next) ? staffNextPath(redirectTo) ?? next : safeNext(redirectTo, safeNext(next, "/portal"))); router.refresh(); }} />
  </section>;

  return <section ref={root} className="original-auth" data-mode={active} data-audience={audience} onInput={() => measure(active)}>
    <div className="original-auth-forms">
      {(["login", "register"] as const).filter(kind => audience === "customer" || kind === "login").map(kind => {
        const selected = kind === active;
        return <div className="original-auth-panel" data-kind={kind} key={kind} inert={!selected} aria-hidden={!selected}>
          <span className="eyebrow animation">{audience === "staff" ? t("staffLogin") : kind === "login" ? t("loginEyebrow") : t("registerEyebrow")}</span>
          <h1 className="animation">{audience === "staff" ? t("staffLoginTitle") : kind === "login" ? t("loginTitle") : t("registerTitle")}</h1>
          <form onSubmit={event => void submit(event, kind)}>
            <fieldset disabled={busy || !selected}>
              {kind === "register" && <div className="input-box animation"><input id={`${kind}-name`} name="name" autoComplete="name" minLength={2} maxLength={100} placeholder=" " required /><label htmlFor={`${kind}-name`}>{t("name")}</label></div>}
              <div className="input-box animation"><input id={`${kind}-email`} name="email" type="email" autoComplete="email" maxLength={254} placeholder=" " required /><label htmlFor={`${kind}-email`}>{t("email")}</label></div>
              <div className="input-box animation"><input id={`${kind}-password`} name="password" type="password" autoComplete={kind === "login" ? "current-password" : "new-password"} minLength={kind === "register" ? 8 : 1} maxLength={128} placeholder=" " required /><label htmlFor={`${kind}-password`}>{t("password")}</label></div>
              {kind === "register" && <p className="small animation">{t("minimum8Characters")}</p>}
              <button className="auth-submit animation" type="submit">{busy ? t("waiting") : kind === "login" ? t("signIn") : t("createAccountButton")}</button>
            </fieldset>
          </form>
          {audience === "customer" && <>
            {kind === "login" && <p className="auth-alt-links animation"><Link href={loginPath(redirectTo, "/login/reset")}>{g.forgot}</Link><Link href={loginPath(redirectTo, "/login/code")}>{g.phoneLogin}</Link></p>}
            <p className="regi-link animation">{kind === "login" ? t("noAccount") : t("alreadyHaveAccount")} <button type="button" disabled={busy} onClick={() => switchMode(kind === "login" ? "register" : "login")}>{kind === "login" ? t("registerLink") : t("signIn")}</button></p>
            {selected && <OAuthSignIn mode={kind} redirectTo={redirectTo} />}
          </>}
        </div>;
      })}
      {/* The picture side: it slides to the free half when sign-in and registration change places. */}
      <aside className="original-auth-info">
        <div className="original-auth-key" style={{ "--glow": filled } as CSSProperties} aria-hidden="true"><Image src="/hero/account-key.webp" alt="" width={1000} height={1000} sizes="(max-width: 640px) 80vw, 540px" loading="eager" /><i /></div>
        <div className="original-auth-say">
          <strong>{audience === "staff" ? t("staffLogin") : active === "login" ? info.back : info.join}</strong>
          {audience === "customer" && note
            ? <p className="original-auth-note"><UiIcon name="check" size={18} />{note}</p>
            : <p>{audience === "staff" ? info.staff : active === "login" ? info.backText : info.joinText}</p>}
        </div>
      </aside>
    </div>
    <ToastMessage message={error} variant="error" />
  </section>;
}
