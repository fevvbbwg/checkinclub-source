package com.checkinclub.checkinclub_back.domain.personal.aiDesign.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class AIDesignHistoryItemResponse {
    private Long id;
    private Long goalId;
    private int completionRateAtTime;  // 트랙 위 마커 위치 (0–100)
    private String triggerReason;
    private String failureSummary;
    private String designReason;
    private String createdAt;
}
