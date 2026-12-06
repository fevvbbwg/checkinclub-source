package com.checkinclub.checkinclub_back.domain.ai.brain;

import lombok.extern.slf4j.Slf4j;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * 근거 후보를 모아 관련도 × 신뢰도 × 최신성으로 정렬하고 몇 줄만 고른다.
 * 숫자와 판단은 여기서 끝내고, AI 에는 고른 줄만 넘긴다.
 */
@Slf4j
public class ContextAssembler {

    static final int MAX_LINES = 5;
    static final double MIN_SCORE = 0.25;

    private static final double RELEVANT_BASE = 0.6;
    private static final int RECENCY_DAYS = 28;

    private final List<ContextSource> sources;
    private final ContextPlanner planner;

    public ContextAssembler(List<ContextSource> sources, ContextPlanner planner) {
        this.sources = sources;
        this.planner = planner;
    }

    public ContextBundle assemble(BrainPurpose purpose, Long userId, String question, LocalDate today) {
        Map<ContextTopic, ContextPlanner.Usage> plan = planner.plan(purpose);

        record Scored(EvidenceLine line, double score) {}
        List<Scored> scored = new ArrayList<>();
        for (ContextSource source : sources) {
            for (EvidenceLine line : collectSafely(source, userId, today)) {
                ContextPlanner.Usage usage = plan.get(line.topic());
                if (usage == null) continue;
                double relevance = usage == ContextPlanner.Usage.ALWAYS || planner.mentions(question, line.topic())
                        ? 1.0 : RELEVANT_BASE;
                double score = relevance * line.confidence() * recency(line.observedOn(), today);
                if (score >= MIN_SCORE) scored.add(new Scored(line, score));
            }
        }

        List<EvidenceLine> picked = scored.stream()
                .sorted(Comparator.comparingDouble(Scored::score).reversed()
                        .thenComparing(s -> s.line().layer()))
                .limit(MAX_LINES)
                .map(Scored::line)
                .sorted(Comparator.comparing(EvidenceLine::layer))
                .toList();

        List<Long> memoryIds = picked.stream()
                .map(EvidenceLine::memoryId)
                .filter(Objects::nonNull)
                .toList();
        return new ContextBundle(picked, memoryIds);
    }

    // 근거 하나를 못 읽어도 답변은 나가야 한다
    private static List<EvidenceLine> collectSafely(ContextSource source, Long userId, LocalDate today) {
        try {
            return source.collect(userId, today);
        } catch (Exception e) {
            log.warn("맥락 읽기 실패 source={} userId={} | {}", source.getClass().getSimpleName(), userId, e.getMessage());
            return List.of();
        }
    }

    // 오늘 확인한 것은 1, 4주 지나면 0.5 까지 내려간다
    static double recency(LocalDate observedOn, LocalDate today) {
        if (observedOn == null) return 0.5;
        long days = Math.max(0, ChronoUnit.DAYS.between(observedOn, today));
        return Math.max(0.5, 1.0 - (double) days / (RECENCY_DAYS * 2));
    }
}
