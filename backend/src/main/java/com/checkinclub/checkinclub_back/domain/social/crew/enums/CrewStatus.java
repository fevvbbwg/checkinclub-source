package com.checkinclub.checkinclub_back.domain.social.crew.enums;

public enum CrewStatus {
    RECRUITING,
    WAITING_TO_START, // 모집이 끝난 후 부터 시작 전 까지
    IN_PROGRESS,      // 레이스 진행 중
    COMPLETED,        // 완료 (정산됨)
    CANCELED          // 취소됨
}
