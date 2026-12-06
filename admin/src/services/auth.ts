import { fetchApi } from "@/lib/api-client";

export interface LoginRequest {
    username: string;
    password: string;
}

export interface LoginResponse {
    accessToken: string;
}

export async function login(data: LoginRequest) {
    return fetchApi<{ data: LoginResponse; message: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(data),
    });
}