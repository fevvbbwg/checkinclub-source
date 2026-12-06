package com.checkinclub.checkinclub_back.domain.personal.activityLog.enums;

public enum ActivityType {
    SIGN_UP,            // 회원 가입
    SURVEY_SUBMIT,      // 설문 (UserContext) 제출 및 갱신
    CREW_JOIN,          // 크루 가입
    CREW_LEAVE,         // 크루 탈퇴
    ACTION_SUCCESS,     // 데일리 액션 성공 (체크인)
    ACTION_FAIL,        // 데일리 액션 실패 (체크인 누락)
    GOAL_COMPLETED,     // 목표(또는 크루 레이스) 최종 완주
    NEW_AI_DESIGN,      // AI에 의한 새로운 액션 설계 수신
    APP_OPEN            // 앱 접속 (하루 1회만 기록)
}
