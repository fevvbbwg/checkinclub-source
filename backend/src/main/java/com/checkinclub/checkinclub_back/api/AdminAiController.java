package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.repository.AIRecommendationRepository;
import com.checkinclub.checkinclub_back.dto.response.AdminAiStatusResponse;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin/ai")
@RequiredArgsConstructor
public class AdminAiController {

    private final AIRecommendationRepository recommendationRepository;
    private final JdbcTemplate jdbc;

    @GetMapping("/status")
    public ResponseEntity<ApiResponse<AdminAiStatusResponse>> getAiStatus() {
        long accepted = recommendationRepository.countByStatus("APPROVED");
        long rejected = recommendationRepository.countByStatus("REJECTED");
        long decided = accepted + rejected;
        var since = java.time.LocalDate.now().minusDays(6).atStartOfDay();
        Long recordedCalls = jdbc.queryForObject("select count(*) from ai_event_log where created_at >= ?", Long.class, since);
        Long activeUsers = jdbc.queryForObject("select count(distinct user_id) from ai_event_log where created_at >= ?", Long.class, since);
        Double averageLatency = jdbc.queryForObject("select avg(latency_ms) from ai_event_log where created_at >= ?", Double.class, since);
        Double acceptanceRate = decided == 0 ? null : Math.round((double) accepted / decided * 1000.0) / 10.0;

        AdminAiStatusResponse response = AdminAiStatusResponse.builder()
                .acceptanceRate(acceptanceRate)
                .acceptedCount(Math.toIntExact(accepted))
                .rejectedCount(Math.toIntExact(rejected))
                .pendingCount(Math.toIntExact(recommendationRepository.countByStatus("PENDING")))
                .recordedCalls7d(recordedCalls)
                .activeUsers7d(activeUsers)
                .averageLatencyMs7d(averageLatency == null ? null : (int) Math.round(averageLatency))
                .llmSuccessRate(null)
                .groqSuccessRate(null)
                .ollamaSuccessRate(null)
                .avgResponseTimeMs(null)
                .modelUsages(null)
                .telemetryAvailable(false)
                .build();

        return ResponseEntity.ok(ApiResponse.success(response, "AI 추천 처리 현황 조회 성공"));
    }
}
