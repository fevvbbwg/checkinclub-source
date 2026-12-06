"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/admin-shell";
import { adjustAdminUserRewards, getAdminUsers, watchAdminRecordEvents, type AdminUser } from "@/services/adminApi";
import { Search, SlidersHorizontal } from "lucide-react";

export default function PointAdjustmentPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [expDelta, setExpDelta] = useState("0");
  const [ptDelta, setPtDelta] = useState("0");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const requestController = controller;
      getAdminUsers("", 0, 100, requestController.signal).then((page) => {
        if (active) { setUsers(page.content); setError(""); }
      }).catch((cause) => {
        if (active && !requestController.signal.aborted) setError(cause instanceof Error ? cause.message : "회원 데이터를 불러오지 못했습니다.");
      }).finally(() => { if (active) setLoading(false); });
    };
    load();
    const activityController = new AbortController();
    void watchAdminRecordEvents("USER_ACTIVITY", load, activityController.signal);
    const interval = window.setInterval(load, 10000);
    return () => { active = false; controller?.abort(); activityController.abort(); window.clearInterval(interval); };
  }, []);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((user) => !query || [user.nickname, user.username, user.email].some((value) => value.toLowerCase().includes(query)));
  }, [search, users]);

  async function submit(event: FormEvent<HTMLFormElement>, user: AdminUser) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const updated = await adjustAdminUserRewards(user.id, Number(expDelta), Number(ptDelta), reason);
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
      setSelected(null);
      setExpDelta("0"); setPtDelta("0"); setReason("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "보상을 조정하지 못했습니다.");
    } finally { setSaving(false); }
  }

  return <div>
    <PageHeader eyebrow="POINT ADJUSTMENTS" title="포인트·경험치 보정" description="저장하면 회원의 실제 잔액이 바뀌고 조정 사유가 감사 기록에 남습니다." />
    {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <div className="mb-5 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"><Search size={16} className="text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="아이디, 이름, 이메일 검색" className="w-full bg-transparent text-sm outline-none" /></div>
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm"><table className="w-full min-w-[700px] text-left text-xs">
      <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-500"><tr><th className="p-4">회원</th><th className="p-4">EXP</th><th className="p-4">PT</th><th className="p-4">보정</th></tr></thead>
      <tbody className="divide-y divide-slate-100 text-slate-700">{loading ? <tr><td colSpan={4} className="p-8 text-center text-slate-400">불러오는 중...</td></tr> : visible.length ? visible.map((user) => <tr key={user.id}>
        <td className="p-4"><p className="font-semibold text-slate-900">{user.nickname}</p><p className="text-[11px] text-slate-400">{user.username} · #{user.id}</p></td><td className="p-4">{user.exp.toLocaleString()}</td><td className="p-4">{user.pt.toLocaleString()}</td>
        <td className="p-4">{selected === user.id ? <form onSubmit={(event) => void submit(event, user)} className="flex flex-wrap items-center gap-2">
          <input type="number" aria-label="경험치 증감" value={expDelta} onChange={(event) => setExpDelta(event.target.value)} className="w-24 rounded-lg border border-slate-200 px-2 py-1.5" placeholder="EXP ±" />
          <input type="number" aria-label="포인트 증감" value={ptDelta} onChange={(event) => setPtDelta(event.target.value)} className="w-24 rounded-lg border border-slate-200 px-2 py-1.5" placeholder="PT ±" />
          <input required value={reason} onChange={(event) => setReason(event.target.value)} className="min-w-40 flex-1 rounded-lg border border-slate-200 px-2 py-1.5" placeholder="보정 사유" />
          <button disabled={saving} className="rounded-lg bg-slate-900 px-3 py-1.5 font-bold text-white disabled:opacity-50">저장</button><button type="button" onClick={() => setSelected(null)} className="rounded-lg border px-3 py-1.5">취소</button>
        </form> : <button onClick={() => {setSelected(user.id);setExpDelta("0");setPtDelta("0");}} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold hover:bg-slate-50"><SlidersHorizontal size={13} />조정</button>}</td>
      </tr>) : <tr><td colSpan={4} className="p-8 text-center text-slate-400">회원 데이터가 없습니다.</td></tr>}</tbody>
    </table></div>
  </div>;
}
