package com.checkinclub.checkinclub_back.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class AdminAiStatusResponse {
    private Double acceptanceRate;   // 결정된 추천이 없으면 null
    private int acceptedCount;      // 수락 건수
    private int rejectedCount;      // 거절 건수
    private int pendingCount;
    private long recordedCalls7d;
    private long activeUsers7d;
    private Integer averageLatencyMs7d;
    private Double llmSuccessRate;   // telemetry 미수집 시 null
    private Double groqSuccessRate;  // telemetry 미수집 시 null
    private Double ollamaSuccessRate;// telemetry 미수집 시 null
    private Integer avgResponseTimeMs;  // telemetry 미수집 시 null
    private List<ModelUsage> modelUsages; // telemetry 미수집 시 null
    private boolean telemetryAvailable; // 모델 호출 telemetry 수집 여부

    @Getter
    @Builder
    public static class ModelUsage {
        private String modelName;
        private int requestCount;
        private double errorRate;
    }
}
