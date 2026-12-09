export function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "unknown";
  // The server renders this too, in UTC. Without a fixed zone the first paint showed
  // "Last seen" an hour or two off, and suppressHydrationWarning kept it until the next
  // render. The trip pages use the same zone.
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Bratislava",
  }).format(date);
}
