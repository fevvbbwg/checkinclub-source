package com.checkinclub.checkinclub_back.domain.ai.coach.redesign;

import com.checkinclub.checkinclub_back.domain.ai.brain.BrainFacade;
import com.checkinclub.checkinclub_back.domain.ai.brain.BrainPurpose;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.entity.AiEventLog;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.repository.AiEventLogRepository;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.service.AiEventLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.HashMap;
import java.util.Map;

/** 재설계 제안에 쓰는 근거와 호출 기록. 수동 요청과 자동 감독관이 같이 쓴다 */
@Component
@RequiredArgsConstructor
public class RedesignBrain {

    public static final String PROMPT_VERSION = "redesign-2026-11-10";
    public static final String RELATED_TYPE = "AI_INTERVENTION";

    private final BrainFacade brainFacade;
    private final AiEventLogService eventLogService;
    private final AiEventLogRepository eventLogRepository;

    public ContextBundle recall(Long userId, String question) {
        return brainFacade.recall(BrainPurpose.REDESIGN, userId, question);
    }

    /** @return 기록 id. 실패하면 null */
    public Long record(Long userId, String question, ContextBundle context, String raw, long latencyMs, Long interventionId) {
        return eventLogService.record(new AiEventLogService.AiCall(
                BrainPurpose.REDESIGN, userId, PROMPT_VERSION, question, context, raw, latencyMs,
                RELATED_TYPE, interventionId));
    }

    /** 개입 id → 그 제안을 만든 호출 기록 id */
    public Map<Long, Long> eventIdsOf(Collection<Long> interventionIds) {
        Map<Long, Long> out = new HashMap<>();
        if (interventionIds.isEmpty()) return out;
        for (AiEventLog e : eventLogRepository.findByRelatedTypeAndRelatedIdIn(RELATED_TYPE, interventionIds)) {
            out.merge(e.getRelatedId(), e.getId(), Math::max);
        }
        return out;
    }
}
