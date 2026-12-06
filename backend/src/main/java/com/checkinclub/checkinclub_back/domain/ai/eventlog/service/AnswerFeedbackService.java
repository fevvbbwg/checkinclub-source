package com.checkinclub.checkinclub_back.domain.ai.eventlog.service;

import com.checkinclub.checkinclub_back.domain.ai.eventlog.entity.AiEventLog;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.entity.AiFeedback;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.enums.AnswerVerdict;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.repository.AiEventLogRepository;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.repository.AiFeedbackRepository;
import com.checkinclub.checkinclub_back.domain.ai.memory.dto.MemoryResponse;
import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.repository.UserMemoryRepository;
import com.checkinclub.checkinclub_back.domain.ai.memory.service.CoachMemoryService;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/** 왜 이걸 추천했나, 이 판단이 맞나요 */
@Service
@RequiredArgsConstructor
public class AnswerFeedbackService {

    static final int REASON_MAX = 200;

    private final AiEventLogRepository eventLogRepository;
    private final AiFeedbackRepository feedbackRepository;
    private final UserMemoryRepository memoryRepository;
    private final CoachMemoryService coachMemoryService;

    public record Evidence(Long eventId, String purpose, LocalDateTime createdAt, String question,
                           List<String> lines, List<MemoryResponse> memories) {}

    public record FeedbackResult(Long feedbackId, List<String> applied) {}

    @Transactional(readOnly = true)
    public Evidence evidence(Long userId, Long eventId) {
        AiEventLog event = findOwned(userId, eventId);
        List<Long> ids = event.getUsedMemoryIds() == null ? List.of() : event.getUsedMemoryIds();
        List<MemoryResponse> memories = memoryRepository.findAllById(ids).stream()
                .filter(m -> Objects.equals(m.getUserId(), userId))
                .map(MemoryResponse::from)
                .toList();
        return new Evidence(event.getId(), event.getPurpose().name(), event.getCreatedAt(), event.getInputText(),
                event.getContextLines() == null ? List.of() : event.getContextLines(), memories);
    }

    /**
     * 의견을 남긴다. 근거가 틀렸다며 사실을 짚으면 그 사실을 폐기하고,
     * 기억해 달라는 문장이 있으면 사용자가 알려 준 것으로 저장한다.
     * @return 실제로 반영한 내용. 앱이 "이렇게 반영했어요"로 보여 준다
     */
    @Transactional
    public FeedbackResult feedback(Long userId, Long eventId, String verdict, Long memoryId, String reason, boolean remember) {
        AiEventLog event = findOwned(userId, eventId);
        AnswerVerdict parsed;
        try {
            parsed = AnswerVerdict.valueOf(verdict == null ? "" : verdict.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "의견 종류를 다시 골라 주세요.");
        }
        String cleanReason = reason == null || reason.isBlank() ? null : reason.strip();
        if (cleanReason != null && cleanReason.length() > REASON_MAX) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "더 알려 줄 내용은 " + REASON_MAX + "자까지 적을 수 있어요.");
        }

        List<String> applied = new ArrayList<>();
        if (memoryId != null) {
            boolean used = event.getUsedMemoryIds() != null && event.getUsedMemoryIds().contains(memoryId);
            if (!used) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "이 답변에 쓰지 않은 근거예요.");
            }
            if (parsed == AnswerVerdict.WRONG_EVIDENCE) {
                UserMemory memory = coachMemoryService.judge(userId, memoryId, CoachMemoryService.Verdict.REJECT);
                applied.add("'" + memory.getStatement() + "'은(는) 이제 근거로 쓰지 않을게요");
            }
        }
        if (remember && cleanReason != null) {
            UserMemory note = coachMemoryService.addNote(userId, cleanReason, null);
            applied.add("'" + note.getStatement() + "'을(를) 기억할게요");
        }

        AiFeedback saved = feedbackRepository.save(AiFeedback.builder()
                .userId(userId)
                .eventId(eventId)
                .memoryId(memoryId)
                .verdict(parsed.name())
                .reason(cleanReason)
                .build());
        return new FeedbackResult(saved.getId(), applied);
    }

    private AiEventLog findOwned(Long userId, Long eventId) {
        AiEventLog event = eventLogRepository.findById(eventId)
                .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_REQUEST, "답변 기록을 찾을 수 없어요."));
        if (!Objects.equals(event.getUserId(), userId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }
        return event;
    }
}
