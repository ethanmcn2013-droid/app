/**
 * A link as the app shows it to the person who will send it: where it goes,
 * without the code at the end, which is long and says nothing.
 * `https://app.signalstudio.ie/share/4f0c…` reads `app.signalstudio.ie/share/…`.
 */
export function linkLabel(link: string): string {
  const [host, kind] = link.replace(/^https?:\/\//, "").split("/");
  return kind ? `${host}/${kind}/…` : host!;
}
