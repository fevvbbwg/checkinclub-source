package com.checkinclub.checkinclub_back.domain.ai.coach.whatif;

import com.checkinclub.checkinclub_back.domain.ai.brain.BrainFacade;
import com.checkinclub.checkinclub_back.domain.ai.brain.BrainPurpose;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.ai.coach.whatif.WhatIfPlanner.ReasonCount;
import com.checkinclub.checkinclub_back.domain.ai.coach.whatif.WhatIfPlanner.Suggestion;
import com.checkinclub.checkinclub_back.domain.ai.coach.whatif.WhatIfResponse.PlanView;
import com.checkinclub.checkinclub_back.domain.ai.coach.whatif.WhatIfResponse.ReasonView;
import com.checkinclub.checkinclub_back.domain.ai.coach.whatif.WhatIfResponse.SuggestionView;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.service.AiEventLogService;
import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryKind;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemorySource;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryStatus;
import com.checkinclub.checkinclub_back.domain.ai.memory.repository.UserMemoryRepository;
import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionKind;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.entity.AIIntervention;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.repository.AIInterventionRepository;
import com.checkinclub.checkinclub_back.domain.port.LlmPort;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * 만약 플랜. 사용자가 정한 플랜은 user_memory(IF_THEN)에 두어, 대화 · 브리핑 · 재설계가 근거로 같이 쓴다.
 * 제안의 AI 다듬기는 같은 날 같은 입력이면 다시 부르지 않는다.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class WhatIfService {

    static final int REASON_DAYS = 60;
    static final int PLANS_MAX = 5;
    static final int TASKS_MAX = 8;
    private static final int CACHE_MAX = 500;
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final AIInterventionRepository interventionRepository;
    private final ActionRepository actionRepository;
    private final UserMemoryRepository memoryRepository;
    private final BrainFacade brainFacade;
    private final LlmPort llm;
    private final AiEventLogService eventLogService;

    private final WhatIfPlanner planner = new WhatIfPlanner();
    private final WhatIfWriter writer = new WhatIfWriter();
    private final Map<String, Personalized> cache = new ConcurrentHashMap<>();

    private record Personalized(List<Suggestion> suggestions, boolean aiGenerated, Long eventId) {}

    public WhatIfResponse view(Long userId) {
        LocalDate today = LocalDate.now(SEOUL);
        List<ReasonCount> reasons = reasons(userId, today);
        List<UserMemory> plans = plans(userId, today);
        Set<String> planned = plans.stream().map(WhatIfService::reasonOf).collect(Collectors.toSet());
        List<Action> actions = actionRepository.findByUserIdAndStatus(userId, ActionStatus.ACTIVE).stream()
                .filter(a -> a.getKind() == ActionKind.EXECUTION)
                .sorted(Comparator.comparing((Action a) -> a.getDifficultyLevel() == null ? 1 : a.getDifficultyLevel())
                        .thenComparing(a -> a.getTitle().length()))
                .toList();
        List<String> tasks = actions.stream().map(Action::getTitle).distinct().limit(TASKS_MAX).toList();
        List<Suggestion> base = planner.suggest(reasons, tasks.isEmpty() ? null : tasks.get(0), planned);

        Personalized p = base.isEmpty() ? new Personalized(base, false, null) : personalize(userId, today, base, tasks);
        return new WhatIfResponse(
                reasons.stream().map(r -> new ReasonView(r.reason(), r.count())).toList(),
                plans.stream().map(m -> new PlanView(m.getId(), reasonOf(m), part(m, "when"), part(m, "then"))).toList(),
                p.suggestions().stream().map(s -> new SuggestionView(s.reason(), s.count(), s.when(), s.then())).toList(),
                p.aiGenerated(), p.eventId());
    }

    @Transactional
    public PlanView add(Long userId, String reason, String when, String then) {
        String w = clean(when);
        String t = clean(then);
        if (w.length() < 2 || w.length() > WhatIfWriter.PART_MAX || t.length() < 2 || t.length() > WhatIfWriter.PART_MAX) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "만약과 그러면은 각각 2~" + WhatIfWriter.PART_MAX + "자로 적어 주세요.");
        }
        LocalDate today = LocalDate.now(SEOUL);
        if (plans(userId, today).size() >= PLANS_MAX) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST, "만약 플랜은 " + PLANS_MAX + "개까지 정할 수 있어요. 지난 것을 지운 뒤 다시 정해 주세요.");
        }
        Map<String, Object> evidence = new HashMap<>();
        evidence.put("when", w);
        evidence.put("then", t);
        if (reason != null && !reason.isBlank()) evidence.put("reason", clean(reason));
        UserMemory saved = memoryRepository.save(UserMemory.builder()
                .userId(userId)
                .kind(MemoryKind.IF_THEN)
                .statement("만약 " + w + " → " + t)
                .confidence(1.0)
                .source(MemorySource.USER_STATED)
                .lastSeen(today)
                .status(MemoryStatus.ACTIVE)
                .pinned(true)
                .evidence(evidence)
                .build());
        cache.keySet().removeIf(k -> k.startsWith(userId + "|"));
        return new PlanView(saved.getId(), reasonOf(saved), w, t);
    }

    private Personalized personalize(Long userId, LocalDate today, List<Suggestion> base, List<String> tasks) {
        ContextBundle context = brainFacade.recall(BrainPurpose.WHAT_IF, userId, null);
        String key = String.join("|", String.valueOf(userId), today.toString(),
                base.stream().map(Suggestion::reason).collect(Collectors.joining(",")), String.join(",", tasks),
                context.lines().stream().map(EvidenceLine::text).collect(Collectors.joining(";")));
        Personalized cached = cache.get(key);
        if (cached != null) return cached;

        long started = System.currentTimeMillis();
        String raw = null;
        List<Suggestion> out = base;
        try {
            raw = llm.callAiJson(writer.prompt(base, tasks, context));
            out = writer.apply(raw, base, tasks, context);
        } catch (Exception e) {
            log.warn("만약 플랜 제안 다듬기 실패 userId={} | {}", userId, e.getMessage());
        }
        Long eventId = eventLogService.record(new AiEventLogService.AiCall(BrainPurpose.WHAT_IF, userId,
                WhatIfWriter.PROMPT_VERSION, null, context, raw, System.currentTimeMillis() - started, null, null));
        Personalized p = new Personalized(out, !out.equals(base), eventId);
        if (cache.size() >= CACHE_MAX) cache.clear();
        cache.put(key, p);
        return p;
    }

    private List<ReasonCount> reasons(Long userId, LocalDate today) {
        LocalDateTime since = today.minusDays(REASON_DAYS).atStartOfDay();
        return interventionRepository.findByUserId(userId).stream()
                .filter(i -> i.getCreatedAt() != null && i.getCreatedAt().isAfter(since))
                .map(AIIntervention::getTriggerReason)
                .filter(r -> r != null && WhatIfPlanner.TEMPLATES.containsKey(r))
                .collect(Collectors.groupingBy(Function.identity(), Collectors.counting()))
                .entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> new ReasonCount(e.getKey(), e.getValue().intValue()))
                .toList();
    }

    private List<UserMemory> plans(Long userId, LocalDate today) {
        return memoryRepository.findByUserIdAndSource(userId, MemorySource.USER_STATED).stream()
                .filter(m -> m.getKind() == MemoryKind.IF_THEN && m.getStatus() == MemoryStatus.ACTIVE && m.isUsableOn(today))
                .sorted(Comparator.comparing(UserMemory::getId))
                .toList();
    }

    private static String reasonOf(UserMemory m) {
        Object r = m.getEvidence() == null ? null : m.getEvidence().get("reason");
        return r == null ? null : r.toString();
    }

    private static String part(UserMemory m, String key) {
        Object v = m.getEvidence() == null ? null : m.getEvidence().get(key);
        return v == null ? m.getStatement() : v.toString();
    }

    private static String clean(String s) {
        return s == null ? "" : s.replaceAll("[\\r\\n]+", " ").strip();
    }
}
