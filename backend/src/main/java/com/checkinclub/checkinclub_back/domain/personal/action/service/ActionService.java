package com.checkinclub.checkinclub_back.domain.personal.action.service;

import com.checkinclub.checkinclub_back.domain.personal.action.dto.request.ActionUpdateRequest;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.request.CourseDesignRequest;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.request.CustomActionsRequest;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.response.ActionCandidateGroupResponse;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.response.ActionDetailResponse;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.response.ActionResponse;
import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.request.ActionClassifyRequest;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.response.ActionClassifyResponse;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionKind;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarScheduleService;
import com.checkinclub.checkinclub_back.domain.personal.userContext.service.UserContextService;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.CheckInHistoryResponse;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.service.DailyCheckinTaskService;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.port.LlmPort;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneId;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.coach.design.GoalDesignBrain;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
@Slf4j
public class ActionService {

    private static final String DEFAULT_EXECUTION_VERIFICATION = "CHECK_ONLY";
    private static final String DEFAULT_MEASUREMENT_VERIFICATION = "NUMERIC_ONLY";
    private static final String DAILY_RULE = "DAILY";

    private final ActionRepository actionRepository;
    private final GoalRepository goalRepository;
    private final CheckInRepository checkInRepository;
    private final com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository dailyCheckinTaskRepository;
    private final DailyCheckinTaskService dailyCheckinTaskService;
    private final ObjectMapper objectMapper;
    private final LlmPort aiService;
    private final com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService notificationCommandService;
    private final UserContextService userContextService;
    private final CalendarScheduleService calendarScheduleService;
    private final GoalDesignBrain goalDesignBrain;

    @Transactional
    public List<ActionResponse> generateActions(Long goalId, boolean reset) {
        Goal goal = getGoal(goalId);

        if (!reset) {
            List<Action> existing = actionRepository.findByGoalIdAndStatus(goalId, ActionStatus.ACTIVE);
            if (!existing.isEmpty()) {
                return existing.stream()
                        .map(ActionResponse::from)
                        .collect(Collectors.toList());
            }
        } else {
            List<Action> existing = actionRepository.findByGoalIdAndStatus(goalId, ActionStatus.ACTIVE);
            existing.forEach(a -> a.setStatus(ActionStatus.REPLACED));
            actionRepository.saveAll(existing);
        }

        String typeDataJson = serializeTypeSpecificData(goal);
        Long userId = goal.getUser().getId();
        ContextBundle brain = goalDesignBrain.recall(userId, goal.getTitle());
        long started = System.currentTimeMillis();

        String aiRaw = aiService.generateActions(
                goal.getTitle(),
                goal.getGoalType().name(),
                typeDataJson,
                userContextService.getPromptSummary(userId)
                        + GoalDesignBrain.block(brain)
                        + "\n목표 기간: " + goal.getStartDate() + "~" + goal.getTargetDate()
                        + "\n각 액션 설명은 짧게 작성하고 완성된 JSON으로 응답해줘."
        );
        goalDesignBrain.record(userId, goal.getTitle(), brain, aiRaw, System.currentTimeMillis() - started, goalId);

        List<Action> savedActions = parseAndSaveActions(aiRaw, goal);
        calendarScheduleService.confirmGoal(goalId);
        log.info("AI 액션 {}개 생성 완료: {}", savedActions.size(), goal.getTitle());

        return savedActions.stream()
                .map(ActionResponse::from)
                .collect(Collectors.toList());
    }

    @Transactional
    public List<ActionResponse> designCourse(Long goalId, CourseDesignRequest request) {
        Goal goal = getGoal(goalId);

        List<Action> existing = actionRepository.findByGoalId(goalId);
        if (!existing.isEmpty()) {
            existing.forEach(a -> a.setStatus(ActionStatus.REPLACED));
            actionRepository.saveAll(existing);
        }

        goal.setStatus(com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus.GOAL_ACTIVE);

        String typeDataJson = serializeTypeSpecificData(goal);
        String surveyContext = formatSurveyContext(request);
        Long userId = goal.getUser().getId();
        ContextBundle brain = goalDesignBrain.recall(userId, goal.getTitle());
        long started = System.currentTimeMillis();

        String aiRaw = aiService.generateActions(
                goal.getTitle(),
                goal.getGoalType().name(),
                typeDataJson,
                userContextService.getPromptSummary(userId) + "\n" + surveyContext
                        + GoalDesignBrain.block(brain)
                        + "\n목표 기간: " + goal.getStartDate() + "~" + goal.getTargetDate()
                        + " (반드시 완성된 JSON으로 응답해줘.)"
        );
        goalDesignBrain.record(userId, goal.getTitle(), brain, aiRaw, System.currentTimeMillis() - started, goalId);

        List<Action> savedActions = parseAndSaveActions(aiRaw, goal);
        calendarScheduleService.confirmGoal(goalId);
        log.info("AI 정밀 코스 설계 완료 ({}): {}", goal.getUser().getNickname(), goal.getTitle());

        return savedActions.stream()
                .map(ActionResponse::from)
                .collect(Collectors.toList());
    }

    private String formatSurveyContext(CourseDesignRequest request) {
        return String.format(
                "사용자 라이프스타일: %s, 가용 시간: %s, 실천이 어려운 시간대: %s, 숙련도: %s, 과거 시도 경험: %s, 동기: %s. " +
                        "3단계(Warm-up, Sprint, Checkpoint) 코스를 설계해줘. 설명은 짧게 써줘.",
                request.getLifestyle(), request.getAvailableTime(), request.getHardTime(),
                request.getExperienceLevel(), request.getPastAttempt(), request.getMotivation()
        );
    }

    @Transactional
    public List<ActionCandidateGroupResponse> generateCandidates(Long goalId, String userContext) {
        Goal goal = getGoal(goalId);

        calendarScheduleService.discardCandidateSchedules(goalId);
        actionRepository.deleteByGoalIdAndStatus(goalId, ActionStatus.CANDIDATE);

        String typeDataJson = serializeTypeSpecificData(goal);
        String context = (userContext != null && !userContext.isBlank())
                ? userContext + " (응답은 완성된 JSON이어야 하며, 코스 후보는 딱 2세트만 만들어줘. 각 세트당 액션은 3개 이내로 제한해.)"
                : "개성 있는 레이싱 코스를 딱 2세트만 짜줘. 각 설명은 50자 이내로 짧게 작성해.";

        Long userId = goal.getUser().getId();
        ContextBundle brain = goalDesignBrain.recall(userId, goal.getTitle());
        long started = System.currentTimeMillis();

        String aiRaw = aiService.generateMultipleActionSets(
                goal.getTitle(),
                goal.getGoalType().name(),
                typeDataJson,
                userContextService.getPromptSummary(userId) + "\n" + context
                        + GoalDesignBrain.block(brain)
                        + "\n목표 기간: " + goal.getStartDate() + "~" + goal.getTargetDate()
        );
        Long eventId = goalDesignBrain.record(userId, goal.getTitle(), brain, aiRaw, System.currentTimeMillis() - started, goalId);

        List<ActionCandidateGroupResponse> result = parseAndSaveCandidates(aiRaw, goal);
        result.forEach(g -> g.setEventId(eventId));
        log.info("액션 후보 {}세트 생성 완료: {}", result.size(), goal.getTitle());
        return result;
    }

    @Transactional
    public List<ActionResponse> selectCandidates(Long goalId, Long candidateGroupId) {
        Goal goal = getGoal(goalId);

        actionRepository.findByGoalIdAndStatus(goalId, ActionStatus.ACTIVE)
                .forEach(a -> a.setStatus(ActionStatus.REPLACED));

        List<Action> selected = actionRepository
                .findByGoalIdAndStatusOrderByCandidateGroupIdAscSequenceOrderAsc(goalId, ActionStatus.CANDIDATE)
                .stream()
                .filter(a -> candidateGroupId.equals(a.getCandidateGroupId()))
                .collect(Collectors.toList());

        if (selected.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "해당 후보 그룹을 찾을 수 없습니다: " + candidateGroupId);
        }

        selected.forEach(a -> {
            a.setStatus(ActionStatus.ACTIVE);
            a.setNextCheckinDue(calculateInitialCheckinDue(goal));
        });

        calendarScheduleService.discardCandidateSchedules(goalId);
        actionRepository.findByGoalIdAndStatusOrderByCandidateGroupIdAscSequenceOrderAsc(goalId, ActionStatus.CANDIDATE)
                .stream()
                .filter(a -> !candidateGroupId.equals(a.getCandidateGroupId()))
                .forEach(actionRepository::delete);

        goal.setStatus(com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus.GOAL_ACTIVE);

        calendarScheduleService.confirmGoal(goalId);
        log.info("액션 후보 선택 완료 (groupId={}): {}", candidateGroupId, goal.getTitle());
        return selected.stream().map(ActionResponse::from).collect(Collectors.toList());
    }

    @Transactional
    public void updateAction(Long actionId, Long userId, ActionUpdateRequest request) {
        Action action = actionRepository.findById(actionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "액션을 찾을 수 없어요"));

        if (!action.getUser().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인의 액션만 수정할 수 있어요");
        }

        if (request.getTitle() != null && !request.getTitle().isBlank()) {
            action.setTitle(request.getTitle());
        }
        if (request.getDescription() != null) {
            action.setDescription(request.getDescription());
        }
        if (request.getVerificationGuide() != null) {
            action.setVerificationGuide(request.getVerificationGuide());
        }

        actionRepository.save(action);
        calendarScheduleService.refreshAction(actionId);
    }

    private List<ActionCandidateGroupResponse> parseAndSaveCandidates(String aiRaw, Goal goal) {
        try {
            String cleaned = cleanAiJson(aiRaw);
            JsonNode root = objectMapper.readTree(cleaned);
            JsonNode sets = root.path("candidateSets");

            if (sets.isMissingNode() || !sets.isArray() || sets.isEmpty()) {
                log.warn("파싱된 후보가 없거나 형식이 잘못됨. 기본 후보 생성.");
                return createFallbackCandidates(goal);
            }

            long baseGroupId = System.currentTimeMillis();
            List<ActionCandidateGroupResponse> result = new ArrayList<>();

            for (JsonNode setNode : sets) {
                int setIndex = setNode.path("setIndex").asInt(1);
                String theme = setNode.path("theme").asText("코스 " + setIndex);
                String description = setNode.path("description").asText("");
                long groupId = baseGroupId + setIndex;

                List<Action> savedActions = new ArrayList<>();
                for (JsonNode actionNode : setNode.path("actions")) {
                    Action action = buildCandidateActionFromNode(actionNode, goal, groupId);
                    savedActions.add(actionRepository.save(action));
                    calendarScheduleService.captureSuggestions(action, actionNode);
                }

                result.add(ActionCandidateGroupResponse.builder()
                        .candidateGroupId(groupId)
                        .setIndex(setIndex)
                        .theme(theme)
                        .description(description)
                        .actions(savedActions.stream().map(ActionResponse::from).collect(Collectors.toList()))
                        .build());
            }

            return result;

        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            log.error("후보 액션 파싱 실패 (응답 잘림): {}. Fallback 실행.", e.getMessage());
            return createFallbackCandidates(goal);
        }
    }

    private String cleanAiJson(String aiRaw) {
        if (aiRaw == null || aiRaw.isBlank()) return "{}";

        String cleaned = aiRaw.replaceAll("(?s)^.*?```json", "")
                .replaceAll("(?s)^.*?```", "")
                .replaceAll("```.*?$", "")
                .trim();

        // 괄호 밸런싱 (응답 잘림 복구 로직)
        int openBraces = countChar(cleaned, '{');
        int closeBraces = countChar(cleaned, '}');
        int openBrackets = countChar(cleaned, '[');
        int closeBrackets = countChar(cleaned, ']');

        StringBuilder sb = new StringBuilder(cleaned);
        while (openBrackets > closeBrackets) { sb.append("]"); closeBrackets++; }
        while (openBraces > closeBraces) { sb.append("}"); closeBraces++; }

        String result = sb.toString();
        // Trailing Comma 제거
        return result.replaceAll(",\\s*]", "]").replaceAll(",\\s*}", "}");
    }

    private int countChar(String str, char c) {
        int count = 0;
        for (int i = 0; i < str.length(); i++) {
            if (str.charAt(i) == c) count++;
        }
        return count;
    }

    private List<ActionCandidateGroupResponse> createFallbackCandidates(Goal goal) {
        calendarScheduleService.rejectAutomaticFallback(goal.getUser().getId());
        long groupId = System.currentTimeMillis();
        Action fallback = buildDefaultExecutionAction(goal);
        fallback.setStatus(ActionStatus.CANDIDATE);
        fallback.setCandidateGroupId(groupId);
        actionRepository.save(fallback);

        return List.of(ActionCandidateGroupResponse.builder()
                .candidateGroupId(groupId)
                .setIndex(1)
                .theme("기본 추천 코스")
                .description("AI 응답 지연으로 생성된 기본 가이드입니다.")
                .actions(List.of(ActionResponse.from(fallback)))
                .build());
    }

    private Action buildCandidateActionFromNode(JsonNode actionNode, Goal goal, long groupId) {
        ActionKind kind = parseActionKind(actionNode.path("kind").asText("EXECUTION"));
        return Action.builder()
                .goal(goal)
                .user(goal.getUser())
                .title(actionNode.path("title").asText("오늘 실천하기"))
                .description(actionNode.path("description").asText(""))
                .verificationGuide(actionNode.path("verificationGuide").asText("완료 후 체크인"))
                .verificationMethod(parseVerificationMethod(actionNode.path("verificationMethod").asText(null), kind))
                .recurrenceRule(DAILY_RULE)
                .difficultyLevel(actionNode.path("difficultyLevel").asInt(2))
                .kind(kind)
                .sequenceOrder(actionNode.path("sequenceOrder").asInt(0))
                .milestoneName(actionNode.path("milestoneName").asText(null))
                .rationale(actionNode.path("rationale").asText(null))
                .status(ActionStatus.CANDIDATE)
                .candidateGroupId(groupId)
                .build();
    }

    public List<ActionCandidateGroupResponse> getCandidates(Long goalId) {
        List<Action> candidates = actionRepository
                .findByGoalIdAndStatusOrderByCandidateGroupIdAscSequenceOrderAsc(goalId, ActionStatus.CANDIDATE);

        AtomicInteger counter = new AtomicInteger(1);
        Long eventId = candidates.isEmpty() ? null : goalDesignBrain.eventIdOf(goalId);
        return candidates.stream()
                .collect(Collectors.groupingBy(Action::getCandidateGroupId, LinkedHashMap::new, Collectors.toList()))
                .entrySet().stream()
                .map(entry -> ActionCandidateGroupResponse.builder()
                        .candidateGroupId(entry.getKey())
                        .setIndex(counter.getAndIncrement())
                        .theme("후보 코스")
                        .description("")
                        .actions(entry.getValue().stream().map(ActionResponse::from).collect(Collectors.toList()))
                        .eventId(eventId)
                        .build())
                .collect(Collectors.toList());
    }

    public List<ActionResponse> getTodayActions(Long userId) {
        LocalDateTime deadline = LocalDateTime.now().plusDays(1).withHour(23).withMinute(59);
        List<Action> actions = actionRepository.findTodayActions(userId, deadline);

        return actions.stream()
                .map(ActionResponse::from)
                .collect(Collectors.toList());
    }

    public List<ActionResponse> getActionsByGoal(Long goalId) {
        return actionRepository.findByGoalIdAndStatus(goalId, ActionStatus.ACTIVE).stream()
                .map(ActionResponse::from)
                .collect(Collectors.toList());
    }

    @Transactional
    public ActionDetailResponse getActionDetail(Long actionId, Long userId) {
        Action action = actionRepository.findById(actionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "액션을 찾을 수 없어요"));

        if (!action.getUser().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "접근 권한이 없어요");
        }

        dailyCheckinTaskService.createTodayTasksForUser(userId);
        LocalDate todayKst = LocalDate.now(ZoneId.of("Asia/Seoul"));

        boolean isDoneToday = checkInRepository
                .findByActionIdAndUserIdAndCheckinDate(actionId, userId, todayKst)
                .isPresent();

        // 체크인은 할 일(task) 단위다 — 오늘 이 액션에 남은 할 일을 찾아 앱이 그 ID 로 체크인하게 한다
        Long todayTaskId = dailyCheckinTaskRepository
                .findAllByActionIdAndUserIdAndTaskDate(actionId, userId, todayKst)
                .stream()
                .filter(t -> !t.isCompleted())
                .map(t -> t.getId())
                .findFirst()
                .orElse(null);

        List<CheckInHistoryResponse> history = checkInRepository
                .findByActionIdOrderByCheckinDateDesc(actionId)
                .stream()
                .map(CheckInHistoryResponse::from)
                .collect(Collectors.toList());

        return ActionDetailResponse.builder()
                .actionId(action.getId())
                .goalId(action.getGoal().getId())
                .goalTitle(action.getGoal().getTitle())
                .title(action.getTitle())
                .description(action.getDescription())
                .verificationGuide(action.getVerificationGuide())
                .kind(action.getKind() == null ? null : action.getKind().name())
                .verificationMethod(action.getVerificationMethod())
                .recurrenceRule(action.getRecurrenceRule())
                .difficultyLevel(action.getDifficultyLevel())
                .status(action.getStatus().name())
                .currentStreak(action.getCurrentStreak())
                .successfulCheckins(action.getSuccessfulCheckins())
                .totalCheckins(action.getTotalCheckins())
                .completionRate(action.getCompletionRate())
                .nextCheckinDue(action.getNextCheckinDue())
                .isDoneToday(isDoneToday)
                .todayTaskId(todayTaskId)
                .sequenceOrder(action.getSequenceOrder())
                .milestoneName(action.getMilestoneName())
                .rationale(action.getRationale())
                .checkInHistory(history)
                .build();
    }

    @Transactional
    public List<ActionResponse> createCustomActions(Long goalId, CustomActionsRequest request) {
        Goal goal = getGoal(goalId);
        List<ActionResponse> result = new ArrayList<>();
        int order = 0;
        if (request.getActions() != null) {
            for (CustomActionsRequest.ActionItem item : request.getActions()) {
                ActionKind kind = parseActionKind(item.getKind());
                String verificationMethod = item.getVerificationMethod() != null
                        ? item.getVerificationMethod()
                        : parseVerificationMethod(null, kind);
                Action action = Action.builder()
                        .goal(goal)
                        .user(goal.getUser())
                        .title(item.getTitle() == null ? "오늘 실천하기" : item.getTitle())
                        .description(item.getDescription() == null ? "" : item.getDescription())
                        .verificationGuide(item.getVerificationGuide() == null ? "완료 후 체크인" : item.getVerificationGuide())
                        .verificationMethod(verificationMethod)
                        .milestoneName(item.getMilestoneName())
                        .recurrenceRule(item.getRecurrenceRule() == null ? DAILY_RULE : item.getRecurrenceRule())
                        .difficultyLevel(item.getDifficultyLevel() == null ? 2 : item.getDifficultyLevel())
                        .kind(kind)
                        .sequenceOrder(order++)
                        .nextCheckinDue(calculateInitialCheckinDue(goal))
                        .build();
                result.add(ActionResponse.from(actionRepository.save(action)));
            }
        }
        if (!result.isEmpty()) {
            notificationCommandService.notify(
                    goal.getUser(),
                    com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType.COURSE_DESIGNED,
                    "코스 설계 완료",
                    "'" + goal.getTitle() + "'에 행동 " + result.size() + "개로 코스를 짰어요.",
                    "/goal/" + goal.getId()
            );
        }
        return result;
    }

    public ActionClassifyResponse classifyActions(ActionClassifyRequest request) {
        List<String> titles = request.getTitles() == null ? new ArrayList<>() : request.getTitles();
        List<ActionClassifyResponse.Item> items = new ArrayList<>();

        JsonNode aiItems = null;
        try {
            String joined = String.join("\n", titles);
            String raw = aiService.classifyActions(request.getGoalTitle(), joined, null);
            String cleaned = raw.replaceAll("(?s)```json\\s*", "").replaceAll("```", "").trim();
            aiItems = objectMapper.readTree(cleaned).path("items");
        } catch (Exception e) {
            log.warn("행동 분류 실패, 기본값(EXECUTION) 사용: {}", e.getMessage());
        }

        for (int i = 0; i < titles.size(); i++) {
            String title = titles.get(i);
            JsonNode n = (aiItems != null && aiItems.isArray() && i < aiItems.size()) ? aiItems.get(i) : null;
            ActionKind kind = n != null ? parseActionKind(n.path("kind").asText("EXECUTION")) : ActionKind.EXECUTION;
            String vm = n != null && !n.path("verificationMethod").asText("").isBlank()
                    ? n.path("verificationMethod").asText()
                    : (kind == ActionKind.MEASUREMENT ? "NUMERIC_ONLY" : "CHECK_ONLY");
            String guide = n != null ? n.path("verificationGuide").asText("") : "";
            String milestone = n != null ? n.path("milestoneName").asText("") : "";
            items.add(ActionClassifyResponse.Item.builder()
                    .title(title)
                    .kind(kind.name())
                    .verificationMethod(vm)
                    .verificationGuide(guide.isBlank()
                            ? (kind == ActionKind.MEASUREMENT ? "수치를 입력해 인증" : "완료 후 체크인")
                            : guide)
                    .milestoneName(kind == ActionKind.MEASUREMENT ? (milestone.isBlank() ? title : milestone) : "")
                    .build());
        }
        return ActionClassifyResponse.builder().items(items).build();
    }

    private Goal getGoal(Long goalId) {
        return goalRepository.findById(goalId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "목표를 찾을 수 없습니다."));
    }

    private String serializeTypeSpecificData(Goal goal) {
        try {
            return objectMapper.writeValueAsString(goal.getTypeSpecificData());
        } catch (JsonProcessingException e) {
            return "{}";
        }
    }

    private List<Action> parseAndSaveActions(String aiRaw, Goal goal) {
        try {
            String cleaned = cleanAiJson(aiRaw);
            JsonNode root = objectMapper.readTree(cleaned);

            List<Action> saved = new ArrayList<>();
            boolean hasMeasurement = false;

            for (JsonNode actionNode : root.path("actions")) {
                Action action = buildActionFromAiNode(actionNode, goal);
                if (action.getKind() == ActionKind.MEASUREMENT) {
                    hasMeasurement = true;
                }
                saved.add(actionRepository.save(action));
                calendarScheduleService.captureSuggestions(action, actionNode);
            }

            if (!hasMeasurement) {
                saved.add(actionRepository.save(buildDefaultMeasurementAction(goal)));
            }

            return saved;
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            log.error("액션 파싱 실패, Fallback 생성: {}", e.getMessage());
            return createFallbackActions(goal);
        }
    }

    private Action buildActionFromAiNode(JsonNode actionNode, Goal goal) {
        ActionKind kind = parseActionKind(actionNode.path("kind").asText("EXECUTION"));
        return Action.builder()
                .goal(goal)
                .user(goal.getUser())
                .title(actionNode.path("title").asText("오늘 실천하기"))
                .description(actionNode.path("description").asText(""))
                .verificationGuide(actionNode.path("verificationGuide").asText("완료 후 체크인"))
                .verificationMethod(parseVerificationMethod(actionNode.path("verificationMethod").asText(null), kind))
                .recurrenceRule(DAILY_RULE)
                .difficultyLevel(actionNode.path("difficultyLevel").asInt(2))
                .kind(kind)
                .sequenceOrder(actionNode.path("sequenceOrder").asInt(0))
                .milestoneName(actionNode.path("milestoneName").asText(null))
                .rationale(actionNode.path("rationale").asText(null))
                .nextCheckinDue(calculateInitialCheckinDue(goal))
                .build();
    }

    private ActionKind parseActionKind(String kindStr) {
        try {
            return ActionKind.valueOf(kindStr);
        } catch (Exception e) {
            return ActionKind.EXECUTION;
        }
    }

    private String parseVerificationMethod(String method, ActionKind kind) {
        if (method != null && !method.isBlank()) return method;
        return defaultVerificationMethod(kind);
    }

    private String defaultVerificationMethod(ActionKind kind) {
        return kind == ActionKind.MEASUREMENT ? DEFAULT_MEASUREMENT_VERIFICATION : DEFAULT_EXECUTION_VERIFICATION;
    }

    private List<Action> createFallbackActions(Goal goal) {
        calendarScheduleService.rejectAutomaticFallback(goal.getUser().getId());
        List<Action> actions = new ArrayList<>();
        actions.add(actionRepository.save(buildDefaultExecutionAction(goal)));
        actions.add(actionRepository.save(buildDefaultMeasurementAction(goal)));
        return actions;
    }

    private Action buildDefaultExecutionAction(Goal goal) {
        return Action.builder()
                .goal(goal)
                .user(goal.getUser())
                .title(goal.getTitle() + " 실천하기")
                .description("오늘의 목표를 위해 작은 걸음부터 시작하세요.")
                .verificationGuide("실천 후 버튼을 눌러주세요.")
                .verificationMethod(DEFAULT_EXECUTION_VERIFICATION)
                .recurrenceRule(DAILY_RULE)
                .difficultyLevel(2)
                .kind(ActionKind.EXECUTION)
                .nextCheckinDue(calculateInitialCheckinDue(goal))
                .build();
    }

    private Action buildDefaultMeasurementAction(Goal goal) {
        return Action.builder()
                .goal(goal)
                .user(goal.getUser())
                .title("수치 기록하기")
                .description("오늘의 변화를 숫자로 기록하세요.")
                .verificationGuide("수치를 입력해주세요.")
                .verificationMethod(DEFAULT_MEASUREMENT_VERIFICATION)
                .recurrenceRule(DAILY_RULE)
                .difficultyLevel(1)
                .kind(ActionKind.MEASUREMENT)
                .nextCheckinDue(calculateInitialCheckinDue(goal))
                .build();
    }

    private LocalDateTime calculateInitialCheckinDue(Goal goal) {
        return LocalDate.now().atTime(23, 59, 0);
    }
}
