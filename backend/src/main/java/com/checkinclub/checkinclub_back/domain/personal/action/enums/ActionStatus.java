package com.checkinclub.checkinclub_back.domain.personal.action.enums;

public enum ActionStatus {
    ACTIVE,     // 진행 중
    PAUSED,     // 일시 정지
    COMPLETED, // 완료
    REPLACED, // 재설계용
    CANDIDATE // AI 추천 후보 (미선택 상태)
}
