"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/admin-shell";
import { createAdminUser, getAdminUsers, revokeAdminSessions, updateAdminUserRole, watchAdminRecordEvents, type AdminUser } from "@/services/adminApi";

const emptyForm = { username: "", email: "", nickname: "", password: "", role: "ROLE_ADMIN" as "ROLE_ADMIN" | "ROLE_ADMIN_READ_ONLY" };

export default function AdminAccountsPage() {
  const router = useRouter();
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [roleDrafts, setRoleDrafts] = useState<Record<number, "ROLE_ADMIN" | "ROLE_ADMIN_READ_ONLY">>({});
  const [updatingRoleId, setUpdatingRoleId] = useState<number | null>(null);
  const [revokingSessionsId, setRevokingSessionsId] = useState<number | null>(null);
  const [reasonAction, setReasonAction] = useState<{ kind: "role" | "sessions"; user: AdminUser } | null>(null);
  const [reasonDraft, setReasonDraft] = useState("");

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const request = controller;
      getAdminUsers("", 0, 100, request.signal).then((page) => {
        if (active && !request.signal.aborted) {
          const adminAccounts = page.content.filter((user) => user.role === "ROLE_ADMIN" || user.role === "ROLE_ADMIN_READ_ONLY");
          setAdmins(adminAccounts);
          setRoleDrafts(Object.fromEntries(adminAccounts.map((user) => [user.id, user.role as "ROLE_ADMIN" | "ROLE_ADMIN_READ_ONLY"])));
          setError("");
        }
      }).catch((cause) => {
        if (active && !request.signal.aborted) setError(cause instanceof Error ? cause.message : "관리자 목록을 불러오지 못했습니다.");
      }).finally(() => { if (active && !request.signal.aborted) setLoading(false); });
    };
    load();
    const events = new AbortController();
    void watchAdminRecordEvents("USER_ACTIVITY", load, events.signal);
    const interval = window.setInterval(load, 10000);
    return () => { active = false; controller?.abort(); events.abort(); window.clearInterval(interval); };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    try { const created = await createAdminUser(form); setAdmins((current) => [created, ...current]); setRoleDrafts((current) => ({ ...current, [created.id]: created.role as "ROLE_ADMIN" | "ROLE_ADMIN_READ_ONLY" })); setForm(emptyForm); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "관리자를 추가하지 못했습니다."); }
    finally { setSaving(false); }
  }

  async function saveRole(user: AdminUser, reason: string) {
    const role = roleDrafts[user.id] ?? (user.role as "ROLE_ADMIN" | "ROLE_ADMIN_READ_ONLY");
    if (role === user.role) return;
    if (!reason.trim()) return;
    setUpdatingRoleId(user.id); setError("");
    try {
      const updated = await updateAdminUserRole(user.id, role, reason.trim());
      setAdmins((current) => current.map((item) => item.id === updated.id ? updated : item));
      closeReasonAction();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "관리자 역할을 변경하지 못했습니다.");
    } finally { setUpdatingRoleId(null); }
  }

  function closeReasonAction() {
    setReasonAction(null);
    setReasonDraft("");
  }

  async function revokeSessions(user: AdminUser, reason: string) {
    if (!reason.trim()) return;
    setRevokingSessionsId(user.id); setError("");
    try {
      const result = await revokeAdminSessions(user.id, reason.trim());
      if (result.currentSessionRevoked) {
        localStorage.removeItem("accessToken");
        router.replace("/login");
      } else {
        setError(`${result.username} 계정의 기존 로그인 세션을 종료했습니다.`);
        closeReasonAction();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "관리자 로그인을 종료하지 못했습니다.");
    } finally { setRevokingSessionsId(null); }
  }

  return <div>
    <PageHeader eyebrow="ADMIN ACCOUNTS" title="관리자 계정" description="회원 DB의 관리자 역할 계정을 조회하고 새 관리자를 추가합니다." />
    {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <form onSubmit={submit} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2">
      <input required maxLength={50} value={form.username} onChange={(e) => setForm({...form,username:e.target.value})} placeholder="아이디" className="rounded-lg border px-3 py-2 text-sm" />
      <input required type="email" maxLength={100} value={form.email} onChange={(e) => setForm({...form,email:e.target.value})} placeholder="이메일" className="rounded-lg border px-3 py-2 text-sm" />
      <input required value={form.nickname} onChange={(e) => setForm({...form,nickname:e.target.value})} placeholder="표시 이름" className="rounded-lg border px-3 py-2 text-sm" />
      <input required type="password" minLength={10} autoComplete="new-password" value={form.password} onChange={(e) => setForm({...form,password:e.target.value})} placeholder="임시 비밀번호 (10자 이상)" className="rounded-lg border px-3 py-2 text-sm" />
      <select value={form.role} onChange={(e) => setForm({...form,role:e.target.value as typeof form.role})} className="rounded-lg border px-3 py-2 text-sm" aria-label="관리자 역할"><option value="ROLE_ADMIN">운영 관리자 · 조회 및 조치</option><option value="ROLE_ADMIN_READ_ONLY">조회 전용 관리자</option></select>
      <button disabled={saving} className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50 sm:col-span-2">{saving ? "저장 중..." : "관리자 계정 생성"}</button>
    </form>
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm"><table className="w-full min-w-[680px] text-left text-xs">
      <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-500"><tr><th className="p-4">관리자</th><th className="p-4">이메일</th><th className="p-4">상태</th><th className="p-4">역할</th><th className="p-4">등록일</th><th className="p-4">변경</th><th className="p-4">로그인 세션</th></tr></thead>
      <tbody className="divide-y divide-slate-100 text-slate-700">{loading ? <tr><td colSpan={7} className="p-8 text-center text-slate-400">불러오는 중...</td></tr> : admins.length ? admins.map((user) => <tr key={user.id}><td className="p-4"><p className="font-semibold">{user.nickname}</p><p className="text-[11px] text-slate-400">{user.username}</p></td><td className="p-4">{user.email}</td><td className="p-4">{user.status}</td><td className="p-4">{user.role === "ROLE_ADMIN_READ_ONLY" ? "조회 전용" : "운영 관리자"}</td><td className="p-4">{user.createdAt?.slice(0,10) ?? "—"}</td><td className="p-4"><div className="flex items-center gap-2"><select value={roleDrafts[user.id] ?? user.role} onChange={(event) => setRoleDrafts((current) => ({ ...current, [user.id]: event.target.value as "ROLE_ADMIN" | "ROLE_ADMIN_READ_ONLY" }))} className="rounded-lg border px-2 py-1.5 text-xs"><option value="ROLE_ADMIN">운영 관리자</option><option value="ROLE_ADMIN_READ_ONLY">조회 전용</option></select><button type="button" disabled={updatingRoleId === user.id || (roleDrafts[user.id] ?? user.role) === user.role} onClick={() => { setReasonDraft(""); setReasonAction({ kind: "role", user }); }} className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40">저장</button></div></td><td className="p-4"><button type="button" disabled={revokingSessionsId === user.id} onClick={() => { setReasonDraft(""); setReasonAction({ kind: "sessions", user }); }} className="whitespace-nowrap rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-50">{revokingSessionsId === user.id ? "종료 중..." : "로그인 종료"}</button></td></tr>) : <tr><td colSpan={7} className="p-8 text-center text-slate-400">관리자 계정이 없습니다.</td></tr>}</tbody>
    </table></div>
    {reasonAction && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="presentation">
      <section role="dialog" aria-modal="true" aria-labelledby="admin-action-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <h2 id="admin-action-title" className="text-lg font-bold text-slate-900">{reasonAction.kind === "sessions" ? "관리자 로그인 종료" : "관리자 권한 변경"}</h2>
        <p className="mt-2 text-sm text-slate-600">{reasonAction.kind === "sessions" ? `${reasonAction.user.nickname} 계정의 기존 로그인 토큰을 모두 종료합니다.` : `${reasonAction.user.nickname} 계정의 역할을 변경합니다.`}</p>
        <label htmlFor="admin-action-reason" className="mt-4 block text-xs font-bold text-slate-700">처리 사유</label>
        <textarea id="admin-action-reason" maxLength={300} value={reasonDraft} onChange={(event) => setReasonDraft(event.target.value)} placeholder="처리 사유를 입력해 주세요" className="mt-2 min-h-24 w-full rounded-lg border border-slate-200 p-3 text-sm outline-none focus:ring-2 focus:ring-slate-300" />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={() => { if (reasonAction.kind === "role") setRoleDrafts((current) => ({ ...current, [reasonAction.user.id]: reasonAction.user.role as "ROLE_ADMIN" | "ROLE_ADMIN_READ_ONLY" })); closeReasonAction(); }} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">취소</button>
          <button type="button" disabled={!reasonDraft.trim() || updatingRoleId !== null || revokingSessionsId !== null} onClick={() => reasonAction.kind === "sessions" ? void revokeSessions(reasonAction.user, reasonDraft) : void saveRole(reasonAction.user, reasonDraft)} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{reasonAction.kind === "sessions" ? "로그인 종료" : "권한 변경 저장"}</button>
        </div>
      </section>
    </div>}
  </div>;
}
