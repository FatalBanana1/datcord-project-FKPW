import { useCallback, useEffect, useState } from "react";

export async function api(path, method = "GET", body, signal) {
  const headers = {};
  if (method !== "GET") {
    const cookies = document.cookie.split("; ");
    const token = cookies.find(c => c.startsWith("datcord_csrf="));
    headers["X-CSRFToken"] = token?.split("=")[1] ?? "";
  }
  if (body && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const result = await fetch("/api" + path, { method, headers, body, signal });
  const json = await result.json().catch(() => ({}));
  if (!result.ok) {
    const errors = Object.values(json.errors || {}).flat().join(" ");
    throw new Error(errors || `Request failed (${result.status}). Please try again.`);
  }
  return json;
}

export function useRequest() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = useCallback(async action => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run };
}

// Abort stale requests when changing conversation or receiving a newer update.
export function useResource(path, revision = 0) {
  const [state, setState] = useState({});
  const [count, setCount] = useState(0);
  const refresh = useCallback(() => setCount(n => n + 1), []);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, "GET", undefined, controller.signal)
      .then(data => setState({ path, data }))
      .catch(e => {
        if (!controller.signal.aborted) setState({ path, error: e.message });
      });
    return () => controller.abort();
  }, [path, revision, count]);
  return { ...(state.path === path ? state : {}), refresh };
}
