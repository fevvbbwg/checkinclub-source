-- 퍼스널 리포트 (주간 · 완주). ddl-auto: validate 라서 기동 전에 있어야 한다.
CREATE TABLE IF NOT EXISTS personal_reports (
    report_id       BIGSERIAL PRIMARY KEY,
    user_id         BIGINT       NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    goal_id         BIGINT       REFERENCES goals(goal_id) ON DELETE CASCADE,
    report_type     VARCHAR(20)  NOT NULL,
    period_start    DATE         NOT NULL,
    period_end      DATE         NOT NULL,
    title           VARCHAR(120) NOT NULL,
    persona_name    VARCHAR(60),
    headline        TEXT,
    completion_rate INTEGER      NOT NULL DEFAULT 0,
    content         JSONB        NOT NULL,
    is_read         BOOLEAN      NOT NULL DEFAULT FALSE,
    is_pinned       BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP,
    updated_at      TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_personal_report_user ON personal_reports (user_id, period_start);

-- 같은 주 · 같은 레이스의 리포트는 하나만
CREATE UNIQUE INDEX IF NOT EXISTS uq_personal_report_period
    ON personal_reports (user_id, report_type, period_start, COALESCE(goal_id, 0));
