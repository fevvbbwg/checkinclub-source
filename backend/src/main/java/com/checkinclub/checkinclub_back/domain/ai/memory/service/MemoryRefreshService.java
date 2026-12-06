package com.checkinclub.checkinclub_back.domain.ai.memory.service;

import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemorySource;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryStatus;
import com.checkinclub.checkinclub_back.domain.ai.memory.repository.UserMemoryRepository;
import com.checkinclub.checkinclub_back.domain.ai.memory.service.FactAggregator.FactDraft;
import com.checkinclub.checkinclub_back.domain.ai.memory.service.FactAggregator.TaskSample;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** 체크인 기록으로 규칙 사실을 다시 계산해 user_memory 에 반영한다 */
@Service
@RequiredArgsConstructor
@Slf4j
public class MemoryRefreshService {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final DailyCheckinTaskRepository taskRepository;
    private final UserMemoryRepository memoryRepository;
    private final FactAggregator aggregator = new FactAggregator();

    public record RefreshResult(int observed, int created, int weakened) {}

    @Transactional
    public RefreshResult refreshRuleFacts(Long userId) {
        LocalDate today = LocalDate.now(SEOUL);
        List<TaskSample> samples = taskRepository
                .findByUserIdAndTaskDateBetween(userId, today.minusDays(FactAggregator.PATTERN_DAYS), today)
                .stream()
                .filter(t -> t.getStatus() != ActionTaskStatusType.SKIPPED)
                .map(MemoryRefreshService::toSample)
                .toList();

        List<FactDraft> drafts = aggregator.aggregate(samples, today);

        Map<String, UserMemory> existing = memoryRepository.findByUserIdAndSource(userId, MemorySource.CHECKIN_AGG)
                .stream()
                .filter(m -> m.getFactKey() != null && m.getGoalId() == null)
                .collect(Collectors.toMap(UserMemory::getFactKey, Function.identity(), (a, b) -> a));

        int observed = 0;
        int created = 0;
        Set<String> seen = new HashSet<>();
        for (FactDraft draft : drafts) {
            seen.add(draft.factKey());
            UserMemory memory = existing.get(draft.factKey());
            if (memory == null) {
                memoryRepository.save(UserMemory.builder()
                        .userId(userId)
                        .kind(draft.kind())
                        .factKey(draft.factKey())
                        .statement(draft.statement())
                        .confidence(draft.confidence())
                        .source(MemorySource.CHECKIN_AGG)
                        .evidence(draft.evidence())
                        .lastSeen(today)
                        .status(UserMemory.statusFor(draft.confidence()))
                        .build());
                created++;
            } else if (!memory.isUserControlled()) {
                memory.observe(draft.statement(), draft.confidence(), draft.evidence(), today);
                observed++;
            }
        }

        // 이번 집계에서 성립하지 않은 규칙 사실은 지금은 맞지 않으므로 약해짐으로 내린다
        int weakened = 0;
        for (UserMemory memory : existing.values()) {
            if (!seen.contains(memory.getFactKey()) && !memory.isUserControlled()) {
                memory.weaken();
                weakened++;
            }
        }

        log.debug("규칙 사실 갱신 userId={} 표본={} 갱신={} 신규={} 약해짐={}",
                userId, samples.size(), observed, created, weakened);
        return new RefreshResult(observed, created, weakened);
    }

    /** 답변에 쓰는 사실과 약해진 사실. 지운 사실은 보여 주지 않는다 */
    @Transactional(readOnly = true)
    public List<UserMemory> findVisible(Long userId) {
        return memoryRepository.findByUserIdAndStatusInOrderByConfidenceDesc(userId,
                List.of(MemoryStatus.ACTIVE, MemoryStatus.CANDIDATE, MemoryStatus.WEAK));
    }

    private static TaskSample toSample(DailyCheckinTask task) {
        return new TaskSample(
                task.getTaskDate(),
                task.getStatus() == ActionTaskStatusType.COMPLETED,
                task.getCompletedAt(),
                task.getActionKind() == null ? null : task.getActionKind().name());
    }
}
