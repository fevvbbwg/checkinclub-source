package com.checkinclub.checkinclub_back.domain.ai.coach.briefing;

import java.time.LocalDate;
import java.util.List;

public record BriefingResponse(
        LocalDate date,
        String headline,
        int pendingCount,
        int pickLimit,
        List<Pick> picks,
        List<BriefingPlanner.Reason> reasons,
        String advice,
        boolean aiGenerated,
        Integer conditionScore,
        List<SituationView> situations,
        boolean calendarConnected,
        boolean heavyDay,
        long busyMinutes,
        int currentStreak,
        Long eventId
) {
    public record Pick(Long taskId, String title, String goalTitle, String rationale, Integer estimatedMinutes) {}

    public record SituationView(String type, String label, LocalDate endDate) {}
}
