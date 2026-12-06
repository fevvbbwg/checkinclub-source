package com.checkinclub.checkinclub_back.domain.ai.brain;

import java.time.LocalDate;

/**
 * AI 에 넘길 근거 한 줄.
 * confidence 는 이 줄을 얼마나 믿는지(0~1), observedOn 은 마지막으로 확인한 날이다.
 * memoryId 는 user_memory 에서 왔을 때만 있다.
 */
public record EvidenceLine(
        String text,
        ContextLayer layer,
        ContextTopic topic,
        double confidence,
        LocalDate observedOn,
        Long memoryId
) {
    public static EvidenceLine of(String text, ContextLayer layer, ContextTopic topic, LocalDate today) {
        return new EvidenceLine(text, layer, topic, 1.0, today, null);
    }
}
