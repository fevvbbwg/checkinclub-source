package com.checkinclub.checkinclub_back.domain.ai.memory.service;

import com.checkinclub.checkinclub_back.domain.ai.memory.dto.MemoryProfileResponse;
import com.checkinclub.checkinclub_back.domain.ai.memory.dto.MemoryResponse;
import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryKind;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemorySource;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryStatus;
import com.checkinclub.checkinclub_back.domain.ai.memory.repository.UserMemoryRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.userContext.entity.UserContext;
import com.checkinclub.checkinclub_back.domain.personal.userContext.repository.UserContextRepository;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;

/** 사용자가 체키의 이해를 보고 고치는 일 */
@Service
@RequiredArgsConstructor
public class CoachMemoryService {

    static final int NOTE_MAX = 100;
    static final int NOTES_OPEN_MAX = 20;
    static final int NOTE_MAX_DAYS = 365;
    static final int SURVEY_TOTAL = 7;

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final UserMemoryRepository memoryRepository;
    private final UserContextRepository userContextRepository;
    private final CheckInRepository checkInRepository;

    public enum Verdict { CONFIRM, REJECT }

    @Transactional(readOnly = true)
    public MemoryProfileResponse profile(Long userId) {
        LocalDate today = LocalDate.now(SEOUL);
        UserContext context = userContextRepository.findByUserId(userId).orElse(null);
        List<String> survey = context == null ? List.of() : context.toStatedFacts();
        int answered = context == null ? 0 : (int) Stream.of(context.getLifestyle(), context.getAvailableTime(),
                        context.getHardTime(), context.getExperienceLevel(), context.getPastAttempt(),
                        context.getMotivation(), context.getExtraNote())
                .filter(v -> v != null && !v.isBlank())
                .count();

        List<UserMemory> visible = memoryRepository.findByUserIdAndStatusInOrderByConfidenceDesc(userId,
                List.of(MemoryStatus.ACTIVE, MemoryStatus.CANDIDATE, MemoryStatus.WEAK));
        List<MemoryResponse> facts = visible.stream()
                .filter(m -> m.getSource() != MemorySource.USER_STATED)
                .map(MemoryResponse::from)
                .toList();
        List<MemoryResponse> notes = visible.stream()
                .filter(m -> m.getSource() == MemorySource.USER_STATED && m.getKind() != MemoryKind.IF_THEN && m.isUsableOn(today))
                .sorted((a, b) -> b.getId().compareTo(a.getId()))
                .map(MemoryResponse::from)
                .toList();

        return new MemoryProfileResponse(survey, answered, SURVEY_TOTAL, checkInRepository.countByUserId(userId), facts, notes);
    }

    /** 체키에게 알려주기. validUntil 이 비어 있으면 계속 기억한다 */
    @Transactional
    public UserMemory addNote(Long userId, String statement, LocalDate validUntil) {
        String clean = statement == null ? "" : statement.replaceAll("[\\r\\n]+", " ").strip();
        if (clean.isEmpty() || clean.length() > NOTE_MAX) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "알려 줄 내용은 1~" + NOTE_MAX + "자로 적어 주세요.");
        }
        LocalDate today = LocalDate.now(SEOUL);
        if (validUntil != null && (validUntil.isBefore(today) || validUntil.isAfter(today.plusDays(NOTE_MAX_DAYS)))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "기억할 기간은 오늘부터 1년 안으로 골라 주세요.");
        }
        long open = memoryRepository.findByUserIdAndSource(userId, MemorySource.USER_STATED).stream()
                .filter(m -> m.getKind() != MemoryKind.IF_THEN && m.isUsableOn(today))
                .count();
        if (open >= NOTES_OPEN_MAX) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST, "알려 준 것은 " + NOTES_OPEN_MAX + "개까지 기억해요. 지난 것을 지운 뒤 다시 알려 주세요.");
        }
        return memoryRepository.save(UserMemory.builder()
                .userId(userId)
                .kind(MemoryKind.USER_NOTE)
                .statement(clean)
                .confidence(1.0)
                .source(MemorySource.USER_STATED)
                .lastSeen(today)
                .status(MemoryStatus.ACTIVE)
                .pinned(true)
                .validUntil(validUntil)
                .build());
    }

    /** 맞아요 · 달라요. 달라요는 폐기해서 다음 답변부터 쓰지 않는다 */
    @Transactional
    public UserMemory judge(Long userId, Long memoryId, Verdict verdict) {
        UserMemory memory = findOwned(userId, memoryId);
        if (memory.getStatus() == MemoryStatus.DISCARDED) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST, "이미 지운 내용이에요.");
        }
        if (verdict == Verdict.CONFIRM) memory.confirm(LocalDateTime.now(SEOUL));
        else memory.reject(LocalDateTime.now(SEOUL));
        return memory;
    }

    @Transactional
    public void delete(Long userId, Long memoryId) {
        UserMemory memory = findOwned(userId, memoryId);
        if (memory.getStatus() != MemoryStatus.DISCARDED) memory.reject(LocalDateTime.now(SEOUL));
    }

    private UserMemory findOwned(Long userId, Long memoryId) {
        UserMemory memory = memoryRepository.findById(memoryId)
                .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_REQUEST, "기억하고 있는 내용을 찾을 수 없어요."));
        if (!Objects.equals(memory.getUserId(), userId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }
        return memory;
    }
}
