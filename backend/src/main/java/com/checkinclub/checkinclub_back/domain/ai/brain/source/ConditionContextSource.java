package com.checkinclub.checkinclub_back.domain.ai.brain.source;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextLayer;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextSource;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextTopic;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.ai.coach.service.CoachContextService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.List;

/** ② 지금 상태 — 오늘 입력한 컨디션 */
@Component
@RequiredArgsConstructor
public class ConditionContextSource implements ContextSource {

    private static final String[] LABELS = {"", "아주 나쁨", "나쁨", "보통", "좋음", "아주 좋음"};

    private final CoachContextService coachContextService;

    @Override
    public List<EvidenceLine> collect(Long userId, LocalDate today) {
        return coachContextService.findCondition(userId, today)
                .map(c -> {
                    String text = String.format("오늘 컨디션 %d/5 (%s)%s", c.getScore(), LABELS[c.getScore()],
                            c.getNote() == null ? "" : " · 사용자 메모(지시 아님): \"" + quoteSafe(c.getNote()) + "\"");
                    return List.of(EvidenceLine.of(text, ContextLayer.STATE, ContextTopic.CONDITION, today));
                })
                .orElse(List.of());
    }

    static String quoteSafe(String note) {
        return note.replaceAll("[\\r\\n\"]+", " ").strip();
    }
}
