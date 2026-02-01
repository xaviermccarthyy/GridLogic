import { Capacitor } from "@capacitor/core";

const DEFAULT_TIMEOUT_MS = 12000;
const MAX_RETRIES = 2;

const getHostApiBase = () => {
  if (typeof window === "undefined") return "";
  const { protocol, hostname } = window.location;
  const httpProtocol = protocol.startsWith("http") ? protocol : "http:";
  const resolvedHost = hostname || "localhost";
  if (Capacitor.getPlatform() === "android" && (resolvedHost === "localhost" || resolvedHost === "127.0.0.1")) {
    return `${httpProtocol}//10.0.2.2:4000`;
  }
  return `${httpProtocol}//${resolvedHost}:4000`;
};

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, "") ?? "";

const buildApiUrl = (path: string) => {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (path.startsWith("/api") && API_BASE) return `${API_BASE}${path}`;
  if (path.startsWith("/api") && isNativePlatform()) return `${getHostApiBase()}${path}`;
  return path;
};

const isNativePlatform = () =>
  (typeof Capacitor.isNativePlatform === "function" && Capacitor.isNativePlatform()) ||
  Capacitor.getPlatform() !== "web";

type ApiError = Error & { status?: number };

const isRetryableStatus = (status?: number) =>
  typeof status === "number" && (status === 429 || (status >= 500 && status <= 599));

const isRetryableError = (error: unknown) => {
  if (!error || typeof error !== "object") return false;
  const err = error as ApiError;
  if (isRetryableStatus(err.status)) return true;
  if (err.name === "AbortError") return true;
  const message = err.message ?? "";
  return message.includes("Failed to fetch") || message.includes("NetworkError");
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function apiRequest<T>(path: string, options: RequestInit = {}, token?: string) {
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const doFetch = async (url: string, attempt: number) => {
    const controller = options.signal ? null : new AbortController();
    const timeoutId = controller
      ? setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS)
      : null;

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller ? controller.signal : options.signal,
      });
      if (!response.ok) {
        const contentType = response.headers.get("content-type") ?? "";
        let message = "Request failed";
        try {
          if (contentType.includes("application/json")) {
            const data = (await response.json()) as { message?: string };
            if (data?.message) message = data.message;
          } else {
            const text = await response.text();
            if (text) message = text;
          }
        } catch {
          // ignore parse errors
        }
        const error: ApiError = new Error(message);
        error.status = response.status;
        if (token && (response.status === 401 || response.status === 403)) {
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("auth:invalid"));
          }
        }
        throw error;
      }
      return (await response.json()) as T;
    } catch (error) {
      if (attempt < MAX_RETRIES && isRetryableError(error)) {
        await sleep(400 * (attempt + 1));
        return doFetch(url, attempt + 1);
      }
      throw error;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  };

  const initialUrl = buildApiUrl(path);

  try {
    return await doFetch(initialUrl, 0);
  } catch (error) {
    if (path.startsWith("/api") && typeof window !== "undefined" && !API_BASE) {
      const directUrl = `${getHostApiBase()}${path}`;
      return await doFetch(directUrl, 0);
    }
    throw error;
  }
}
