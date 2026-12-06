package com.checkinclub.checkinclub_back.domain.personal.goal.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PrincipleCheck {
    private String key;     // SPECIFIC / MEASURABLE / ACHIEVABLE / RELEVANT / TIME_BOUND
    private String label;   // 한국어 라벨
    private boolean passed;
    private String reason;
}
