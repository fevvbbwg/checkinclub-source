export interface User {
    userId: string;
    email: string;
    username: string;
    profileImage: string;
    createdAt: string;

}

export interface LoginRequest {
    email: string;
    password: string;
}

export interface LoginResponse{
    user: User;
    token: string;
    refreshToken: string;
}

export interface SignupRequest {
    email: string;
    username: string;
    password: string;
    passwordConfirm: string;
}

export interface SignupResponse {
    user: User;
    token: string;
    refreshToken: string;
}

export interface AuthError {
    message: string;
    code?:string;
    statusCode?: number;
}