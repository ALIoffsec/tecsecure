"use client";

import type { Ref } from "react";

/**
 * The services checkout button: like the products' truck button, but a specialist with a tool bag runs across
 * it. The artwork is drawn here in SVG; lib/button-motion.ts (startServiceOrderMotion) moves it. With motion
 * off (data-motion="off") nothing moves and the button shows the success mark straight away.
 */
export function ServiceOrderButton({ ref, busy, disabled, label, pending, success }: {
  ref: Ref<HTMLButtonElement>; busy: boolean; disabled: boolean; label: string; pending: string; success: string;
}) {
  return <div className="service-order-wrap">
    <button ref={ref} className="service-order" type="submit" disabled={disabled} aria-busy={busy} aria-label={busy ? pending : label}>
      <span className="default" aria-hidden="true">{label}</span>
      <span className="success" aria-hidden="true">{success}<svg viewBox="0 0 12 10"><polyline points="1.5 6 4.5 9 10.5 1" /></svg></span>
      <span className="service-runner" aria-hidden="true">
        <svg viewBox="0 0 32 40" width="26" height="32">
          {/* back limbs first, so the near arm and leg are drawn over the body */}
          <g className="limb arm arm-back"><path d="M16 14 l-5 6 l-3 -2" /></g>
          <g className="limb leg leg-back"><path d="M15 25 l-4 7 l-3 5" /></g>
          <circle className="head" cx="18" cy="6" r="4" />
          <path className="cap" d="M13.6 5.2 a4.4 4.4 0 0 1 8.8 0 l2.4 .8 h-11.2z" />
          <path className="body" d="M17 11 l-2 14" />
          <g className="limb leg leg-front"><path d="M15 25 l5 6 l-1 6" /></g>
          <g className="limb arm arm-front">
            <path d="M16.5 14 l5 5" />
            <rect className="bag" x="19" y="18.5" width="9" height="7" rx="1.5" />
            <path className="bag-handle" d="M21.5 18.5 v-1.5 h4 v1.5" />
          </g>
        </svg>
      </span>
      <span className="service-street" aria-hidden="true" />
    </button>
    {busy && <span className="small muted" role="status">{pending}</span>}
  </div>;
}
