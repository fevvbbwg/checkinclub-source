package com.checkinclub.checkinclub_back.domain.personal.goal.service;

import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionKind;
import com.checkinclub.checkinclub_back.domain.personal.aiDesign.service.AIDesignHistoryService;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.TodayTaskDto;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.CheckInFeedResponse;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.GoalDayTaskItemDto;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.GoalHeatmapDayDto;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.request.GoalCreateRequest;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.request.GoalValidationRequest;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.response.*;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.port.CrewBrief;
import com.checkinclub.checkinclub_back.domain.port.CrewDirectory;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalType;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.personal.userContext.dto.request.UserContextRequest;
import com.checkinclub.checkinclub_back.domain.personal.userContext.service.UserContextService;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import com.checkinclub.checkinclub_back.domain.port.LlmPort;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.response.ActionResponse;
import com.checkinclub.checkinclub_back.domain.personal.action.service.ActionService;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarScheduleService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
@Slf4j
public class GoalService {

    private final GoalRepository goalRepository;
    private final UserRepository userRepository;
    private final LlmPort aiService;
    private final UserContextService userContextService;
    private final AIDesignHistoryService aiDesignHistoryService;
    private final DailyCheckinTaskRepository dailyCheckinTaskRepository;
    private final CheckInRepository checkInRepository;
    private final ActionService actionService;
    private final CalendarScheduleService calendarScheduleService;
    private final CrewDirectory crewDirectory;
    private final com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService notificationCommandService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Transactional
    public GoalResponse createGoal(Long userId, GoalCreateRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        validateGoalPeriod(request.getStartDate(), request.getTargetDate());

        if (request.getLifestyle() != null) {
            UserContextRequest contextRequest = new UserContextRequest();
            contextRequest.setLifestyle(request.getLifestyle());
            contextRequest.setAvailableTime(request.getAvailableTime());
            contextRequest.setHardTime(request.getHardTime());
            contextRequest.setExperienceLevel(request.getExperienceLevel());
            contextRequest.setPastAttempt(request.getPastAttempt());
            contextRequest.setMotivation(request.getMotivation());
            contextRequest.setExtraNote(request.getExtraNote());
            userContextService.saveOrUpdate(userId, contextRequest);
        }

        String contextSummary = userContextService.getPromptSummary(userId);
        String fullContext = contextSummary;
        if (request.getUserContext() != null && !request.getUserContext().isBlank()) {
            fullContext += "\n추가 입력: " + request.getUserContext();
        }

        String aiRaw = aiService.analyzeGoalType(request.getTitle(), fullContext);

        GoalType goalType = GoalType.TYPE_D;
        String raceCourse = request.getTitle() + " 그랑프리";
        Map<String, Object> typeSpecificData = Map.of(
                "target_days", 30,
                "success_days", 0,
                "current_streak", 0
        );

        try {
            String cleaned = aiRaw
                    .replaceAll("(?s)```json\\s*", "")
                    .replaceAll("```", "")
                    .trim();

            JsonNode node = objectMapper.readTree(cleaned);
            goalType = GoalType.valueOf(node.path("goalType").asText("TYPE_D"));
            raceCourse = node.path("raceCourse").asText(raceCourse);

            JsonNode dataNode = node.path("typeSpecificData");
            if (!dataNode.isMissingNode()) {
                typeSpecificData = objectMapper.convertValue(dataNode, Map.class);
            }

            log.info("AI 감독관 분석 완료 -> {} -> {}", request.getTitle(), goalType);
        } catch (Exception e) {
            log.warn("AI 감독관 타입 분석 파싱 실패, 기본값 TYPE_D 적용: {}", e.getMessage());
        }

        LocalDate goalStart = request.getStartDate() != null
                ? request.getStartDate()
                : LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
        LocalDate goalTarget = request.getTargetDate() != null
                ? request.getTargetDate()
                : goalStart.plusDays(30);

        Goal savedGoal = goalRepository.save(
                Goal.builder()
                        .user(user)
                        .goalType(goalType)
                        .title(request.getTitle())
                        .description(request.getDescription())
                        .category(request.getCategory())
                        .raceCourse(raceCourse)
                        .typeSpecificData(typeSpecificData)
                        .isAiGenerated(true)
                        .startDate(goalStart)
                        .targetDate(goalTarget)
                        .build()
        );

        Map<String, Object> aiOutputMap = new HashMap<>();
        aiOutputMap.put("goalType", goalType.name());
        aiOutputMap.put("raceCourse", raceCourse);
        aiOutputMap.put("typeSpecificData", typeSpecificData);

        aiDesignHistoryService.saveHistory(
                user,
                savedGoal,
                "INITIAL",
                aiOutputMap,
                "사용자 목표 기반 최초 코스 설계",
                null
        );

        log.info("사용자 목표 생성 완료 -> {} -> {}", savedGoal.getTitle(), savedGoal.getGoalType());

        notificationCommandService.notify(
                user,
                com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType.GOAL_CREATED,
                "새 목표 등록",
                "'" + savedGoal.getTitle() + "' 레이스를 시작했어요!",
                "/goal/" + savedGoal.getId()
        );

        return toGoalResponse(savedGoal);
    }

    // 내 목표 카테고리 목록 (중복 제거)
    public List<String> getMyCategories(Long userId) {
        return goalRepository.findDistinctCategoriesByUserId(userId);
    }

    // 목표를 SMART 5원칙으로 검증하고, 미달이면 정량화된 구체 목표를 제안
    public GoalValidationResponse validateAndRefineGoal(Long userId, GoalValidationRequest request) {
        String contextSummary = userContextService.getPromptSummary(userId);
        String fullContext = contextSummary;
        if (request.getUserContext() != null && !request.getUserContext().isBlank()) {
            fullContext += "\n추가 입력: " + request.getUserContext();
        }

        try {
            String aiRaw = aiService.validateAndRefineGoal(
                    request.getTitle(),
                    fullContext,
                    request.getStartDate() != null ? request.getStartDate().toString() : null,
                    request.getTargetDate() != null ? request.getTargetDate().toString() : null
            );
            log.info("목표 검증 원본 응답: {}", aiRaw);

            String cleaned = aiRaw
                    .replaceAll("(?s)```json\\s*", "")
                    .replaceAll("```", "")
                    .trim();

            JsonNode node = objectMapper.readTree(cleaned);

            List<PrincipleCheck> checks = new ArrayList<>();
            for (JsonNode c : node.path("principleChecks")) {
                checks.add(PrincipleCheck.builder()
                        .key(c.path("key").asText(""))
                        .label(c.path("label").asText(""))
                        .passed(c.path("passed").asBoolean(false))
                        .reason(c.path("reason").asText(""))
                        .build());
            }

            RefinedGoalDto refined = null;
            JsonNode r = node.path("refinedGoal");
            if (!r.isMissingNode() && r.hasNonNull("title")) {
                refined = RefinedGoalDto.builder()
                        .title(r.path("title").asText(""))
                        .metric(r.path("metric").asText(""))
                        .unit(r.path("unit").asText(""))
                        .targetValue(r.path("targetValue").isNumber() ? r.path("targetValue").asDouble() : null)
                        .currentValue(r.path("currentValue").isNumber() ? r.path("currentValue").asDouble() : null)
                        .durationDays(r.path("durationDays").isNumber() ? r.path("durationDays").asInt() : null)
                        .rationale(r.path("rationale").asText(""))
                        .build();
            }

            boolean valid = node.path("isValid").asBoolean(false);
            int score = node.path("score").isNumber() ? node.path("score").asInt() : (valid ? 90 : 50);

            return GoalValidationResponse.builder()
                    .isValid(valid)
                    .score(score)
                    .principleChecks(checks)
                    .refinedGoal(refined)
                    .clarifyingQuestion(node.path("clarifyingQuestion").asText(""))
                    .build();

        } catch (Exception e) {
            log.warn("목표 검증 파싱 실패, 안전 기본값 반환: {}", e.getMessage());
            return GoalValidationResponse.builder()
                    .isValid(false)
                    .score(50)
                    .principleChecks(new ArrayList<>())
                    .refinedGoal(RefinedGoalDto.builder()
                            .title(request.getTitle())
                            .rationale("AI 분석에 실패해 원본 목표를 그대로 사용해요. 숫자와 기한을 직접 넣어 구체화해 주세요.")
                            .build())
                    .clarifyingQuestion("이 목표를 숫자로 측정한다면 어떤 단위와 목표치인가요?")
                    .build();
        }
    }

    @Transactional
    public GoalResponse createCrewGoal(Long userId, Long crewId, UserContextRequest surveyReq) {
        CrewBrief crew = crewDirectory.findCrew(crewId)
                .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_REQUEST, "존재하지 않는 크루입니다."));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        GoalType goalType = GoalType.TYPE_A;
        String raceCourse = crew.name() + " 코스";
        Map<String, Object> typeSpecificData = new HashMap<>();
        typeSpecificData.put("target_days", 30);
        typeSpecificData.put("success_days", 0);
        typeSpecificData.put("current_streak", 0);

        if (surveyReq != null && surveyReq.getLifestyle() != null) {
            userContextService.saveOrUpdate(userId, surveyReq);
            String contextSummary = userContextService.getPromptSummary(userId);
            String fullPrompt = "크루 공동 목표: [" + crew.crewGoal() + "]\n내 라이프스타일 맥락:\n" + contextSummary;
            String aiRaw = aiService.analyzeGoalType(crew.crewGoal(), fullPrompt);

            try {
                String cleaned = aiRaw.replaceAll("(?s)```json\\s*", "").replaceAll("```", "").trim();
                JsonNode node = objectMapper.readTree(cleaned);
                goalType = GoalType.valueOf(node.path("goalType").asText("TYPE_A"));
                raceCourse = node.path("raceCourse").asText(raceCourse);
                JsonNode dataNode = node.path("typeSpecificData");
                if (!dataNode.isMissingNode()) {
                    typeSpecificData = objectMapper.convertValue(dataNode, Map.class);
                }
            } catch (Exception e) {
                log.warn("AI 프롬프트 파싱 실패 기본적용: {}", e.getMessage());
            }
        }

        LocalDate fallbackStartDate = crew.startDate() != null ? crew.startDate() : LocalDate.now();
        LocalDate fallbackEndDate = crew.endDate() != null ? crew.endDate() : LocalDate.now().plusDays(30);

        Goal savedGoal = goalRepository.save(
                Goal.builder()
                        .user(user)
                        .crewId(crew.id())
                        .goalType(goalType)
                        .title(crew.crewGoal() != null && !crew.crewGoal().isBlank()
                                ? crew.crewGoal()
                                : crew.name())
                        .description(crew.crewGoal() + " 달성을 위해 코치가 짜준 설계")
                        .raceCourse(raceCourse)
                        .typeSpecificData(typeSpecificData)
                        .isAiGenerated(true)
                        .startDate(fallbackStartDate)
                        .targetDate(fallbackEndDate)
                        .build()
        );

        Map<String, Object> aiOutputMap = new HashMap<>();
        aiOutputMap.put("goalType", goalType.name());
        aiOutputMap.put("raceCourse", raceCourse);
        aiOutputMap.put("typeSpecificData", typeSpecificData);

        aiDesignHistoryService.saveHistory(
                user, savedGoal, "INITIAL", aiOutputMap, "크루 공동 목표 기반 최초 코스 설계", null
        );

        log.info("크루 매핑 목표 생성 완료 -> {} -> {}", savedGoal.getTitle(), savedGoal.getGoalType());

        return toGoalResponse(savedGoal);
    }

    @Transactional
    public GoalResponse updateGoal(Long goalId, GoalCreateRequest request) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND));

        if (request.getTitle() != null) {
            goal.setTitle(request.getTitle());
        }
        if (request.getDescription() != null) {
            goal.setDescription(request.getDescription());
        }
        if (request.getStartDate() != null) {
            goal.setStartDate(request.getStartDate());
        }
        if (request.getTargetDate() != null) {
            goal.setTargetDate(request.getTargetDate());
        }

        validateGoalPeriod(goal.getStartDate(), goal.getTargetDate());

        return toGoalResponse(goal);
    }

    @Transactional
    public void deleteGoal(Long goalId) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND));
        goal.softDelete();
        calendarScheduleService.cancelGoal(goalId);
    }

    public List<GoalResponse> getMyGoals(Long userId, boolean includeCompleted) {
        List<Goal> goals = includeCompleted
                ? goalRepository.findByUserIdAndStatusIn(userId,
                        List.of(GoalStatus.GOAL_ACTIVE, GoalStatus.COMPLETED, GoalStatus.PAUSED))
                : goalRepository.findByUserIdAndStatus(userId, GoalStatus.GOAL_ACTIVE);
        return goals.stream()
                .map(this::toGoalResponse)
                .collect(Collectors.toList());
    }

    public List<GoalResponse> getArchivedGoals(Long userId) {
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
        return goalRepository.findArchivedByUserId(userId, today).stream()
                .map(this::toGoalResponse)
                .collect(Collectors.toList());
    }

    public Goal findById(Long goalId) {
        return goalRepository.findById(goalId)
                .orElseThrow(() -> new RuntimeException("목표를 찾을 수 없어요"));
    }

    public List<GoalResponse> getUserGoals(Long userId) {
        return goalRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(goal -> goal.getStatus() != GoalStatus.DELETED)
                .map(this::toGoalResponse)
                .collect(Collectors.toList());
    }

    public GoalResponse getGoalById(Long goalId) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND));

        if (goal.getStatus() == GoalStatus.DELETED) {
            throw new BusinessException(ErrorCode.GOAL_NOT_FOUND);
        }

        return toGoalResponse(goal);
    }

    @Transactional
    public GoalResponse getMyGoalInCrew(Long userId, Long crewId) {
        Goal goal = getOrCreateGoal(userId, crewId);
        return toGoalResponse(goal);
    }

    private Goal getOrCreateGoal(Long userId, Long crewId) {
        return goalRepository.findByUserIdAndWorkspaceId(userId, crewId)
                .orElseGet(() -> {
                    log.info("크루 멤버의 목표가 존재하지 않아 자동 생성합니다. (UserId: {}, CrewId: {})", userId, crewId);
                    CrewBrief crew = crewDirectory.findCrew(crewId)
                            .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_REQUEST, "존재하지 않는 크루입니다."));

                    User user = userRepository.findById(userId)
                            .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

                    Goal newGoal = Goal.builder()
                            .user(user)
                            .crewId(crew.id())
                            .title(crew.name() + " 레이스")
                            .description(crew.description())
                            .goalType(GoalType.TYPE_A)
                            .status(GoalStatus.GOAL_READY)
                            .startDate(LocalDate.now())
                            .targetDate(LocalDate.now().plusDays(30))
                            .build();

                    return goalRepository.save(newGoal);
                });
    }

    @Transactional
    public GoalResponse startGoal(Long goalId) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND));
        goal.setStatus(GoalStatus.GOAL_ACTIVE);
        calendarScheduleService.confirmGoal(goalId);
        return toGoalResponse(goal);
    }

    @Transactional
    public void pauseGoal(Long goalId) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND));
        goal.setStatus(GoalStatus.PAUSED);
        calendarScheduleService.cancelGoal(goalId);
    }

    @Transactional
    public GoalResponse completeGoal(Long goalId) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND));
        goal.setCompletionRate(BigDecimal.valueOf(100));
        goal.markCompleted();
        calendarScheduleService.cancelGoal(goalId);
        return toGoalResponse(goal);
    }

    /** 목표에 달린 크루 요약. 크루 목표가 아니거나 크루가 사라졌으면 null */
    private CrewBrief crewOf(Goal goal) {
        return goal.getCrewId() == null ? null : crewDirectory.findCrew(goal.getCrewId()).orElse(null);
    }

    public GoalResponse toGoalResponse(Goal goal) {
        List<ActionResponse> actions = actionService.getActionsByGoal(goal.getId());
        CrewBrief crew = crewOf(goal);

        return GoalResponse.builder()
                .goalId(goal.getId())
                .userId(goal.getUser().getId())
                .crewId(goal.getCrewId())
                .crewName(crew != null ? crew.name() : null)
                .goalType(goal.getGoalType())
                .title(goal.getTitle())
                .description(goal.getDescription())
                .category(goal.getCategory())
                .raceCourse(goal.getRaceCourse())
                .status(goal.getStatus())
                .isAiGenerated(goal.getIsAiGenerated())
                .completionRate(goal.getCompletionRate())
                .actionCompletionRate(goal.getActionCompletionRate())
                .outcomeProgressRate(goal.getOutcomeProgressRate())
                .medalType(goal.getMedalType())
                .checkInRate(goal.getCheckInRate())
                .isEvaluated(goal.getIsEvaluated())
                .completedAt(goal.getCompletedAt())
                .typeSpecificData(goal.getTypeSpecificData())
                .startDate(goal.getStartDate())
                .targetDate(goal.getTargetDate())
                .createdAt(goal.getCreatedAt())
                .daysRemaining(goal.getDaysRemaining())
                .progressMessage(goal.getProgressMessage())
                .dDayLabel(GoalResponse.buildDDayLabel(goal))
                .actions(actions)
                .build();
    }

    @Transactional
    public List<ActionResponse> designCrewActionCourse(Long goalId, Long userId, UserContextRequest survey) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND));

        if (!goal.getUser().getId().equals(userId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }

        if (survey != null) {
            userContextService.saveOrUpdate(userId, survey);
        }

        CrewBrief crew = crewOf(goal);
        if (crew == null) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST, "크루와 연계된 목표가 아닙니다.");
        }

        String contextSummary = userContextService.getPromptSummary(userId);
        String fullPrompt = "크루 공동 목표: [" + crew.crewGoal() + "]\n내 라이프스타일 맥락:\n" + contextSummary;
        String aiRaw = aiService.analyzeGoalType(crew.crewGoal(), fullPrompt);

        try {
            String cleaned = aiRaw.replaceAll("(?s)```json\\s*", "").replaceAll("```", "").trim();
            JsonNode node = objectMapper.readTree(cleaned);
            goal.setGoalType(GoalType.valueOf(node.path("goalType").asText("TYPE_A")));
            goal.setRaceCourse(node.path("raceCourse").asText(crew.name() + " 코스"));
            JsonNode dataNode = node.path("typeSpecificData");
            if (!dataNode.isMissingNode()) {
                goal.setTypeSpecificData(objectMapper.convertValue(dataNode, Map.class));
            }
        } catch (Exception e) {
            log.warn("AI 재설계 파싱 실패: {}", e.getMessage());
        }

        goal.setStatus(GoalStatus.GOAL_ACTIVE);

        return actionService.generateActions(goalId, true);
    }

    @Transactional
    public List<ActionResponse> designCrewActionCourseByCrewId(Long crewId, Long userId, UserContextRequest survey) {
        Goal goal = getOrCreateGoal(userId, crewId);
        return designCrewActionCourse(goal.getId(), userId, survey);
    }

    public GoalCheckinsResponse getGoalCheckins(Long goalId, Long userId) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new RuntimeException("목표를 찾을 수 없어요"));

        validateGoalOwner(goal, userId);

        List<DailyCheckinTask> todayTasks =
                dailyCheckinTaskRepository.findByGoalIdAndUserIdAndTaskDateOrderByCreatedAtAsc(
                        goalId, userId, LocalDate.now()
                );

        List<CheckIn> recentCheckins =
                checkInRepository.findTop10ByUserIdAndAction_Goal_IdOrderByCreatedAtDesc(userId, goalId);

        int todayCompletedCount = (int) todayTasks.stream()
                .filter(task -> task.getStatus() == ActionTaskStatusType.COMPLETED)
                .count();

        return GoalCheckinsResponse.builder()
                .goalId(goal.getId())
                .goalTitle(goal.getTitle())
                .goalType(goal.getGoalType().name())
                .completionRate(goal.getCompletionRate() != null ? goal.getCompletionRate().intValue() : 0)
                .daysRemaining(goal.getDaysRemaining())
                .progressMessage(goal.getProgressMessage())
                .todayCompletedCount(todayCompletedCount)
                .todayTotalCount(todayTasks.size())
                .todayTasks(todayTasks.stream().map(TodayTaskDto::from).toList())
                .recentCheckins(recentCheckins.stream().map(CheckInFeedResponse::from).toList())
                .build();
    }

    public GoalFeedResponse getGoalFeed(Long goalId, Long userId, String filter) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new RuntimeException("목표를 찾을 수 없어요"));

        validateGoalOwner(goal, userId);

        List<CheckIn> checkIns;

        if (filter == null || filter.isBlank() || filter.equalsIgnoreCase("ALL")) {
            checkIns = checkInRepository.findByUserIdAndAction_Goal_IdOrderByCreatedAtDesc(userId, goalId);
        } else {
            ActionKind kind = ActionKind.valueOf(filter.toUpperCase());
            checkIns = checkInRepository.findByUserIdAndAction_Goal_IdAndAction_KindOrderByCreatedAtDesc(
                    userId, goalId, kind
            );
        }

        CrewBrief feedCrew = crewOf(goal);
        return GoalFeedResponse.builder()
                .goalId(goal.getId())
                .crewId(goal.getCrewId())
                .crewName(feedCrew != null ? feedCrew.name() : null)
                .goalTitle(goal.getTitle())
                .goalType(goal.getGoalType() != null ? goal.getGoalType().name() : null)
                .status(goal.getStatus() != null ? goal.getStatus().name() : null)
                .completionRate(goal.getCompletionRate() != null ? goal.getCompletionRate().intValue() : 0)
                .checkInRate(goal.getCheckInRate() != null ? goal.getCheckInRate().intValue() : 0)
                .startDate(goal.getStartDate())
                .targetDate(goal.getTargetDate())
                .daysRemaining(goal.getDaysRemaining())
                .progressMessage(goal.getProgressMessage())
                .totalFeedCount(checkIns.size())
                .currentStreak(extractCurrentStreak(goal))
                .feedItems(checkIns.stream().map(CheckInFeedResponse::from).toList())
                .build();
    }

    public GoalHeatmapResponse getGoalHeatmap(Long goalId, Long userId) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new RuntimeException("목표를 찾을 수 없어요"));

        validateGoalOwner(goal, userId);
        validateGoalPeriod(goal.getStartDate(), goal.getTargetDate());

        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
        LocalDate startDate = goal.getStartDate();
        LocalDate endDate = goal.getTargetDate();

        List<DailyCheckinTask> tasks = dailyCheckinTaskRepository
                .findByGoalIdAndUserIdAndTaskDateBetweenOrderByTaskDateAsc(
                        goalId, userId, startDate, endDate
                );

        Map<LocalDate, List<DailyCheckinTask>> grouped = tasks.stream()
                .collect(Collectors.groupingBy(DailyCheckinTask::getTaskDate));

        List<GoalHeatmapDayDto> days = new ArrayList<>();
        LocalDate cursor = startDate;
        int completedDays = 0;

        while (!cursor.isAfter(endDate)) {
            List<DailyCheckinTask> dayTasks = grouped.getOrDefault(cursor, List.of());

            int totalTaskCount = dayTasks.size();
            int completedTaskCount = (int) dayTasks.stream()
                    .filter(task -> task.getStatus() == ActionTaskStatusType.COMPLETED)
                    .count();

            int completionRate = totalTaskCount > 0
                    ? (int) Math.round((completedTaskCount * 100.0) / totalTaskCount)
                    : 0;

            boolean future = cursor.isAfter(today);
            String level = resolveHeatmapLevel(totalTaskCount, completedTaskCount, future);

            if (totalTaskCount > 0 && completionRate == 100) {
                completedDays++;
            }

            days.add(GoalHeatmapDayDto.builder()
                    .date(cursor)
                    .totalTaskCount(totalTaskCount)
                    .completedTaskCount(completedTaskCount)
                    .completionRate(completionRate)
                    .level(level)
                    .future(future)
                    .build());

            cursor = cursor.plusDays(1);
        }

        return GoalHeatmapResponse.builder()
                .goalId(goal.getId())
                .goalTitle(goal.getTitle())
                .startDate(startDate)
                .endDate(endDate)
                .totalDays(days.size())
                .completedDays(completedDays)
                .days(days)
                .build();
    }

    private void validateGoalOwner(Goal goal, Long userId) {
        if (!goal.getUser().getId().equals(userId)) {
            throw new RuntimeException("접근 권한이 없어요");
        }
    }

    private void validateGoalPeriod(LocalDate startDate, LocalDate targetDate) {
        if (startDate == null || targetDate == null) {
            throw new IllegalArgumentException("시작일과 마감일은 필수입니다.");
        }
        if (startDate.isAfter(targetDate)) {
            throw new IllegalArgumentException("시작일은 마감일보다 늦을 수 없습니다.");
        }
    }

    private Integer extractCurrentStreak(Goal goal) {
        Object value = goal.getTypeSpecificData() != null
                ? goal.getTypeSpecificData().get("current_streak")
                : null;

        if (value instanceof Number number) {
            return number.intValue();
        }

        try {
            return value != null ? Integer.parseInt(value.toString()) : 0;
        } catch (Exception e) {
            return 0;
        }
    }

    private String resolveHeatmapLevel(int totalTaskCount, int completedTaskCount, boolean future) {
        if (future) return "FUTURE";
        if (totalTaskCount <= 0) return "NONE";

        int rate = (int) Math.round((completedTaskCount * 100.0) / totalTaskCount);

        if (rate == 0) return "NONE";
        if (rate < 50) return "LOW";
        if (rate < 100) return "MID";
        return "HIGH";
    }

    @Transactional(readOnly = true)
    public GoalDayTasksResponse getGoalDayTasks(Long goalId, Long userId, LocalDate date) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new RuntimeException("목표를 찾을 수 없어요"));

        validateGoalOwner(goal, userId);

        List<DailyCheckinTask> tasks = dailyCheckinTaskRepository
                .findByGoalIdAndUserIdAndTaskDateOrderByCreatedAtAsc(goalId, userId, date);

        int completedTaskCount = (int) tasks.stream()
                .filter(task -> task.getStatus() == ActionTaskStatusType.COMPLETED)
                .count();

        int missedTaskCount = (int) tasks.stream()
                .filter(task -> task.getStatus() == ActionTaskStatusType.MISSED)
                .count();

        int pendingTaskCount = (int) tasks.stream()
                .filter(task -> task.getStatus() == ActionTaskStatusType.PENDING)
                .count();

        List<GoalDayTaskItemDto> taskDtos = tasks.stream()
                .map(task -> {
                    CheckIn checkIn = checkInRepository.findByTaskId(task.getId()).orElse(null);
                    return GoalDayTaskItemDto.from(task, checkIn);
                })
                .toList();

        return GoalDayTasksResponse.builder()
                .goalId(goal.getId())
                .goalTitle(goal.getTitle())
                .date(date)
                .totalTaskCount(tasks.size())
                .completedTaskCount(completedTaskCount)
                .missedTaskCount(missedTaskCount)
                .pendingTaskCount(pendingTaskCount)
                .tasks(taskDtos)
                .build();
    }
    @Transactional
    public void updateGoalProgress(Goal goal, CheckIn checkIn) {
        if (goal.getGoalType() == null) return;

        switch (goal.getGoalType()) {
            case TYPE_A -> updateTypeAProgress(goal, checkIn);
            case TYPE_B -> updateTypeBProgress(goal, checkIn);
            case TYPE_D -> updateTypeDProgress(goal, checkIn);
        }
    }

    private void updateTypeAProgress(Goal goal, CheckIn checkIn) {
        // 수치 목표형
    }

    private void updateTypeBProgress(Goal goal, CheckIn checkIn) {
        // 누적 목표형
    }

    private void updateTypeDProgress(Goal goal, CheckIn checkIn) {
        // 습관 지속형
    }
}
