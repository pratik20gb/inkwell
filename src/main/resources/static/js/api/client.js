/**
 * Centralized HTTP client matching Spring Boot's ErrorResponse contract:
 *   { status: number, message: string, errors: Record<string, string> }
 * Includes an auth-header extension point for future Spring Security / JWT milestones.
 */

export class ApiError extends Error {
    constructor({ status, message, fieldErrors = {}, isNetworkError = false }) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.fieldErrors = fieldErrors;
        this.isNetworkError = isNetworkError;
    }
}

let authTokenProvider = null;
let unauthorizedHandler = null;

export function setAuthTokenProvider(provider) {
    authTokenProvider = provider;
}

export function setUnauthorizedHandler(handler) {
    unauthorizedHandler = handler;
}

function buildHeaders(hasBody, customHeaders = {}) {
    const headers = {
        Accept: "application/json",
        ...customHeaders
    };
    if (hasBody && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
    }
    if (typeof authTokenProvider === "function") {
        const token = authTokenProvider();
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }
    }
    return headers;
}

async function parseErrorBody(response) {
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
        try {
            const payload = await response.json();
            return {
                message: payload?.message || `Request failed (${response.status})`,
                fieldErrors: payload?.errors && typeof payload.errors === "object" ? payload.errors : {}
            };
        } catch {
            // Fall through to generic status message
        }
    }

    if (response.status >= 500) {
        return {
            message: `Server error (${response.status}). Check your backend logs for details.`,
            fieldErrors: {}
        };
    }

    return {
        message: response.statusText || `Request failed (${response.status})`,
        fieldErrors: {}
    };
}

export async function request(path, { method = "GET", body, headers, signal, skipAuthRedirect = false } = {}) {
    const hasBody = body !== undefined;
    const requestHeaders = buildHeaders(hasBody, headers);
    const sentAuthHeader = Boolean(requestHeaders.Authorization);

    let response;
    try {
        response = await fetch(path, {
            method,
            headers: requestHeaders,
            body: hasBody ? JSON.stringify(body) : undefined,
            signal
        });
    } catch (err) {
        if (err?.name === "AbortError") {
            throw err;
        }
        throw new ApiError({
            status: 0,
            message: "Unable to reach the Inkwell server. Make sure Spring Boot is running.",
            isNetworkError: true
        });
    }

    if (response.status === 401 && sentAuthHeader && !skipAuthRedirect && typeof unauthorizedHandler === "function") {
        unauthorizedHandler();
    }

    if (!response.ok) {
        const { message, fieldErrors } = await parseErrorBody(response);
        throw new ApiError({
            status: response.status,
            message,
            fieldErrors
        });
    }

    if (response.status === 204) {
        return null;
    }

    const text = await response.text();
    if (!text) return null;
    return JSON.parse(text);
}
