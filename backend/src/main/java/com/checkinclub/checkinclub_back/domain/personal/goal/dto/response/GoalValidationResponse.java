package com.checkinclub.checkinclub_back.domain.personal.goal.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GoalValidationResponse {
    private boolean isValid;                  // SMART 5원칙 모두 충족 여부
    private int score;                         // 0~100
    private List<PrincipleCheck> principleChecks;
    private RefinedGoalDto refinedGoal;        // 정량화된 구체 목표 제안
    private String clarifyingQuestion;         // 숫자를 모를 때 물을 단 하나의 질문
}
