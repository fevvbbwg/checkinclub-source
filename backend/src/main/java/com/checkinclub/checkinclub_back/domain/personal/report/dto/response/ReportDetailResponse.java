package com.checkinclub.checkinclub_back.domain.personal.report.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.report.entity.PersonalReport;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class ReportDetailResponse {

    private ReportSummaryResponse summary;
    private ReportContent content;
    /** 문장을 쓴 AI 호출 기록. 규칙 문장만 쓴 리포트는 null */
    private Long eventId;

    public static ReportDetailResponse from(PersonalReport r) {
        return from(r, null);
    }

    public static ReportDetailResponse from(PersonalReport r, Long eventId) {
        return ReportDetailResponse.builder()
                .summary(ReportSummaryResponse.from(r))
                .content(r.getContent())
                .eventId(eventId)
                .build();
    }
}
