package com.checkinclub.checkinclub_back.domain.personal.raceResult.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.raceResult.entity.RaceResultReport;
import lombok.Builder;
import lombok.Data;

import java.time.format.DateTimeFormatter;
import java.util.List;

@Data
@Builder
public class RaceResultResponse {

    private Long reportId;
    private Long goalId;
    private String goalTitle;
    private String goalType;
    private double finalCompletionRate;
    private int totalCheckins;
    private int successfulCheckins;
    private int longestStreak;
    private int totalDays;
    private int activeDays;
    private int aiRedesignCount;
    private List<String> topFailureReasons;
    private String nextActionRecommendation;
    private String encouragementMessage;
    private String status;
    private String createdAt;

    public static RaceResultResponse from(RaceResultReport report) {
        return RaceResultResponse.builder()
                .reportId(report.getId())
                .goalId(report.getGoal().getId())
                .goalTitle(report.getGoal().getTitle())
                .goalType(report.getGoal().getGoalType().name())
                .finalCompletionRate(report.getFinalCompletionRate())
                .totalCheckins(report.getTotalCheckins())
                .successfulCheckins(report.getSuccessfulCheckins())
                .longestStreak(report.getLongestStreak())
                .totalDays(report.getTotalDays())
                .activeDays(report.getActiveDays())
                .aiRedesignCount(report.getAiRedesignCount())
                .topFailureReasons(report.getTopFailureReasons())
                .nextActionRecommendation(report.getNextActionRecommendation())
                .encouragementMessage(report.getEncouragementMessage())
                .status(report.getStatus())
                .createdAt(report.getCreatedAt().format(DateTimeFormatter.ISO_DATE_TIME))
                .build();
    }
}
