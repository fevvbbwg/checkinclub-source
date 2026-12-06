package com.checkinclub.checkinclub_back.domain.ai.coach.briefing;

import com.checkinclub.checkinclub_back.domain.ai.brain.BrainFacade;
import com.checkinclub.checkinclub_back.domain.ai.brain.BrainPurpose;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.coach.briefing.BriefingInputLoader.CalendarState;
import com.checkinclub.checkinclub_back.domain.ai.coach.briefing.BriefingPlanner.Input;
import com.checkinclub.checkinclub_back.domain.ai.coach.briefing.BriefingPlanner.Plan;
import com.checkinclub.checkinclub_back.domain.ai.coach.enums.CoachStyle;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.service.AiEventLogService;
import com.checkinclub.checkinclub_back.domain.personal.checkin.service.DailyCheckinTaskService;
import com.checkinclub.checkinclub_back.infra.ai.service.AiService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

/**
 * 오늘의 브리핑. 분량과 이유는 매번 규칙으로 새로 계산하고,
 * AI 한마디는 판단(컨디션 · 상황 · 캘린더 · 말투)이 바뀔 때만 다시 쓴다.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class BriefingService {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    static final int HISTORY_DAYS_MAX = 31;

    private final DailyCheckinTaskService dailyCheckinTaskService;
    private final BriefingInputLoader inputLoader;
    private final BriefingRepository briefingRepository;
    private final BrainFacade brainFacade;
    private final AiService aiService;
    private final AiEventLogService eventLogService;
    private final ObjectMapper objectMapper;

    private final BriefingPlanner planner = new BriefingPlanner();
    private final BriefingAdviceWriter adviceWriter = new BriefingAdviceWriter();

    public BriefingResponse today(Long userId) {
        LocalDate today = LocalDate.now(SEOUL);
        // 홈과 같이, 오늘 할 일이 아직 없으면 만든다
        dailyCheckinTaskService.createTodayTasksForUser(userId);

        CalendarState calendar = inputLoader.calendar(userId, today);
        Input input = inputLoader.load(userId, today, calendar);
        Plan plan = planner.plan(input);
        CoachStyle style = brainFacade.styleOf(userId);
        String planKey = plan.planKey(input) + "|style=" + style.name();

        Optional<DailyBriefing> stored = briefingRepository.findByUserIdAndDate(userId, today);
        String advice;
        boolean aiGenerated;
        Long eventId = null;
        if (stored.isPresent() && planKey.equals(stored.get().getPlanKey()) && stored.get().getAdvice() != null) {
            advice = stored.get().getAdvice();
            aiGenerated = stored.get().isAiGenerated();
            // 같은 한마디를 다시 쓰므로 근거 조회도 처음 만든 호출 기록을 가리킨다
            Object storedEventId = stored.get().getContent() == null ? null : stored.get().getContent().get("eventId");
            eventId = storedEventId instanceof Number n ? n.longValue() : null;
        } else {
            ContextBundle context = brainFacade.recall(BrainPurpose.BRIEFING, userId, null);
            String prompt = adviceWriter.prompt(plan, context, style);
            long startedAt = System.currentTimeMillis();
            String checked = null;
            String raw = null;
            try {
                raw = aiService.callAi(prompt);
                checked = adviceWriter.validate(raw, plan, context);
                if (checked == null) log.info("브리핑 한마디가 검사를 통과하지 못해 규칙 문장을 씁니다 userId={}", userId);
            } catch (Exception e) {
                log.warn("브리핑 한마디 생성 실패 userId={} | {}", userId, e.getMessage());
            }
            aiGenerated = checked != null;
            advice = aiGenerated ? checked : adviceWriter.fallback(plan);
            eventId = eventLogService.record(new AiEventLogService.AiCall(BrainPurpose.BRIEFING, userId,
                    BriefingAdviceWriter.PROMPT_VERSION, null, context, raw,
                    System.currentTimeMillis() - startedAt, "DAILY_BRIEFING", null));
        }

        BriefingResponse response = toResponse(today, input, plan, advice, aiGenerated, calendar, eventId);
        try {
            briefingRepository.upsert(userId, today, objectMapper.writeValueAsString(response), advice, aiGenerated, planKey);
        } catch (Exception e) {
            // 저장에 실패해도 오늘 브리핑은 보여 준다
            log.warn("브리핑 저장 실패 userId={} | {}", userId, e.getMessage());
        }
        return response;
    }

    /** 지난 브리핑. 최근 날짜부터 */
    public List<Map<String, Object>> history(Long userId, int days) {
        int span = Math.max(1, Math.min(days, HISTORY_DAYS_MAX));
        LocalDate today = LocalDate.now(SEOUL);
        return briefingRepository.findByUserIdAndDateBetweenOrderByDateDesc(userId, today.minusDays(span - 1L), today)
                .stream()
                .map(DailyBriefing::getContent)
                .toList();
    }

    private static BriefingResponse toResponse(LocalDate today, Input input, Plan plan, String advice,
                                               boolean aiGenerated, CalendarState calendar, Long eventId) {
        return new BriefingResponse(
                today,
                plan.headline(),
                plan.pendingCount(),
                plan.pickLimit(),
                plan.picks().stream()
                        .map(t -> new BriefingResponse.Pick(t.taskId(), t.title(), t.goalTitle(), t.rationale(), t.estimatedMinutes()))
                        .toList(),
                plan.reasons(),
                advice,
                aiGenerated,
                input.conditionScore(),
                input.situations().stream()
                        .map(s -> new BriefingResponse.SituationView(s.type().name(), s.type().label(), s.endDate()))
                        .toList(),
                calendar.connected(),
                plan.heavyDay(),
                calendar.busyMinutes(),
                input.currentStreak(),
                eventId);
    }
}
