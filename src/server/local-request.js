const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
export function allowedRequest(request) {
  try {
    const origin = new URL("http://" + request.headers.get("host"));
    return (
      localHosts.has(origin.hostname) &&
      (request.method === "GET" ||
        (request.headers.get("origin") === origin.origin &&
          request.headers.get("content-type")?.split(";")[0] ===
            "application/json"))
    );
  } catch {
    return false;
  }
}
