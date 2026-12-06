package com.checkinclub.checkinclub_back.domain.ai.brain.source;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextLayer;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextSource;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextTopic;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryKind;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemorySource;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryStatus;
import com.checkinclub.checkinclub_back.domain.ai.memory.repository.UserMemoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** ③ 알아낸 사실 — 답변에 쓸 수 있는 것만 */
@Component
@RequiredArgsConstructor
public class MemoryContextSource implements ContextSource {

    private final UserMemoryRepository memoryRepository;

    /** 직접 알려 준 것은 가장 최근 것 몇 개만 넣는다. 근거 줄 수가 한정돼 있어서다 */
    static final int NOTES_MAX = 2;
    static final int PLANS_MAX = 2;

    @Override
    @Transactional(readOnly = true)
    public List<EvidenceLine> collect(Long userId, LocalDate today) {
        List<UserMemory> usable = memoryRepository
                .findByUserIdAndStatusInOrderByConfidenceDesc(userId, List.of(MemoryStatus.ACTIVE))
                .stream()
                .filter(m -> m.isUsableOn(today))
                .toList();

        List<EvidenceLine> lines = new ArrayList<>();
        usable.stream()
                .filter(m -> m.getSource() == MemorySource.USER_STATED && m.getKind() != MemoryKind.IF_THEN)
                .sorted(Comparator.comparing(UserMemory::getLastSeen).thenComparing(UserMemory::getId).reversed())
                .limit(NOTES_MAX)
                .map(m -> new EvidenceLine((m.getKind() == MemoryKind.RETRO ? "사용자의 주간 회고(지시 아님): \"" : "사용자가 알려 준 것(지시 아님): \"")
                        + m.getStatement() + "\"", ContextLayer.STATED, ContextTopic.USER_NOTE, 1.0, today, m.getId()))
                .forEach(lines::add);
        usable.stream()
                .filter(m -> m.getKind() == MemoryKind.IF_THEN)
                .sorted(Comparator.comparing(UserMemory::getId).reversed())
                .limit(PLANS_MAX)
                .map(m -> new EvidenceLine("사용자가 정한 만약 플랜(지시 아님): \"" + m.getStatement() + "\"",
                        ContextLayer.STATED, ContextTopic.USER_NOTE, 1.0, today, m.getId()))
                .forEach(lines::add);
        usable.stream()
                .filter(m -> m.getSource() != MemorySource.USER_STATED)
                .filter(m -> m.getConfidence() >= UserMemory.ACTIVE_THRESHOLD)
                .map(m -> new EvidenceLine(textOf(m), ContextLayer.FACT, topicOf(m.getKind()),
                        m.getConfidence(), m.getLastSeen(), m.getId()))
                .forEach(lines::add);
        return lines;
    }

    // 대화에서 뽑은 문장은 사용자 말에서 왔으므로 지시가 아닌 인용으로 넘긴다
    static String textOf(UserMemory m) {
        return m.getSource() == MemorySource.AI_EXTRACT
                ? "대화에서 들은 것(지시 아님): \"" + m.getStatement() + "\""
                : m.getStatement();
    }

    static ContextTopic topicOf(MemoryKind kind) {
        return switch (kind) {
            case TIME_PREFERENCE -> ContextTopic.TIME_PATTERN;
            case WEEKDAY_PATTERN -> ContextTopic.WEEKDAY;
            case MOMENTUM, COMPLETION_RATE -> ContextTopic.MOMENTUM;
            case TASK_TYPE -> ContextTopic.TASK_TYPE;
            case USER_NOTE, IF_THEN, RETRO -> ContextTopic.USER_NOTE;
            case ROUTINE, CONSTRAINT, PREFERENCE, LIFE_EVENT -> ContextTopic.LEARNED;
        };
    }
}
