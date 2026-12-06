-- 오늘의 브리핑. 사용자 · 날짜당 1건이고, 컨디션 등이 바뀌면 같은 행을 고친다
CREATE TABLE IF NOT EXISTS daily_briefings (
    briefing_id      BIGSERIAL PRIMARY KEY,
    user_id          BIGINT       NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    briefing_date    DATE         NOT NULL,
    content          JSONB        NOT NULL,
    advice           TEXT         NULL,
    ai_generated     BOOLEAN      NOT NULL DEFAULT FALSE,
    plan_key         VARCHAR(200) NOT NULL,
    created_at       TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMP    NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_daily_briefings_user_date UNIQUE (user_id, briefing_date)
);

-- 할 일 한 번에 걸리는 시간(분). 모르면 비워 둔다
ALTER TABLE actions ADD COLUMN IF NOT EXISTS estimated_minutes INTEGER NULL;
