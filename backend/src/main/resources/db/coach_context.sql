-- 코치가 쓰는 지금 상태: 오늘 컨디션, 상황 모드, 코칭 스타일

CREATE TABLE IF NOT EXISTS daily_conditions (
    condition_id    BIGSERIAL PRIMARY KEY,
    user_id         BIGINT       NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    condition_date  DATE         NOT NULL,
    score           INTEGER      NOT NULL CHECK (score BETWEEN 1 AND 5),
    note            VARCHAR(100) NULL,
    created_at      TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP    NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_daily_conditions_user_date UNIQUE (user_id, condition_date)
);

-- 기간이 끝나면 조회에서 빠진다. 행은 이력으로 남긴다
CREATE TABLE IF NOT EXISTS user_situations (
    situation_id    BIGSERIAL PRIMARY KEY,
    user_id         BIGINT       NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    type            VARCHAR(20)  NOT NULL,
    start_date      DATE         NOT NULL,
    end_date        DATE         NOT NULL,
    note            VARCHAR(100) NULL,
    created_at      TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP    NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_user_situations_period CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_user_situations_user_end ON user_situations (user_id, end_date);

-- 비어 있으면 다정하게(WARM)
ALTER TABLE users ADD COLUMN IF NOT EXISTS coach_style VARCHAR(20);
