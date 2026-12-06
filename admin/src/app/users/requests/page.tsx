import { AdminRecordsPage } from "@/components/admin-records-page";
export default function UserDataRequestsPage() { return <AdminRecordsPage type="USER_DATA_REQUEST" eyebrow="USER DATA REQUESTS" title="회원 데이터 요청" description="내보내기는 JSON으로 내려받고, 삭제는 회원 요청을 확인한 뒤 계정을 영구 삭제합니다." canCreate={false} autoRefreshMs={10000} />; }
