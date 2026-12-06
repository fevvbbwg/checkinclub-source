"use client";

import { type FormEvent, useState } from "react";
import { getDashboardSummary } from "@/services/adminApi";
import { login } from "@/services/auth";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      // 이전 브라우저 세션이 만료된 경우 잘못된 토큰을 재사용하지 않습니다.
      localStorage.removeItem("accessToken");
      const response = await login({ username, password });
      const accessToken = response.data?.accessToken;
      if (!accessToken) throw new Error("로그인 응답에 토큰이 없습니다.");

      await getDashboardSummary({
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      localStorage.setItem("accessToken", accessToken);
      window.location.replace("/dashboard");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "로그인에 실패했습니다.";
      setError(message.includes("403") ? "관리자 권한이 있는 계정으로 로그인해 주세요." : message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 px-4 py-10">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 shadow-xl"
      >
        <p className="text-xs font-bold tracking-wide text-rose-600">CHECKINCLUB ADMIN</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">관리자 로그인</h1>
        <p className="mt-2 text-sm text-slate-500">관리자 권한이 있는 계정으로 로그인해 주세요.</p>
        <div className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            아이디
            <input
              autoComplete="username"
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-rose-500"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            비밀번호
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-rose-500"
            />
          </label>
        </div>
        {error && <p role="alert" className="mt-4 text-sm text-rose-600">{error}</p>}
        <button
          type="submit"
          disabled={submitting}
          className="mt-6 w-full rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-700 disabled:cursor-wait disabled:opacity-60"
        >
          {submitting ? "로그인 중..." : "로그인"}
        </button>
      </form>
    </main>
  );
}
