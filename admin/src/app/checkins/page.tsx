"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/admin-shell";
import { deleteAdminCheckin, getAdminCheckins, watchAdminRecordEvents, type AdminCheckIn } from "@/services/adminApi";
import { Heart, MessageSquare, Search, Trash2 } from "lucide-react";

function statusLabel(status: string | null) {
  if (!status) return "상태 미확인";
  return status.toLowerCase().replaceAll("_", " ");
}

export default function CheckinsPage() {
  const [items, setItems] = useState<AdminCheckIn[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const requestController = controller;
      getAdminCheckins("ALL", 0, 100, requestController.signal)
        .then((page) => { if (active) { setItems(page.content); setError(""); } })
        .catch((cause) => { if (active && !requestController.signal.aborted) setError(cause instanceof Error ? cause.message : "체크인 목록을 불러오지 못했습니다."); })
        .finally(() => { if (active) setLoading(false); });
    };
    load();
    const activityController = new AbortController();
    void watchAdminRecordEvents("USER_ACTIVITY", load, activityController.signal);
    const interval = window.setInterval(load, 10000);
    return () => { active = false; controller?.abort(); activityController.abort(); window.clearInterval(interval); };
  }, []);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) => [
      item.nickname ?? "",
      item.note ?? "",
      item.goalTitle ?? "",
      item.actionTitle ?? "",
      String(item.checkInId),
      String(item.userId ?? ""),
    ].some((value) => value.toLowerCase().includes(query)));
  }, [items, searchQuery]);

  async function handleDelete(item: AdminCheckIn) {
    const reason = window.prompt("체크인 삭제 사유를 입력해 주세요.");
    if (!reason?.trim()) return;
    if (!window.confirm(`체크인 #${item.checkInId}을(를) 삭제할까요? 이 작업은 되돌릴 수 없습니다.`)) return;
    setDeletingId(item.checkInId);
    setError("");
    try {
      await deleteAdminCheckin(item.checkInId, reason.trim());
      setItems((current) => current.filter((entry) => entry.checkInId !== item.checkInId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "체크인을 삭제하지 못했습니다.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <PageHeader eyebrow="CONTENT MODERATION" title="체크인 피드" description="백엔드 체크인 피드를 조회하고 삭제합니다." />
      <div className="mb-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
        <Search size={16} className="text-slate-400" />
        <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="작성자, 내용, 목표명, ID 검색" className="w-full bg-transparent text-sm outline-none" />
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <div className="space-y-4">
        {loading ? (
          <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">불러오는 중...</p>
        ) : filteredItems.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">체크인 데이터가 없습니다.</p>
        ) : filteredItems.map((item) => (
          <article key={item.checkInId} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-bold text-slate-900">{item.nickname || "알 수 없는 회원"}</h2>
                <p className="mt-1 text-xs text-slate-400">회원 #{item.userId ?? "—"} · 체크인 #{item.checkInId} · {item.checkinTime?.replace("T", " ").slice(0, 16) ?? item.checkinDate ?? "날짜 미상"}</p>
                <p className="mt-2 text-xs text-slate-500">{item.goalTitle || "목표 미지정"}{item.actionTitle ? ` · ${item.actionTitle}` : ""}</p>
                <Link href={`/checkins/${item.checkInId}`} className="mt-2 inline-flex text-xs font-semibold text-blue-700 hover:text-blue-900">체크인 상세 보기 →</Link>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">{statusLabel(item.status)}</span>
                <button disabled={deletingId === item.checkInId} onClick={() => void handleDelete(item)} className="flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60">
                  <Trash2 size={14} />{deletingId === item.checkInId ? "삭제 중" : "삭제"}
                </button>
              </div>
            </div>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{item.note || "내용이 없습니다."}</p>
            {item.proofImageUrl && <img src={item.proofImageUrl} alt="체크인 인증" className="mt-3 h-40 max-w-full rounded-xl border border-slate-200 object-cover" />}
            <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-3 text-xs font-bold text-slate-400">
              <span className="flex items-center gap-1"><Heart size={14} className="text-rose-500" />{item.likeCount}</span>
              <span className="flex items-center gap-1"><MessageSquare size={14} className="text-blue-500" />{item.commentCount}</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
