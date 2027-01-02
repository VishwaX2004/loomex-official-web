export async function api(path, body, signal) {
  const catalog = !body && /^\/products(?:[/?]|$)/.test(path);
  let res;
  try {
    if (catalog) {
      for (let attempt = 0; attempt < 2; attempt++) {
        if (signal?.aborted) throw signal.reason;
        try {
          const timeout =
            AbortSignal.any && AbortSignal.timeout
              ? AbortSignal.timeout(8000)
              : null;
          res = await fetch("/api" + path, {
            signal:
              signal && timeout
                ? AbortSignal.any([signal, timeout])
                : signal || timeout,
          });
          if (res.status < 500 || res.headers.has("Retry-After") || attempt) break;
        } catch (error) {
          if (attempt || signal?.aborted) throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
    } else
      res = await fetch("/api" + path, {
        signal,
        ...(body
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-Loomex": "1" },
              body: JSON.stringify(body),
            }
          : {}),
      });
  } catch {
    throw Error("Connection lost. Please try again.");
  }
  const result = await res.json().catch(() => ({}));
  if (!res.ok || !("data" in result))
    throw Error(result.error || "Service unavailable. Please try again.");
  return result.data;
}
