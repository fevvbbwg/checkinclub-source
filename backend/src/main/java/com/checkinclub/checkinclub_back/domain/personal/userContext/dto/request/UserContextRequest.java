package com.checkinclub.checkinclub_back.domain.personal.userContext.dto.request;

import lombok.Data;

@Data
public class UserContextRequest {

    // 직업
    // OFFICE_WORKER / STUDENT / FREELANCER / OTHER
    private String lifestyle;

    // 하루 가용 시간
    // UNDER_30M / UNDER_1H / OVER_1H
    private String availableTime;

    // 힘든 시간대
    // MORNING / LUNCH / EVENING / WEEKEND
    private String hardTime;

    // 경험 수준
    // BEGINNER / SOMETIMES / REGULAR
    private String experienceLevel;

    // 과거 시도
    // NONE / FAILED / SUCCEEDED
    private String pastAttempt;

    // 동기 유형
    // HEALTH / CAREER / HABIT / STUDY / OTHER
    private String motivation;

    // 자유 입력
    private String extraNote;
}