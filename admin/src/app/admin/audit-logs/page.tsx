import { AdminRecordsPage } from "@/components/admin-records-page";
export default function AdminAuditLogsPage() { return <AdminRecordsPage type="ADMIN_AUDIT" eyebrow="ADMIN AUDIT" title="관리자 조치 기록" description="백엔드에 기록된 관리자 변경 이력입니다." canCreate={false} readOnly />; }
