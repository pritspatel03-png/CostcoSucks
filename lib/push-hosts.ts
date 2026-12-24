// The server POSTs to whatever address a browser registers, so only real push services are allowed.
const HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

export function isPushEndpoint(url: unknown): url is string {
  try {
    const u = new URL(String(url));
    return u.protocol === "https:" && !u.port && !u.username && HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
}
