-- 대화에서 배우기. 끄면 대화에서 사실을 뽑지 않는다. 기본은 켜짐
ALTER TABLE users ADD COLUMN IF NOT EXISTS chat_learning BOOLEAN NOT NULL DEFAULT TRUE;
