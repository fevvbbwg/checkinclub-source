package com.checkinclub.checkinclub_back.domain.ai.brain;

/** 근거 한 줄이 무엇에 관한 것인지. 목적별 사용 여부와 질문 관련도를 이 단위로 정한다 */
public enum ContextTopic {
    SURVEY,         // 설문
    USER_NOTE,      // 사용자가 직접 알려 준 것
    CONDITION,      // 오늘 컨디션
    SITUATION,      // 상황 모드
    TODAY_TASKS,    // 오늘 할 일
    STREAK,         // 연속 기록
    CALENDAR,       // 오늘 바쁜 시간
    TIME_PATTERN,   // 시간대 사실
    WEEKDAY,        // 요일 사실
    MOMENTUM,       // 최근 흐름, 완수율
    TASK_TYPE,      // 할 일 종류별 차이
    LEARNED         // 대화에서 들은 사실
}
