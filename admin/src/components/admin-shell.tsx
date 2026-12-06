"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Inbox,
  Settings,
  ShieldCheck,
  Sun,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

// icon 타입을 any 대신 LucideIcon으로 수정
interface MenuItem {
  label: string;
  icon: LucideIcon;
  href?: string;
  badge?: string;
  subItems?: { label: string; href: string }[];
}

const menuList: MenuItem[] = [
  {
    label: "1. 대시보드",
    icon: LayoutDashboard,
    href: "/dashboard",
  },
  {
    label: "2. 통합 처리함",
    icon: Inbox,
    href: "/inbox",
  },
  {
    label: "3. 권한 & 인증",
    icon: Users,
    subItems: [
      { label: "관리자 계정 & 역할", href: "/admin/accounts" },
      { label: "로그인 이력 & 세션", href: "/admin/sessions" },
      { label: "조치 감사 로그", href: "/admin/audit-logs" },
    ],
  },
  {
    label: "4. 회원 관리",
    icon: Users,
    subItems: [
      { label: "전체 회원 조회", href: "/users" },
      { label: "제재 & 정지 회원", href: "/users/suspended" },
      { label: "앱 사용자 활동", href: "/users/activity" },
    ],
  },
  {
    label: "5. 피드 & 체크인",
    icon: ShieldCheck,
    subItems: [
      { label: "체크인 피드 모더레이션", href: "/checkins" },
    ],
  },
  {
    label: "6. 크루 관리",
    icon: FolderKanban,
    subItems: [
      { label: "크루 목록 & 조회", href: "/crews" },
      { label: "비정상/유휴 크루", href: "/crews/inactive" },
    ],
  },
  {
    label: "7. 목표 & 레이스",
    icon: Trophy,
    subItems: [
      { label: "목표 달성 현황", href: "/goals" },
      { label: "포인트/경험치 보정", href: "/goals/points" },
    ],
  },
  {
    label: "8. 알림 운영",
    icon: Megaphone,
    subItems: [
      { label: "푸시 알림 발송", href: "/push" },
      { label: "체크인 자동 안내", href: "/push/rules" },
    ],
  },
  {
    label: "9. 통계 & 리포트",
    icon: FileSpreadsheet,
    subItems: [
      { label: "회원 & 활성 지표", href: "/stats/users" },
      { label: "체크인 & 완주율", href: "/stats/checkins" },
      { label: "신고 & 푸시 통계", href: "/stats/reports" },
    ],
  },
  {
    label: "10. AI & 시스템",
    icon: Settings,
    subItems: [
      { label: "AI 모니터링", href: "/ai" },
      { label: "시스템 상태", href: "/system" },
    ],
  },
];

function subscribeToAuth(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getAuthSnapshot() {
  return Boolean(localStorage.getItem("accessToken"));
}

function getServerAuthSnapshot() {
  return false;
}

function subscribeToHydration() {
  return () => undefined;
}

function getHydratedSnapshot() {
  return true;
}

function getServerHydratedSnapshot() {
  return false;
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [openSubmenu, setOpenSubmenu] = useState<string | null>("2. 권한 & 인증");
  const [mobileMenuPath, setMobileMenuPath] = useState<string | null>(null);
  const mobileMenuOpen = mobileMenuPath === pathname;
  const authReady = useSyncExternalStore(subscribeToHydration, getHydratedSnapshot, getServerHydratedSnapshot);
  const authenticated = useSyncExternalStore(subscribeToAuth, getAuthSnapshot, getServerAuthSnapshot);

  useEffect(() => {
    const isDark = localStorage.getItem("admin-theme") === "dark";
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
    // Hydrate the theme control from the browser-only persisted preference after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDarkMode(isDark);
  }, []);

  const toggleTheme = () => {
    const nextTheme = darkMode ? "light" : "dark";
    document.documentElement.dataset.theme = nextTheme;
    localStorage.setItem("admin-theme", nextTheme);
    setDarkMode(nextTheme === "dark");
  };

  useEffect(() => {
    if (authReady && pathname !== "/login" && pathname !== "/dashboard-preview" && !authenticated) {
      router.replace("/login");
    }
  }, [authReady, authenticated, pathname, router]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuPath(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileMenuOpen]);

  if (pathname === "/login") return <>{children}</>;
  if (!authReady) return <main className="min-h-screen bg-white" />;

  const toggleSubmenu = (label: string) => {
    if (collapsed) setCollapsed(false);
    setOpenSubmenu(openSubmenu === label ? null : label);
  };

  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    setMobileMenuPath(null);
    router.replace("/login");
  };

  return (
      <main className="min-h-screen min-w-0 bg-white text-slate-900 antialiased">
        <div className="flex min-h-screen min-w-0">
          {/* LuckyStrike 다크 사이드바 */}
          <aside
              className={`hidden flex-col bg-[#0F172A] text-slate-300 transition-all duration-300 ease-in-out lg:flex ${
                  collapsed ? "w-20" : "w-64"
              }`}
          >
            {/* 로고 & 토글 영역 */}
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
              {!collapsed ? (
                  <div className="flex items-center gap-3">
                    <button
                        onClick={() => setCollapsed(!collapsed)}
                        className="text-slate-400 hover:text-white transition"
                        title="사이드바 축소"
                    >
                      <Menu size={20} />
                    </button>
                    <CheckInClubMark sizeClass="h-9 w-9" />
                    <span className="text-[15px] font-extrabold tracking-tight text-white">
                      <span>CheckIn</span><span className="text-rose-300">Club</span>
                    </span>
                  </div>
              ) : (
                  <button
                      onClick={() => setCollapsed(!collapsed)}
                      className="mx-auto rounded-xl transition hover:scale-105"
                      title="사이드바 펼치기"
                      aria-label="사이드바 펼치기"
                  >
                    <CheckInClubMark sizeClass="h-9 w-9" />
                  </button>
              )}
            </div>

            {/* 메뉴 탐색 영역 */}
            <nav className="flex-1 space-y-1.5 overflow-y-auto p-3" aria-label="관리자 내비게이션">
              {menuList.map((item) => {
                const Icon = item.icon;
                const hasSub = !!item.subItems;
                const isSubOpen = openSubmenu === item.label;
                const isActiveSingle =
                    item.href === "/"
                        ? pathname === "/"
                        : item.href && pathname.startsWith(item.href);

                if (hasSub) {
                  // 서브메뉴 중 하나라도 현재 경로와 일치하는지 판별
                  const isChildActive = item.subItems?.some((sub) =>
                      pathname.startsWith(sub.href)
                  );

                  return (
                      <div key={item.label} className="space-y-1">
                        <button
                            onClick={() => toggleSubmenu(item.label)}
                            className={`w-full flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-medium transition-all ${
                                isChildActive
                                    ? "bg-rose-600 text-white font-bold shadow-lg shadow-rose-600/25"
                                    : isSubOpen
                                        ? "bg-slate-800/60 text-white font-medium"
                                        : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
                            } ${collapsed ? "justify-center px-0" : ""}`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Icon size={19} className="shrink-0" />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </div>
                          {!collapsed && (
                              <div className="flex items-center gap-1.5">
                                {item.badge && (
                                    <span className="flex size-5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                              {item.badge}
                            </span>
                                )}
                                {isSubOpen ? (
                                    <ChevronDown size={16} />
                                ) : (
                                    <ChevronRight size={16} />
                                )}
                              </div>
                          )}
                        </button>

                        {/* 하위 서브메뉴 */}
                        {!collapsed && isSubOpen && (
                            <div className="ml-9 space-y-1 pt-1 pb-2">
                              {item.subItems?.map((sub) => {
                                const isSubActive = pathname === sub.href;
                                return (
                                    <Link
                                        key={sub.href}
                                        href={sub.href}
                                        className={`block rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                                            isSubActive
                                                ? "text-rose-400 font-bold"
                                                : "text-slate-400 hover:text-slate-200"
                                        }`}
                                    >
                                      {sub.label}
                                    </Link>
                                );
                              })}
                            </div>
                        )}
                      </div>
                  );
                }

                return (
                    <Link
                        key={item.label}
                        href={item.href || "#"}
                        className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-all ${
                            isActiveSingle
                                ? "bg-rose-600 text-white font-bold shadow-lg shadow-rose-600/25"
                                : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
                        } ${collapsed ? "justify-center px-0" : ""}`}
                    >
                      <Icon size={19} className="shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                );
              })}
            </nav>

            {/* 하단 로그아웃 */}
            <div className="border-t border-slate-800 p-3">
              <button
                  onClick={() => {
                    handleLogout();
                  }}
                  className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-400 hover:bg-slate-800 hover:text-rose-400 transition ${
                      collapsed ? "justify-center px-0" : ""
                  }`}
              >
                <LogOut size={18} />
                {!collapsed && <span>로그아웃</span>}
              </button>
            </div>
          </aside>

          {mobileMenuOpen && <MobileAdminDrawer onClose={() => setMobileMenuPath(null)} onLogout={handleLogout} />}

          {/* 메인 콘텐츠 영역 */}
          <div className="flex min-w-0 flex-1 flex-col bg-white">
            <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between border-b border-slate-100 bg-white/95 px-3 backdrop-blur-md sm:h-16 sm:px-6">
              <div className="flex min-w-0 items-center gap-2 text-xs font-bold text-slate-700 sm:gap-3">
        <button type="button" onClick={() => setMobileMenuPath(pathname)} className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 lg:hidden" aria-label="관리자 메뉴 열기" aria-expanded={mobileMenuOpen} aria-controls="mobile-admin-navigation">
                  <Menu size={21} />
                </button>
                <CheckInClubMark sizeClass="h-8 w-8" />
                <span className="truncate"><span className="text-rose-600">CheckIn</span><span className="text-slate-900">Club</span><span className="ml-1.5 text-slate-500">Admin</span></span>
              </div>
              <button type="button" onClick={toggleTheme} className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100" aria-label={darkMode ? "라이트 모드로 전환" : "다크 모드로 전환"} title={darkMode ? "라이트 모드로 전환" : "다크 모드로 전환"}>
                {darkMode ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
                <span>{darkMode ? "라이트 모드" : "다크 모드"}</span>
              </button>
            </header>

            <div className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</div>
          </div>
        </div>
      </main>
  );
}

function CheckInClubMark({ sizeClass }: { sizeClass: string }) {
  return (
    <span className={`relative isolate inline-flex ${sizeClass} shrink-0 items-center justify-center rounded-[30%] bg-gradient-to-br from-rose-500 to-red-500 text-white shadow-[0_4px_12px_rgba(244,63,94,0.28)]`}>
      <span aria-hidden="true" className="absolute -inset-[18%] -z-10 rounded-full bg-rose-300/25 blur-[5px]" />
      <svg viewBox="0 0 64 64" className="h-[62%] w-[62%]" fill="none" aria-hidden="true"><path d="m17 33 11 11 21-24" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  );
}

function MobileAdminDrawer({ onClose, onLogout }: { onClose: () => void; onLogout: () => void }) {
  const pathname = usePathname();
  const [openSubmenu, setOpenSubmenu] = useState<string | null>("2. 권한 & 인증");

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="관리자 메뉴">
      <button type="button" className="absolute inset-0 h-full w-full bg-slate-950/55" onClick={onClose} aria-label="메뉴 닫기" />
      <aside id="mobile-admin-navigation" className="absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] max-w-full flex-col bg-[#0F172A] text-slate-300 shadow-2xl">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800 px-4">
          <div className="flex items-center gap-3">
            <CheckInClubMark sizeClass="h-9 w-9" />
            <span className="text-[15px] font-extrabold tracking-tight text-white"><span>CheckIn</span><span className="text-rose-300">Club</span></span>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white" aria-label="메뉴 닫기"><X size={20} /></button>
        </div>
        <nav className="flex-1 space-y-1.5 overflow-y-auto p-3" aria-label="모바일 관리자 내비게이션">
          {menuList.map((item) => {
            const Icon = item.icon;
            const active = item.href ? pathname === item.href : item.subItems?.some((sub) => pathname.startsWith(sub.href));
            const expanded = openSubmenu === item.label;
            if (item.subItems) {
              return (
                <div key={item.label} className="space-y-1">
                  <button type="button" onClick={() => setOpenSubmenu(expanded ? null : item.label)} aria-expanded={expanded} className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3.5 py-3 text-left text-sm font-medium ${active ? "bg-rose-600 font-bold text-white" : "text-slate-300 hover:bg-slate-800/60 hover:text-white"}`}>
                    <span className="flex min-w-0 items-center gap-3"><Icon size={19} className="shrink-0" /><span className="truncate">{item.label}</span></span>
                    {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </button>
                  {expanded && <div className="ml-9 space-y-1 pb-2 pt-1">{item.subItems.map((sub) => <Link key={sub.href} href={sub.href} onClick={onClose} aria-current={pathname === sub.href ? "page" : undefined} className={`block rounded-lg px-3 py-2.5 text-sm ${pathname === sub.href ? "font-bold text-rose-400" : "text-slate-400 hover:text-slate-200"}`}>{sub.label}</Link>)}</div>}
                </div>
              );
            }
            return <Link key={item.label} href={item.href ?? "/dashboard"} onClick={onClose} aria-current={active ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium ${active ? "bg-rose-600 font-bold text-white" : "text-slate-300 hover:bg-slate-800/60 hover:text-white"}`}><Icon size={19} className="shrink-0" /><span className="truncate">{item.label}</span></Link>;
          })}
        </nav>
        <div className="shrink-0 border-t border-slate-800 p-3">
          <button type="button" onClick={onLogout} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-rose-400"><LogOut size={18} /><span>로그아웃</span></button>
        </div>
      </aside>
    </div>
  );
}

export function PageHeader({
                             eyebrow,
                             title,
                             description,
                             action,
                           }: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
      <header className="mb-5 flex min-w-0 flex-wrap items-start justify-between gap-3 sm:mb-7 sm:gap-4">
        <div className="min-w-0 flex-1">
          {eyebrow && (
              <p className="mb-1 text-xs font-bold tracking-wide text-rose-600">
                {eyebrow}
              </p>
          )}
          <h1 className="break-words text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {title}
          </h1>
          {description && (
              <p className="mt-1.5 text-sm text-slate-500">{description}</p>
          )}
        </div>
        {action && <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">{action}</div>}
      </header>
  );
}
