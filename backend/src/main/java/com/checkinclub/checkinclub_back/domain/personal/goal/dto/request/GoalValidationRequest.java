package com.checkinclub.checkinclub_back.domain.personal.goal.dto.request;

import lombok.Data;

import java.time.LocalDate;

@Data
public class GoalValidationRequest {
    private String title;          // 사용자가 입력한 원본 목표
    private LocalDate startDate;   // 선택
    private LocalDate targetDate;  // 선택
    private String userContext;    // 선택: 추가 자유 입력
}
