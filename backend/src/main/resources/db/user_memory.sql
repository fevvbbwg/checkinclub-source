-- 사용자에 대해 알아낸 사실. 사실 1개 = 1행.
-- fact_key 는 규칙 집계가 같은 사실을 다시 찾아 갱신할 때 쓰는 이름이다. AI 가 뽑은 사실은 비워 둔다.

CREATE TABLE IF NOT EXISTS user_memory (
    memory_id      BIGSERIAL PRIMARY KEY,
    user_id        BIGINT           NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    goal_id        BIGINT           NULL REFERENCES goals (goal_id) ON DELETE CASCADE,
    kind           VARCHAR(40)      NOT NULL,
    fact_key       VARCHAR(60)      NULL,
    statement      VARCHAR(300)     NOT NULL,
    confidence     DOUBLE PRECISION NOT NULL,
    source         VARCHAR(30)      NOT NULL,
    evidence       JSONB            NULL,
    last_seen      DATE             NOT NULL,
    status         VARCHAR(20)      NOT NULL,
    pinned         BOOLEAN          NOT NULL DEFAULT FALSE,
    superseded_by  BIGINT           NULL REFERENCES user_memory (memory_id) ON DELETE SET NULL,
    created_at     TIMESTAMP        NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMP        NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_user_memory_fact_key
    ON user_memory (user_id, fact_key, COALESCE(goal_id, 0))
    WHERE fact_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_memory_user_status
    ON user_memory (user_id, status);
