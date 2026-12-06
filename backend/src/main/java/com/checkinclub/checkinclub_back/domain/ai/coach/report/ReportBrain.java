package com.checkinclub.checkinclub_back.domain.ai.coach.report;

import com.checkinclub.checkinclub_back.domain.ai.brain.BrainFacade;
import com.checkinclub.checkinclub_back.domain.ai.brain.BrainPurpose;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.coach.enums.CoachStyle;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.entity.AiEventLog;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.repository.AiEventLogRepository;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.service.AiEventLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;

/** 리포트 문장에 쓰는 근거 · 말투와 호출 기록 */
@Component
@RequiredArgsConstructor
public class ReportBrain {

    public static final String PROMPT_VERSION = "report-2026-11-10";
    public static final String RELATED_TYPE = "PERSONAL_REPORT";

    private final BrainFacade brainFacade;
    private final AiEventLogService eventLogService;
    private final AiEventLogRepository eventLogRepository;

    public ContextBundle recall(Long userId, String question) {
        return brainFacade.recall(BrainPurpose.REPORT, userId, question);
    }

    public CoachStyle styleOf(Long userId) {
        return brainFacade.styleOf(userId);
    }

    /** @return 기록 id. 실패하면 null */
    public Long record(Long userId, String question, ContextBundle context, String raw, long latencyMs, Long reportId) {
        return eventLogService.record(new AiEventLogService.AiCall(
                BrainPurpose.REPORT, userId, PROMPT_VERSION, question, context, raw, latencyMs,
                RELATED_TYPE, reportId));
    }

    /** 다시 받은 주간 리포트는 같은 id 를 덮어쓰므로 가장 최근 기록을 고른다 */
    public Long eventIdOf(Long reportId) {
        return eventLogRepository.findByRelatedTypeAndRelatedIdIn(RELATED_TYPE, List.of(reportId)).stream()
                .map(AiEventLog::getId)
                .max(Long::compare)
                .orElse(null);
    }
}
