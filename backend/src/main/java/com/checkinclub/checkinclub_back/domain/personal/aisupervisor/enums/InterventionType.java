package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.enums;

public enum InterventionType {
    RACE_COURSE_REDESIGN,  // 3일 연속 실패하면 목표 재설계하는 모드
    RECOVERY_MODE,         // 5일 잠수하면 복귀 모드
    MORNING_BRIEFING,      // 매일 09:00 모닝 브리핑 모드
    PIT_STOP_WARNING ,      // 매일 22:00 경고 모드
    FAILURE_PATTERN
}
