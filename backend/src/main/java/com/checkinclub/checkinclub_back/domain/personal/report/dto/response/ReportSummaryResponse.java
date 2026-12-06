package com.checkinclub.checkinclub_back.domain.personal.report.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.report.entity.PersonalReport;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class ReportSummaryResponse {

    private Long reportId;
    private String type;
    private String title;
    private String periodStart;
    private String periodEnd;
    private Long goalId;
    private String personaName;
    private String headline;
    private int completionRate;
    private boolean read;
    private boolean pinned;
    private String createdAt;

    public static ReportSummaryResponse from(PersonalReport r) {
        return ReportSummaryResponse.builder()
                .reportId(r.getId())
                .type(r.getType().name())
                .title(r.getTitle())
                .periodStart(r.getPeriodStart().toString())
                .periodEnd(r.getPeriodEnd().toString())
                .goalId(r.getGoal() != null ? r.getGoal().getId() : null)
                .personaName(r.getPersonaName())
                .headline(r.getHeadline())
                .completionRate(r.getCompletionRate())
                .read(r.isRead())
                .pinned(r.isPinned())
                .createdAt(r.getCreatedAt() != null ? r.getCreatedAt().toString() : null)
                .build();
    }
}
