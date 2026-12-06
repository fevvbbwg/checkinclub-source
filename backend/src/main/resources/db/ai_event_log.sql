-- AI 호출 기록과 그 뒤의 결과. 추천 효과를 보고, 동의한 기록만 학습 예시로 고르기 위해 남긴다

CREATE TABLE IF NOT EXISTS ai_event_log (
    event_id          BIGSERIAL PRIMARY KEY,
    user_id           BIGINT       NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    purpose           VARCHAR(30)  NOT NULL,
    prompt_version    VARCHAR(40)  NOT NULL,
    input_text        TEXT         NULL,
    context_lines     JSONB        NULL,
    used_memory_ids   JSONB        NULL,
    output_text       TEXT         NULL,
    latency_ms        INTEGER      NULL,
    related_type      VARCHAR(30)  NULL,
    related_id        BIGINT       NULL,
    training_consent  BOOLEAN      NOT NULL DEFAULT FALSE,
    outcome           VARCHAR(20)  NULL,
    outcome_at        TIMESTAMP    NULL,
    created_at        TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_event_log_user_created ON ai_event_log (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ai_event_log_pending_outcome ON ai_event_log (created_at) WHERE outcome IS NULL;

-- AI 학습 동의. 서비스 이용 동의와 따로 받는다
ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_training_consent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_training_consented_at TIMESTAMP NULL;
