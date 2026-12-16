import type {
  EnhanceRequest,
  EnhanceResponse,
  HealthResponse,
  PresetPrompt,
  RegenerateRequest,
} from "../types/prompt";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  retryAfter?: string;

  constructor(message: string, status: number, retryAfter?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = 48000, ...fetchOptions } = options;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

  const signal = options.signal
    ? AbortSignal.any([options.signal, controller.signal])
    : controller.signal;

  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      ...fetchOptions,
      signal,
      headers: {
        "Content-Type": "application/json",
        ...fetchOptions.headers,
      },
    });

    const isJson = response.headers
      .get("content-type")
      ?.includes("application/json");
    const body = isJson ? await response.json() : null;

    if (!response.ok) {
      const detail =
        (body && typeof body.detail === "string" && body.detail) ||
        `Request failed with status ${response.status}.`;
      const retryAfter =
        body && typeof body.retry_after === "string" ? body.retry_after : undefined;
      throw new ApiError(detail, response.status, retryAfter);
    }

    return body as T;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(
        "Request timed out or was cancelled. If using free hosting, the backend may be waking up—please retry.",
        504,
      );
    }
    throw new ApiError(
      "Could not reach the PromptForge backend. Make sure the FastAPI server is running.",
      0,
    );
  } finally {
    window.clearTimeout(timeout);
  }
}

export const promptApi = {
  getHealth(): Promise<HealthResponse> {
    return requestJson<HealthResponse>("/api/v1/health", { timeoutMs: 8000 });
  },

  getPresets(): Promise<PresetPrompt[]> {
    return requestJson<PresetPrompt[]>("/api/v1/presets", { timeoutMs: 8000 });
  },

  enhance(payload: EnhanceRequest): Promise<EnhanceResponse> {
    return requestJson<EnhanceResponse>("/api/v1/enhance", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  regenerate(payload: RegenerateRequest): Promise<EnhanceResponse> {
    return requestJson<EnhanceResponse>("/api/v1/regenerate", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};
