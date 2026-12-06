package com.checkinclub.checkinclub_back.domain.ai.coach.checkin;

import com.checkinclub.checkinclub_back.domain.ai.brain.BrainFacade;
import com.checkinclub.checkinclub_back.domain.ai.brain.BrainPurpose;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.coach.enums.CoachStyle;
import com.checkinclub.checkinclub_back.domain.ai.coach.checkin.CheckinFeedbackWriter.Done;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.entity.AiEventLog;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.repository.AiEventLogRepository;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.service.AiEventLogService;
import com.checkinclub.checkinclub_back.infra.ai.service.AiService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.Map;
import java.util.stream.Collectors;

/** 체크인 피드백을 두뇌 근거로 쓰고 호출을 남긴다 */
@Slf4j
@Component
@RequiredArgsConstructor
public class CheckinFeedbackCoach {

    public static final String RELATED_TYPE = "CHECKIN";

    private final BrainFacade brainFacade;
    private final AiService aiService;
    private final AiEventLogService eventLogService;
    private final AiEventLogRepository eventLogRepository;
    private final CheckinFeedbackWriter writer = new CheckinFeedbackWriter();

    /** 근거를 쓴 문장이면 기록까지 남긴다. AI 가 실패하면 규칙 문장을 돌려주고 기록하지 않는다 */
    public String write(Long userId, Long checkInId, Done done) {
        try {
            String question = done.note() == null || done.note().isBlank()
                    ? done.actionTitle()
                    : done.actionTitle() + " " + done.note();
            ContextBundle context = brainFacade.recall(BrainPurpose.CHECKIN_FEEDBACK, userId, question);
            CoachStyle style = brainFacade.styleOf(userId);
            long started = System.currentTimeMillis();
            String raw = aiService.callAi(writer.prompt(done, context, style));
            long latency = System.currentTimeMillis() - started;
            String text = writer.validate(raw, done, context);
            if (text == null) {
                log.info("체크인 피드백 검사 탈락, 규칙 문장 사용: {}", raw);
                return writer.fallback(done);
            }
            eventLogService.record(new AiEventLogService.AiCall(BrainPurpose.CHECKIN_FEEDBACK, userId,
                    CheckinFeedbackWriter.PROMPT_VERSION, question, context, text, latency, RELATED_TYPE, checkInId));
            return text;
        } catch (Exception e) {
            log.warn("체크인 피드백 생성 실패: {}", e.getMessage());
            return writer.fallback(done);
        }
    }

    /** 체크인 id → 피드백을 만든 AI 호출 기록 id */
    public Map<Long, Long> eventIdsOf(Collection<Long> checkInIds) {
        if (checkInIds.isEmpty()) return Map.of();
        return eventLogRepository.findByRelatedTypeAndRelatedIdIn(RELATED_TYPE, checkInIds).stream()
                .collect(Collectors.toMap(AiEventLog::getRelatedId, AiEventLog::getId, Math::max));
    }
}
