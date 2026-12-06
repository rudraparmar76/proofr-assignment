// Never derive a trusted public origin from arbitrary forwarding headers.
export function trustedOrigin(request, env = process.env) {
  const host = request.headers.get("host")?.toLowerCase();
  if (!host) return null;
  if (!env.VERCEL && !env.APP_ORIGIN &&
      /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/.test(host)) {
    return "http://" + host;
  }
  const origins = [env.APP_ORIGIN];
  // The public submission alias can differ from the generated deployment URL.
  // Vercel also allows projects to disable its system environment variables.
  if (!env.APP_ORIGIN && (env.VERCEL_ENV === "production" ||
      (!env.VERCEL_ENV && env.NODE_ENV === "production"))) {
    origins.push("https://proofr-outreach-kappa.vercel.app");
  }
  if (env.VERCEL) {
    const domains = [env.VERCEL_URL, env.VERCEL_BRANCH_URL];
    if (env.VERCEL_ENV === "production")
      domains.push(env.VERCEL_PROJECT_PRODUCTION_URL);
    for (const domain of domains) if (domain) origins.push("https://" + domain);
  }
  for (const value of origins) {
    if (!value) continue;
    const url = URL.parse(value.trim());
    if (url?.protocol === "https:" && url.host === host &&
        url.href === url.origin + "/") return url.origin;
  }
  return null;
}

export function allowedRequest(request, env = process.env) {
  const origin = trustedOrigin(request, env);
  if (!origin) return false;
  if (request.method === "GET") return true;
  return request.method === "POST" &&
    request.headers.get("origin") === origin &&
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ===
      "application/json";
}
