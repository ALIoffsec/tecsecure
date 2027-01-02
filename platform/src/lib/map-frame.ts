/**
 * The delivery map lives in its own small page, shown in a frame. Yandex Maps needs eval and its own script hosts,
 * and a browser keeps the script rules of the page it loaded first: a customer who reached the cart from another
 * page of the site had the map's script blocked. A frame is always a fresh page, so it always has its own rules,
 * and no page of the site needs eval. Pure, so it is tested alone.
 */
export const MAP_FRAME_PATH = "/api/public/map-frame";
export const MAP_MESSAGE = "tecsecure-map";

export type MapCoords = [number, number];
export type MapEvent =
  | { type: "ready" }
  | { type: "error" }
  /** The customer tapped a point. `address` is null when Yandex did not name the place. */
  | { type: "point"; coords: MapCoords; address: string | null };

const isCoords = (value: unknown): value is MapCoords => Array.isArray(value) && value.length === 2 && value.every(part => typeof part === "number" && Number.isFinite(part));

/** What the frame said, or null for anything else that reaches the window. */
export function readMapEvent(data: unknown): MapEvent | null {
  if (typeof data !== "object" || data === null || !("source" in data) || data.source !== MAP_MESSAGE || !("type" in data)) return null;
  if (data.type === "ready" || data.type === "error") return { type: data.type };
  if (data.type === "point" && "coords" in data && isCoords(data.coords)) {
    return { type: "point", coords: [data.coords[0], data.coords[1]], address: "address" in data && typeof data.address === "string" && data.address ? data.address : null };
  }
  return null;
}

/** The frame's page. Yandex answers some requests with 429, so its script is asked for again a few times. */
export function mapFrameHtml(apiKey: string): string {
  const key = JSON.stringify(encodeURIComponent(apiKey)).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Xarita</title>
<style>html,body,#map{width:100%;height:100%;margin:0;overflow:hidden;background:#e8ecef}</style></head>
<body><div id="map"></div><script>
(function () {
  var KEY = ${key}, WAITS = [600, 1500, 3000], origin = location.origin, map = null, mark = null, turn = 0;
  function tell(message) { message.source = "${MAP_MESSAGE}"; parent.postMessage(message, origin); }
  function place(coords) {
    if (mark) mark.geometry.setCoordinates(coords);
    else { mark = new ymaps.Placemark(coords, {}, { preset: "islands#redDotIcon" }); map.geoObjects.add(mark); }
    map.setCenter(coords, Math.max(map.getZoom(), 16));
  }
  function pick(coords) {
    var mine = ++turn;
    place(coords);
    // The point counts at once; its street name follows if Yandex knows it.
    tell({ type: "point", coords: coords, address: null });
    ymaps.geocode(coords).then(function (found) {
      var first = found.geoObjects.get(0), address = first && first.getAddressLine && first.getAddressLine();
      if (address && mine === turn) tell({ type: "point", coords: coords, address: address });
    }, function () {});
  }
  function start() {
    map = new ymaps.Map("map", { center: [41.311081, 69.240562], zoom: 11, controls: ["zoomControl", "searchControl", "typeSelector"] });
    map.events.add("click", function (event) { pick(event.get("coords")); });
    window.addEventListener("message", function (event) {
      if (event.source !== parent || event.origin !== origin || !event.data || event.data.source !== "${MAP_MESSAGE}") return;
      if (event.data.type === "show") place(event.data.coords);
      if (event.data.type === "pick") pick(event.data.coords);
    });
    tell({ type: "ready" });
  }
  function load(attempt) {
    var script = document.createElement("script");
    script.src = "https://api-maps.yandex.ru/2.1/?apikey=" + KEY + "&lang=uz_UZ";
    script.onload = function () { ymaps.ready(start, function () { tell({ type: "error" }); }); };
    script.onerror = function () {
      script.remove();
      if (attempt < WAITS.length) setTimeout(load, WAITS[attempt], attempt + 1); else tell({ type: "error" });
    };
    document.head.appendChild(script);
  }
  load(0);
})();
</script></body></html>`;
}
