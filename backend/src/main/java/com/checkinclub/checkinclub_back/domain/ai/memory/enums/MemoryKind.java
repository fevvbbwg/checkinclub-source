package com.checkinclub.checkinclub_back.domain.ai.memory.enums;

public enum MemoryKind {
    TIME_PREFERENCE,   // 주로 체크인하는 시간대
    WEEKDAY_PATTERN,   // 요일별 완수율 차이
    MOMENTUM,          // 최근 흐름 (오르는 중 / 내려가는 중)
    TASK_TYPE,         // 할 일 종류별 완수율 차이
    COMPLETION_RATE,   // 최근 완수율
    USER_NOTE,         // 사용자가 직접 알려 준 것
    ROUTINE,           // 대화에서 들은 생활 리듬
    CONSTRAINT,        // 대화에서 들은 제약 (시간, 장소, 여건)
    PREFERENCE,        // 대화에서 들은 선호
    LIFE_EVENT,        // 대화에서 들은 기간이 있는 일 (시험, 이사, 출장)
    IF_THEN,           // 사용자가 정한 만약 플랜 (만약 ~이면 ~한다)
    RETRO              // 주간 회고의 답. 다음 주 일요일까지 기억한다
}
