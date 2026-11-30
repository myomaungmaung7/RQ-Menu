import { ENV } from "../config/env";

const DEFAULT_TIMEOUT_MS = 15000;

export class ApiError extends Error {
    constructor(message, status, details = null) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.details = details;
    }
}

export async function apiRequest(path, options = {}) {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = `${ENV.apiBaseUrl}${normalizedPath}`;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(
        () => controller.abort(),
        options.timeoutMs ?? DEFAULT_TIMEOUT_MS
    );

    const headers = {
        Accept: "application/json",
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {}),
    };

    try {
        const response = await fetch(url, {
            ...options,
            headers,
            signal: controller.signal,
        });

        const contentType = response.headers.get("Content-Type") || "";
        const isJson = contentType.includes("application/json");
        const payload = isJson
            ? await response.json().catch(() => null)
            : await response.text().catch(() => null);

            if (!response.ok) {
                const message = 
                    (payload && typeof payload === "object" && payload.message) ||
                    (typeof payload === "string" && payload.trim()) ||
                    `Request failed with status ${response.status}`;
                    throw new ApiError(message, response.status, payload);
            }

            return payload;
    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }
        if (error?.name === "AbortError") {
            throw new ApiError("Request timed out. Please try again.", 408);
        }
        throw new ApiError(
            "Unable to reach server. Please check your internet connection and try again.",
            0
        );
    } finally {
        window.clearTimeout(timeoutId);
    }
}