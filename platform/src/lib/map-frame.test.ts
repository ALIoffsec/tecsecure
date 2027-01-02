import assert from "node:assert/strict";
import test from "node:test";
import { MAP_MESSAGE, mapFrameHtml, readMapEvent } from "./map-frame";

test("only well-formed messages of the map frame are read", () => {
  assert.deepEqual(readMapEvent({ source: MAP_MESSAGE, type: "ready" }), { type: "ready" });
  assert.deepEqual(readMapEvent({ source: MAP_MESSAGE, type: "point", coords: [41.3, 69.2], address: "" }), { type: "point", coords: [41.3, 69.2], address: null });
  assert.deepEqual(readMapEvent({ source: MAP_MESSAGE, type: "point", coords: [41.3, 69.2], address: "Chilonzor" }), { type: "point", coords: [41.3, 69.2], address: "Chilonzor" });
  for (const bad of [null, "ready", { type: "ready" }, { source: MAP_MESSAGE, type: "x" }, { source: MAP_MESSAGE, type: "point", coords: ["41", 69] }, { source: MAP_MESSAGE, type: "point", coords: [NaN, 69] }]) assert.equal(readMapEvent(bad), null);
});

test("the key cannot break out of the frame's script, and the script is valid", () => {
  const html = mapFrameHtml('a"</script><script>alert(1)//');
  assert.equal(html.match(/<\/script>/g)?.length, 1);
  const script = html.slice(html.indexOf("<script>") + 8, html.indexOf("</script>"));
  assert.doesNotThrow(() => new Function(script));
});
