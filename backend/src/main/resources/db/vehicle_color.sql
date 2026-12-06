-- 차량 꾸미기. 비어 있으면 레벨의 기본 색
ALTER TABLE users ADD COLUMN IF NOT EXISTS vehicle_color VARCHAR(16);
