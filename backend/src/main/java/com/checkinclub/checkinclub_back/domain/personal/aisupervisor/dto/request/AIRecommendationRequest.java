package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.request;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class AIRecommendationRequest {
    private Long goalId;
    private String mode;
    private Long taskId;
    private String reason;
}
