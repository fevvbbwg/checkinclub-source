import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AdminShell } from "@/components/admin-shell";

const wantedSans = localFont({
    src: "./fonts/WantedSansVariable.woff2",
    variable: "--font-wanted-sans",
    display: "swap",
    weight: "400 1000",
});

export const metadata: Metadata = {
    title: "CheckInClub Admin",
    description: "CheckInClub 관리자 페이지",
};

export default function RootLayout({
                                       children,
                                   }: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="ko" className={wantedSans.variable}>
        <body className="antialiased">
        {/* 모든 페이지에 LuckyStrike 다크 사이드바 적용 */}
        <AdminShell>{children}</AdminShell>
        </body>
        </html>
    );
}
