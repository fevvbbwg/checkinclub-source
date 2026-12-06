package com.checkinclub.checkinclub_back.domain.ai.coach.forecast;

import com.checkinclub.checkinclub_back.domain.ai.brain.BrainFacade;
import com.checkinclub.checkinclub_back.domain.ai.brain.BrainPurpose;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.ai.coach.enums.CoachStyle;
import com.checkinclub.checkinclub_back.domain.ai.coach.forecast.ForecastCalculator.Forecast;
import com.checkinclub.checkinclub_back.domain.ai.coach.forecast.ForecastCalculator.Measurement;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.service.AiEventLogService;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionKind;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalType;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import com.checkinclub.checkinclub_back.infra.ai.service.AiService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * 완주 전망. 기록을 읽는 동안만 트랜잭션을 잡고, AI 한마디는 그 밖에서 부른다.
 * 같은 날 같은 계산 · 근거 · 말투면 처음 쓴 한마디를 다시 쓴다.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ForecastService {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final int CACHE_MAX = 500;

    private final GoalRepository goalRepository;
    private final CheckInRepository checkInRepository;
    private final BrainFacade brainFacade;
    private final AiService aiService;
    private final AiEventLogService eventLogService;
    private final PlatformTransactionManager transactionManager;

    private final ForecastCalculator calculator = new ForecastCalculator();
    private final ForecastWriter writer = new ForecastWriter();
    private final Map<String, ForecastResponse> cache = new ConcurrentHashMap<>();

    private record Loaded(String title, GoalType type, Map<String, Object> data, LocalDate start, LocalDate target,
                          List<Measurement> measurements, Set<LocalDate> activeDays) {}

    public ForecastResponse forecast(Long userId, Long goalId) {
        LocalDate today = LocalDate.now(SEOUL);
        Loaded g = load(userId, goalId);
        Forecast f = calculator.calculate(g.type(), g.data(), g.measurements(), g.activeDays(), g.start(), g.target(), today);

        if (!ForecastWriter.worthAsking(f)) {
            return ForecastResponse.of(goalId, g.title(), g.target(), f, writer.fallback(f), false, null);
        }

        ContextBundle context = brainFacade.recall(BrainPurpose.FORECAST, userId, g.title());
        CoachStyle style = brainFacade.styleOf(userId);
        String key = String.join("|", String.valueOf(userId), String.valueOf(goalId), today.toString(), style.name(),
                String.join(";", f.facts()),
                context.lines().stream().map(EvidenceLine::text).collect(Collectors.joining(";")));
        ForecastResponse cached = cache.get(key);
        if (cached != null) return cached;

        long started = System.currentTimeMillis();
        String raw = null;
        String checked = null;
        try {
            raw = aiService.callAi(writer.prompt(g.title(), f, context, style));
            checked = writer.validate(raw, g.title(), f, context);
            if (checked == null) log.info("완주 전망 한마디가 검사를 통과하지 못해 규칙 문장을 씁니다 goalId={}", goalId);
        } catch (Exception e) {
            log.warn("완주 전망 한마디 생성 실패 goalId={} | {}", goalId, e.getMessage());
        }
        Long eventId = eventLogService.record(new AiEventLogService.AiCall(BrainPurpose.FORECAST, userId,
                ForecastWriter.PROMPT_VERSION, g.title(), context, raw, System.currentTimeMillis() - started,
                "GOAL", goalId));
        ForecastResponse response = ForecastResponse.of(goalId, g.title(), g.target(), f,
                checked != null ? checked : writer.fallback(f), checked != null, eventId);
        if (cache.size() >= CACHE_MAX) cache.clear();
        cache.put(key, response);
        return response;
    }

    private Loaded load(Long userId, Long goalId) {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.setReadOnly(true);
        return tx.execute(status -> {
            Goal goal = goalRepository.findById(goalId)
                    .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND));
            if (!goal.getUser().getId().equals(userId)) throw new BusinessException(ErrorCode.PERMISSION_DENIED);
            List<CheckIn> checkIns = checkInRepository.findByUserIdAndAction_Goal_IdOrderByCreatedAtDesc(userId, goalId);
            List<Measurement> measurements = checkIns.stream()
                    .filter(c -> c.getValueReported() != null && c.getAction().getKind() == ActionKind.MEASUREMENT)
                    .map(c -> new Measurement(c.getCheckinDate(), c.getValueReported().doubleValue()))
                    .toList();
            Set<LocalDate> activeDays = checkIns.stream().map(CheckIn::getCheckinDate).collect(Collectors.toSet());
            Map<String, Object> data = goal.getTypeSpecificData() == null ? Map.of() : new HashMap<>(goal.getTypeSpecificData());
            return new Loaded(goal.getTitle(), goal.getGoalType(), data, goal.getStartDate(), goal.getTargetDate(),
                    measurements, activeDays);
        });
    }
}
