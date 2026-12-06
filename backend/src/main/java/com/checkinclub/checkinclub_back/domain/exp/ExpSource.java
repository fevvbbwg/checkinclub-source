package com.checkinclub.checkinclub_back.domain.exp;

public enum ExpSource {
    MEDAL_REWARD,   // 레이스 종료 메달 보상
    DAILY_CHECK_IN, // 일일 체크인
    STREAK_BONUS,   // 연속 체크인 보너스
    SOCIAL_COMMENT, // 소셜 댓글
    SOCIAL_REACTION // 이모지 반응
}