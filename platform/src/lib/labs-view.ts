/** Which Labs view an address asks for: "?tur=ctf" is CTF, anything else is the labs list. */
export function labsView(raw: string | undefined): "labs" | "ctf" {
  return raw === "ctf" ? "ctf" : "labs";
}
