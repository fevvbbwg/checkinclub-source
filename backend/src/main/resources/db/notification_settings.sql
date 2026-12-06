-- 알림 설정: 종류별 켜기/끄기. ddl-auto: validate 라서 기동 전에 있어야 한다.
ALTER TABLE users ADD COLUMN IF NOT EXISTS notify_checkin boolean NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS notify_report boolean NOT NULL DEFAULT true;
