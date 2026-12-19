import type { z } from "zod";
import type { AppConfig, Endpoint } from "../types/schemas";

export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export class ApiClient {
  constructor(readonly config: AppConfig) {}

  async request<T>(
    endpoint: Endpoint,
    options: {
      method?: string;
      body?: unknown;
      params?: Record<string, string>;
      query?: Record<string, string>;
      schema?: z.ZodType<T, unknown>;
    } = {},
  ): Promise<T> {
    let path = this.config.api.endpoints[endpoint];
    if (!path)
      throw new ApiError(
        "This feature is not supported by the connected travel service.",
      );
    for (const [key, value] of Object.entries(options.params ?? {}))
      path = path.replace(`{${key}}`, encodeURIComponent(value));
    const url = new URL(
      `${this.config.api.baseUrl.replace(/\/$/, "")}/${path.replace(/^\//, "")}`,
    );
    for (const [key, value] of Object.entries(options.query ?? {}))
      url.searchParams.set(key, value);
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      this.config.api.timeout,
    );
    try {
      const response = await fetch(url, {
        method: options.method ?? "GET",
        headers: this.config.api.headers,
        body:
          options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });
      if (!response.ok) {
        const messages: Record<number, string> = {
          400: "Please check your travel details and try again.",
          401: "Your session has expired. Please refresh the page and try again.",
          403: "This travel service is not available for your profile.",
          404: "We couldn’t find that trip or service.",
          409: "This trip has changed. Please reload it and try again.",
          422: "Some travel details weren’t accepted. Please review your entries.",
          429: "There are a lot of requests right now. Please try again in a moment.",
          503: "The travel agent is temporarily unavailable. Please try again shortly.",
        };
        throw new ApiError(
          messages[response.status] ??
            "The travel service couldn’t complete this request. Please try again.",
          response.status,
        );
      }
      if (response.status === 204) return undefined as T;
      let data: unknown;
      try {
        data = await response.json();
      } catch {
        throw new ApiError(
          "The travel service returned an unexpected response. Please try again.",
        );
      }
      if (options.schema) {
        const result = options.schema.safeParse(data);
        if (!result.success)
          throw new ApiError(
            "The travel service returned incomplete or unexpected information. Please try again or contact your service administrator.",
          );
        return result.data;
      }
      return data as T;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (controller.signal.aborted)
        throw new ApiError(
          "This is taking longer than expected. The request timed out. Please try again.",
        );
      throw new ApiError(
        "We couldn’t connect to the travel service. Check your connection and make sure your travel backend is running.",
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "Something went wrong. Please try again.";
}
