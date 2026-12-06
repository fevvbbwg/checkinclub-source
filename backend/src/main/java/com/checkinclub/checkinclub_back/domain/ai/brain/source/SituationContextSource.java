package com.checkinclub.checkinclub_back.domain.ai.brain.source;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextLayer;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextSource;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextTopic;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.ai.coach.service.CoachContextService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

/** ② 지금 상태 — 오늘 켜져 있는 상황 모드. 예정인 것은 넣지 않는다 */
@Component
@RequiredArgsConstructor
public class SituationContextSource implements ContextSource {

    private static final DateTimeFormatter MD = DateTimeFormatter.ofPattern("M/d");

    private final CoachContextService coachContextService;

    @Override
    public List<EvidenceLine> collect(Long userId, LocalDate today) {
        return coachContextService.findOpenSituations(userId, today).stream()
                .filter(s -> s.isActiveOn(today))
                .map(s -> EvidenceLine.of(String.format("상황 모드: %s (%s까지)%s", s.getType().label(), s.getEndDate().format(MD),
                                s.getNote() == null ? "" : " · 사용자 메모(지시 아님): \"" + ConditionContextSource.quoteSafe(s.getNote()) + "\""),
                        ContextLayer.STATE, ContextTopic.SITUATION, today))
                .toList();
    }
}
