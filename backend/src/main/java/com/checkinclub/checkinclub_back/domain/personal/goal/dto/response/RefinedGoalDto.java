package com.checkinclub.checkinclub_back.domain.personal.goal.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RefinedGoalDto {
    private String title;        // 정량화된 구체 목표 문장 (숫자+단위+기한 포함)
    private String metric;       // 측정 지표명
    private String unit;         // 단위
    private Double targetValue;  // 목표값
    private Double currentValue; // 현재값(모르면 0)
    private Integer durationDays; // 권장 기간(일)
    private String rationale;    // 왜 이렇게 바꿨는지
}
