/**
 * What a page looks like while it is on its way: the same shapes as the real page (a title, then
 * list rows or cards) in the site's glass, with a soft shimmer that stops when motion is off.
 * Server-rendered and text-free apart from one screen-reader line.
 */
export function RouteSkeleton({ kind }: { kind: "cabinet" | "cards" | "shop" | "services" }) {
  const status = <span className="sr-only">Yuklanmoqda… / Загрузка… / Loading…</span>;
  if (kind === "cabinet") {
    return <div className="route-skel route-skel-cabinet" role="status" aria-busy="true">
      {status}
      <span className="skel skel-title" />
      <span className="skel skel-line" />
      <div className="route-skel-rows">{Array.from({ length: 5 }, (_, index) => <span className="skel skel-row" key={index} />)}</div>
    </div>;
  }
  const count = kind === "shop" ? 8 : kind === "services" ? 4 : 6;
  return <div className={`container page-shell route-skel route-skel-${kind}`} role="status" aria-busy="true">
    {status}
    <span className="skel skel-title" />
    <span className="skel skel-line" />
    {kind === "shop" && <span className="skel skel-bar" />}
    <div className="route-skel-grid">{Array.from({ length: count }, (_, index) => <span className="skel skel-card" key={index} />)}</div>
  </div>;
}
