package com.checkinclub.checkinclub_back.domain.ai.brain;

import com.checkinclub.checkinclub_back.domain.ai.coach.enums.CoachStyle;
import com.checkinclub.checkinclub_back.domain.ai.coach.service.CoachContextService;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

/** 업무 서비스가 두뇌를 부르는 단일 진입점 */
@Component
public class BrainFacade {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final ContextAssembler assembler;
    private final CoachContextService coachContextService;

    public BrainFacade(List<ContextSource> sources, CoachContextService coachContextService) {
        this.assembler = new ContextAssembler(sources, new ContextPlanner());
        this.coachContextService = coachContextService;
    }

    /** 목적과 질문에 맞는 근거를 고른다 */
    public ContextBundle recall(BrainPurpose purpose, Long userId, String question) {
        return assembler.assemble(purpose, userId, question, LocalDate.now(SEOUL));
    }

    /** 이 사용자에게 쓸 말투 */
    public CoachStyle styleOf(Long userId) {
        return coachContextService.getStyle(userId);
    }
}
