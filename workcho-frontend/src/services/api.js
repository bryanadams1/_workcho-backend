
const API_BASE_URL = "http://10.205.19.95:8080/api";

let csrfToken = null;
let unauthorizedHandler = null;

export function registerUnauthorizedHandler(handler) {
    unauthorizedHandler = handler;

    return () => {
        if (unauthorizedHandler === handler) {
            unauthorizedHandler = null;
        }
    };
}

function handleUnauthorized() {
    csrfToken = null;

    if (unauthorizedHandler) {
        unauthorizedHandler();
    }
}

export async function initializeCsrf() {
    const response = await fetch(`${API_BASE_URL}/auth/csrf`, {
        method: "GET",
        credentials: "include",
        headers: {
            Accept: "application/json"
        }
    });

    if (!response.ok) {
        throw new Error("Could not initialize security token.");
    }

    const data = await response.json();

    csrfToken = data.token;

    if (!csrfToken) {
        throw new Error("Security token was not returned by the server.");
    }

    return csrfToken;
}

// Safely handles JSON, plain text and empty responses
async function readResponse(response) {
    if (response.status === 204) {
        return null;
    }

    const text = await response.text();

    if (!text) {
        return null;
    }

    try {
        return JSON.parse(text);
    } catch {
        return text;
    }
}

export async function apiRequest(path, options = {}) {
    const method = (options.method || "GET").toUpperCase();

    const headers = {
        Accept: "application/json, text/plain, */*",
        ...(options.headers || {})
    };

    const isFormData =
        typeof FormData !== "undefined" &&
        options.body instanceof FormData;

    if (options.body && !isFormData && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
    }

    if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
        if (!csrfToken) {
            await initializeCsrf();
        }

        headers["X-XSRF-TOKEN"] = csrfToken;
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        method,
        headers,
        credentials: "include"
    });

    if (response.status === 401) {
        handleUnauthorized();
        throw new Error("Your session has expired. Please log in again.");
    }

    if (response.status === 403) {
        throw new Error("Access denied. Please refresh the page and try again.");
    }

    const responseType = options.responseType || "json";

    if (!response.ok) {
        const errorData = await readResponse(response);

        const message =
            typeof errorData === "string"
                ? errorData
                : errorData?.message ||
                  errorData?.error ||
                  errorData?.detail ||
                  `Request failed (${response.status}).`;

        throw new Error(message);
    }

    if (responseType === "blob") {
        return response.blob();
    }

    if (responseType === "arrayBuffer") {
        return response.arrayBuffer();
    }

    if (responseType === "text") {
        return response.text();
    }

    return readResponse(response);
}

export async function downloadFile(path, fallbackFilename) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
        method: "GET",
        credentials: "include"
    });

    if (response.status === 401) {
        handleUnauthorized();
        throw new Error("Your session has expired. Please log in again.");
    }

    if (response.status === 403) {
        throw new Error("You do not have permission to download this report.");
    }

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "File download failed.");
    }

    const blob = await response.blob();

    const disposition =
        response.headers.get("Content-Disposition") || "";

    const filenameMatch =
        disposition.match(/filename="?([^"]+)"?/i);

    const filename = filenameMatch
        ? filenameMatch[1]
        : fallbackFilename;

    const fileUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = fileUrl;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.URL.revokeObjectURL(fileUrl);
}

export function clearCsrfToken() {
    csrfToken = null;
}
