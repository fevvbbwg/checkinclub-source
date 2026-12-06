package com.checkinclub.checkinclub_back.domain.personal.dashboard.dto;

import lombok.*;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DashboardAnalysisResponse {

    private Integer currentStreak;
    private Integer bestStreak;
    private Integer weekSuccessRate;
    private Long totalCheckins;
    private Long successCount;
    private Long failCount;
    private Long lateCount;
    private Long totalDistance;
    private String recentComment;

    private List<WeeklyCheckinDto> weeklyData;
    private List<WeeklyCheckinDto> monthlyData;

    private PatternDto pattern;

    private List<GoalRateDto> goalRates;

    private List<List<Boolean>> heatmap;

    private String aiGoodPoint;
    private String aiBadPoint;
    private String aiStrategy;

    private Integer vehicleLevel;
    private String vehicleName;
    private Integer exp;
}