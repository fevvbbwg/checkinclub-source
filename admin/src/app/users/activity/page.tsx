import { AdminRecordsPage } from "@/components/admin-records-page";

export default function UserActivityPage() {
  return (
    <AdminRecordsPage
      type="USER_ACTIVITY"
      eyebrow="USER APP ACTIVITY"
      title="앱 사용자 활동"
      description="체크인, 목표, 크루, 프로필 등 앱에서 성공적으로 저장된 주요 변경 이력입니다. 메시지나 입력 내용은 기록하지 않습니다."
      canCreate={false}
      readOnly
      autoRefreshMs={10000}
    />
  );
}
