package com.checkinclub.checkinclub_back.domain.personal.goal.enums;

public enum GoalStatus {
    GOAL_ACTIVE,     // 진행 중
    GOAL_READY,      // 가입 완료 후 설계 대기 중
    PAUSED,     // 일시 정지
    COMPLETED,  // 완료
    DELETED     // 삭제된 상태
}