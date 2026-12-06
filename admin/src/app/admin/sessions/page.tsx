import { AdminRecordsPage } from "@/components/admin-records-page";
export default function AdminSessionsPage() { return <AdminRecordsPage type="ADMIN_SESSION" eyebrow="ADMIN SIGN-INS" title="관리자 로그인 기록" description="로그인 기록은 여기서 확인하고, 계정의 모든 로그인 토큰 종료는 관리자 계정 화면에서 처리합니다." canCreate={false} readOnly />; }
