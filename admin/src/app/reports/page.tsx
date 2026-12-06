import { AdminRecordsPage } from "@/components/admin-records-page";

export default function ReportsPage() {
  return <AdminRecordsPage type="REPORT" eyebrow="REPORT REVIEW" title="신고 관리 목록" description="사용자 앱에서 접수된 신고를 확인하고 처리 상태를 관리합니다." canCreate={false} autoRefreshMs={10000} />;
}
