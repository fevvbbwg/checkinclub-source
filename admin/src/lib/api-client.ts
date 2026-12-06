export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8082";

export async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const isLoginRequest = endpoint === "/api/auth/login";
    const token = typeof window !== "undefined" && !isLoginRequest
        ? localStorage.getItem("accessToken")
        : null;
    const headers = new Headers(options.headers);

    if (options.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }
    if (token && !headers.has("Authorization")) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    const requestInit: RequestInit = { ...options, headers };
    let response: Response;
    try {
        response = await fetch(`${API_BASE_URL}${endpoint}`, requestInit);
    } catch (cause) {
        const method = (options.method ?? "GET").toUpperCase();
        if (method !== "GET" || options.signal?.aborted || !(cause instanceof TypeError)) throw cause;
        await new Promise((resolve) => setTimeout(resolve, 300));
        if (options.signal?.aborted) throw cause;
        response = await fetch(`${API_BASE_URL}${endpoint}`, requestInit);
    }

    if (!response.ok) {
        const errorData: unknown = await response.json().catch(() => null);
        if (response.status === 401 && typeof window !== "undefined" && !isLoginRequest) {
            localStorage.removeItem("accessToken");
            if (window.location.pathname !== "/login") {
                window.location.assign("/login");
            }
        }
        const message =
            typeof errorData === "object" && errorData !== null && "message" in errorData &&
            typeof errorData.message === "string"
                ? errorData.message
                : `API 요청 오류: ${response.status}`;
        throw new Error(message);
    }

    if (response.status === 204) {
        return undefined as T;
    }

    return response.json();
}
