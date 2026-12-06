package com.checkinclub.checkinclub_back.domain.ai.eventlog.service;

import com.checkinclub.checkinclub_back.domain.ai.brain.BrainPurpose;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.entity.AiEventLog;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.enums.AiOutcome;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.repository.AiEventLogRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class AiEventLogService {

    /** 답변 뒤 이 시간 안에 체크인하면 답변이 행동으로 이어졌다고 본다 */
    public static final int OUTCOME_WINDOW_HOURS = 6;
    /** 이보다 오래된 호출은 결과를 잇지 않는다 */
    static final int OUTCOME_LOOKBACK_DAYS = 7;

    private final AiEventLogRepository eventLogRepository;
    private final UserRepository userRepository;
    private final DailyCheckinTaskRepository taskRepository;
    private final PlatformTransactionManager transactionManager;

    public record AiCall(BrainPurpose purpose, Long userId, String promptVersion, String question, ContextBundle context,
                         String answer, long latencyMs, String relatedType, Long relatedId) {}

    /**
     * 기록이 실패해도 답변은 나가야 하므로 따로 커밋하고, 커밋 실패까지 삼킨다.
     * @return 기록 id. 실패하면 null
     */
    public Long record(AiCall call) {
        try {
            return requiresNew().execute(status -> {
                boolean consent = userRepository.findById(call.userId())
                        .map(u -> Boolean.TRUE.equals(u.getAiTrainingConsent()))
                        .orElse(false);
                return eventLogRepository.save(AiEventLog.builder()
                        .userId(call.userId())
                        .purpose(call.purpose())
                        .promptVersion(call.promptVersion())
                        .inputText(call.question())
                        .contextLines(call.context().lines().stream().map(EvidenceLine::text).toList())
                        .usedMemoryIds(call.context().usedMemoryIds())
                        .outputText(call.answer())
                        .latencyMs((int) Math.min(Integer.MAX_VALUE, call.latencyMs()))
                        .relatedType(call.relatedType())
                        .relatedId(call.relatedId())
                        .trainingConsent(consent)
                        .build()).getId();
            });
        } catch (Exception e) {
            log.warn("AI 호출 기록 실패 userId={} | {}", call.userId(), e.getMessage());
            return null;
        }
    }

    private TransactionTemplate requiresNew() {
        TransactionTemplate template = new TransactionTemplate(transactionManager);
        template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        return template;
    }

    /** 결과 판정 시간이 지난 대화 · 브리핑 호출에 체크인 여부를 잇는다 */
    @Transactional
    public int linkOutcomes(LocalDateTime now) {
        LocalDateTime until = now.minusHours(OUTCOME_WINDOW_HOURS);
        List<AiEventLog> pending = eventLogRepository.findByPurposeInAndOutcomeIsNullAndCreatedAtBetween(
                List.of(BrainPurpose.CHAT, BrainPurpose.BRIEFING), now.minusDays(OUTCOME_LOOKBACK_DAYS), until);
        for (AiEventLog event : pending) {
            LocalDateTime from = event.getCreatedAt();
            boolean acted = taskRepository.existsByUserIdAndCompletedAtBetween(
                    event.getUserId(), from, from.plusHours(OUTCOME_WINDOW_HOURS));
            event.linkOutcome(acted ? AiOutcome.COMPLETED : AiOutcome.NOT_COMPLETED, now);
        }
        return pending.size();
    }
}
