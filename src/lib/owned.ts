const HOSTS = ["jetsupport.com", "jssi.com", "traxxall.com", "aviatormx.com", "conklindd.com"];

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

export function isOwned(url: string) {
  const host = hostOf(url);
  return HOSTS.some((item) => host === item || host.endsWith(`.${item}`));
}

export function ownedHost(url: string) {
  const host = hostOf(url);
  return HOSTS.find((item) => host === item || host.endsWith(`.${item}`)) ?? "";
}
