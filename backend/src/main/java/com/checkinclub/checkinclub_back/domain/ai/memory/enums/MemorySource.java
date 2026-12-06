package com.checkinclub.checkinclub_back.domain.ai.memory.enums;

public enum MemorySource {
    CHECKIN_AGG,   // 체크인 기록을 규칙으로 집계
    USER_STATED,   // 사용자가 직접 말하거나 고친 것
    AI_EXTRACT     // AI 가 대화에서 뽑은 후보
}
