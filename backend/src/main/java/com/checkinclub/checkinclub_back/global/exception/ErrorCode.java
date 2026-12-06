package com.checkinclub.checkinclub_back.global.exception;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum ErrorCode {

    // 사용자 관련 (USER)
    USER_NOT_FOUND("USER_001", "레이서를 찾을 수 없습니다."),
    USER_ALREADY_EXISTS("USER_002", "이미 등록된 레이서입니다."),
    USER_UNAUTHORIZED("USER_003", "레이스 참가 권한이 없습니다."),

    // 목표 관련 (GOAL)
    GOAL_NOT_FOUND("GOAL_001", "레이스를 찾을 수 없습니다."),
    GOAL_ALREADY_COMPLETED("GOAL_002", "이미 완주한 레이스입니다."),
    GOAL_TYPE_INVALID("GOAL_003", "지원하지 않는 레이스 타입입니다."),

    // 액션 관련 (ACTION)
    ACTION_NOT_FOUND("ACTION_001", "액션을 찾을 수 없습니다."),
    ACTION_ALREADY_COMPLETED("ACTION_002", "이미 완주한 코스입니다."),
    ACTION_OVERDUE("ACTION_003", "체크인 마감 시간이 지났습니다."),

    // 체크인 관련 (CHECKIN)
    CHECKIN_NOT_FOUND("CHECKIN_001", "체크인 기록을 찾을 수 없습니다."),
    CHECKIN_ALREADY_EXISTS("CHECKIN_002", "오늘 이미 완주 인증을 했습니다."),
    CHECKIN_VERIFICATION_FAILED("CHECKIN_003", "완주 인증에 실패했습니다."),

    // AI 관련 (AI)
    AI_SERVICE_ERROR("AI_001", "AI 감독관 분석 중 오류가 발생했습니다."),
    AI_RECOMMENDATION_NOT_FOUND("AI_002", "AI 코스 추천을 찾을 수 없습니다."),

    // 알림 관련 (NOTIFICATION)
    NOTIFICATION_NOT_FOUND("NOTIFICATION_001", "알림을 찾을 수 없습니다."),

    // 피드 관련 (FEED)
    FEED_NOT_FOUND("FEED_001", "피드를 찾을 수 없습니다."),
    COMMENT_NOT_FOUND("FEED_002", "댓글을 찾을 수 없습니다."),

    // 공통 (COMMON)
    INVALID_INPUT("COMMON_001", "입력값이 올바르지 않습니다."),
    INTERNAL_SERVER_ERROR("COMMON_002", "서버 엔진에 문제가 발생했습니다."),
    DATABASE_ERROR("COMMON_003", "데이터 저장소 연결에 실패했습니다."),
    PERMISSION_DENIED("COMMON_004", "접근 권한이 없습니다."),
    INVALID_REQUEST("COMMON_005", "잘못된 요청입니다.");

    private final String code;
    private final String message;
}