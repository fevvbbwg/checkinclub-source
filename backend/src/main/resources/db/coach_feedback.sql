-- 사용자가 사실을 확인 · 교정하고, 직접 알려 준 것을 기억한다

ALTER TABLE user_memory ADD COLUMN IF NOT EXISTS valid_until DATE NULL;
ALTER TABLE user_memory ADD COLUMN IF NOT EXISTS user_verdict VARCHAR(20) NULL;
ALTER TABLE user_memory ADD COLUMN IF NOT EXISTS verdict_at TIMESTAMP NULL;

-- 답변이나 사실에 대한 사용자 의견. 근거가 틀렸다고 하면 그 사실을 폐기한다
CREATE TABLE IF NOT EXISTS ai_feedback (
    feedback_id  BIGSERIAL PRIMARY KEY,
    user_id      BIGINT       NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    event_id     BIGINT       NULL REFERENCES ai_event_log (event_id) ON DELETE SET NULL,
    memory_id    BIGINT       NULL REFERENCES user_memory (memory_id) ON DELETE SET NULL,
    verdict      VARCHAR(30)  NOT NULL,
    reason       VARCHAR(200) NULL,
    created_at   TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_feedback_user_created ON ai_feedback (user_id, created_at);
