/**
 * What a cabinet page looks like while it is on its way: a title, then list rows in the site's glass, with a soft
 * shimmer that stops when motion is off. Server-rendered and text-free apart from one screen-reader line.
 *
 * Public pages (shop, services, courses) have no loading.tsx on purpose. With one, Next sends the skeleton first
 * with status 200 and the real text later in a hidden block: a missing product answered 200 instead of 404, and
 * a search engine saw "Loading…" as the page. The thin line at the top still shows that a page is on its way.
 */
export function RouteSkeleton() {
  return <div className="route-skel route-skel-cabinet" role="status" aria-busy="true">
    <span className="sr-only">Yuklanmoqda… / Загрузка… / Loading…</span>
    <span className="skel skel-title" />
    <span className="skel skel-line" />
    <div className="route-skel-rows">{Array.from({ length: 5 }, (_, index) => <span className="skel skel-row" key={index} />)}</div>
  </div>;
}
