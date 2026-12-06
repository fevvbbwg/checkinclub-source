"use client";

import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/admin-shell";
import { getAdminUsers, updateAdminUserStatus, watchAdminRecordEvents, type AdminUser } from "@/services/adminApi";
import { RotateCcw, Search } from "lucide-react";

export default function SuspendedUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const requestController = controller;
      getAdminUsers("", 0, 100, requestController.signal)
        .then((page) => { if (active) { setUsers(page.content.filter((user) => user.status === "SUSPENDED")); setError(""); } })
        .catch((cause) => { if (active && !requestController.signal.aborted) setError(cause instanceof Error ? cause.message : "회원 목록을 불러오지 못했습니다."); })
        .finally(() => { if (active) setLoading(false); });
    };
    load();
    const activityController = new AbortController();
    void watchAdminRecordEvents("USER_ACTIVITY", load, activityController.signal);
    const interval = window.setInterval(load, 10000);
    return () => { active = false; controller?.abort(); activityController.abort(); window.clearInterval(interval); };
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((user) => !query || [user.nickname, user.email, user.username].some((value) => value.toLowerCase().includes(query)));
  }, [search, users]);

  async function restore(user: AdminUser) {
    const reason = window.prompt("회원 활성화 사유를 입력해 주세요.");
    if (!reason?.trim()) return;
    try {
      await updateAdminUserStatus(user.id, "ACTIVE", reason.trim());
      setUsers((current) => current.filter((item) => item.id !== user.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "회원 상태를 변경하지 못했습니다.");
    }
  }

  return <div>
    <PageHeader eyebrow="USER MANAGEMENT" title="정지 회원" description="DB에서 정지 상태인 회원을 조회하고 활성 상태로 복구합니다." />
    {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <div className="mb-5 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"><Search size={16} className="text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="회원 이름, 이메일 검색" className="w-full bg-transparent text-sm outline-none" /></div>
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm"><table className="w-full min-w-[620px] text-left text-xs">
      <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-500"><tr><th className="p-4">회원</th><th className="p-4">이메일</th><th className="p-4">계정 상태</th><th className="p-4 text-right">조치</th></tr></thead>
      <tbody className="divide-y divide-slate-100 text-slate-700">{loading ? <tr><td colSpan={4} className="p-8 text-center text-slate-400">불러오는 중...</td></tr> : filtered.length ? filtered.map((user) => <tr key={user.id}><td className="p-4 font-semibold">{user.nickname || user.username}</td><td className="p-4">{user.email}</td><td className="p-4">{user.status}</td><td className="p-4 text-right"><button onClick={() => void restore(user)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold hover:bg-slate-50"><RotateCcw size={13} />복구</button></td></tr>) : <tr><td colSpan={4} className="p-8 text-center text-slate-400">정지된 회원이 없습니다.</td></tr>}</tbody>
    </table></div>
  </div>;
}
