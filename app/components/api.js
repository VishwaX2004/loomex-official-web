export async function api(path, body, signal) {
  let res;
  try {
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
