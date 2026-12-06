package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.action.dto.request.AssessmentRequest;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.response.GoalAssessmentResponse;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.domain.port.LlmPort;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/assessment")
@RequiredArgsConstructor
public class AssessmentController {

    private final LlmPort aiService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @PostMapping
    public ResponseEntity<ApiResponse<GoalAssessmentResponse>> assess(@RequestBody AssessmentRequest request) {
        String context = request.getUserContext() == null ? "" : request.getUserContext();
        String raw = aiService.analyzeUserPattern(context);
        GoalAssessmentResponse response = parse(raw);
        return ResponseEntity.ok(ApiResponse.success(response, "AI 감독관 진단입니다."));
    }

    private GoalAssessmentResponse parse(String raw) {
        try {
            String cleaned = raw
                    .replaceAll("(?s)^.*?```json", "")
                    .replaceAll("(?s)```.*$", "")
                    .trim();
            if (cleaned.isEmpty()) {
                cleaned = raw.trim();
            }
            JsonNode root = objectMapper.readTree(cleaned);
            List<String> insights = new ArrayList<>();
            if (root.path("insights").isArray()) {
                root.path("insights").forEach(node -> insights.add(node.asText()));
            }
            return new GoalAssessmentResponse(
                    root.path("summary").asText(""),
                    insights,
                    root.path("suggestion").asText("")
            );
        } catch (Exception e) {
            return new GoalAssessmentResponse(raw, new ArrayList<>(), "");
        }
    }
}
