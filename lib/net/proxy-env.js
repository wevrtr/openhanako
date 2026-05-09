import { EnvHttpProxyAgent, setGlobalDispatcher } from "undici";

const PROXY_ENV_KEYS = [
  "HANA_PROXY_URL",
  "HTTPS_PROXY",
  "https_proxy",
  "HTTP_PROXY",
  "http_proxy",
  "ALL_PROXY",
  "all_proxy",
];

function firstProxyEnv(env = process.env) {
  for (const key of PROXY_ENV_KEYS) {
    const value = String(env[key] || "").trim();
    if (value) return { key, value };
  }
  return null;
}

function ensureUrlScheme(value) {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return value;
  return `http://${value}`;
}

function redactProxyUrl(value) {
  try {
    const url = new URL(ensureUrlScheme(value));
    if (url.username) url.username = "***";
    if (url.password) url.password = "***";
    return url.toString();
  } catch {
    return "[invalid proxy url]";
  }
}

function mirrorHanaProxyEnv(env = process.env) {
  const hanaProxy = String(env.HANA_PROXY_URL || "").trim();
  if (!hanaProxy) return;

  const proxyUrl = ensureUrlScheme(hanaProxy);
  if (!env.HTTPS_PROXY && !env.https_proxy) env.HTTPS_PROXY = proxyUrl;
  if (!env.HTTP_PROXY && !env.http_proxy) env.HTTP_PROXY = proxyUrl;
  if (!env.ALL_PROXY && !env.all_proxy) env.ALL_PROXY = proxyUrl;
}

export function configureFetchProxyFromEnv({ log = console.log } = {}) {
  mirrorHanaProxyEnv();

  const proxy = firstProxyEnv();
  if (!proxy) return { enabled: false };

  try {
    setGlobalDispatcher(new EnvHttpProxyAgent());
    log?.(`[proxy] fetch proxy enabled via ${proxy.key}: ${redactProxyUrl(proxy.value)}`);
    return { enabled: true, source: proxy.key };
  } catch (err) {
    log?.(`[proxy] failed to enable fetch proxy: ${err?.message || err}`);
    return { enabled: false, error: err };
  }
}
