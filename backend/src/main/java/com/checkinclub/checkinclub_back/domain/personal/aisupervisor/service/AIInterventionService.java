package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.service;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.coach.redesign.RedesignBrain;
import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.aiDesign.service.AIDesignHistoryService;
import com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.entity.AIIntervention;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.entity.AIRecommendation;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.enums.InterventionType;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.repository.AIInterventionRepository;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.repository.AIRecommendationRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.port.LlmPort;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import static com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus.ACTIVE;
import static com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus.GOAL_ACTIVE;

@Service
@RequiredArgsConstructor
@Slf4j
public class AIInterventionService {


    private final UserRepository userRepository;
    private final GoalRepository goalRepository;
    private final ActionRepository actionRepository;
    private final AIInterventionRepository interventionRepository;
    private final AIRecommendationRepository recommendationRepository;
    private final LlmPort ollamaAIService;
    private final AIDesignHistoryService aiDesignHistoryService;
    private final NotificationCommandService notificationCommandService;
    private final RedesignBrain redesignBrain;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Async("aiAnalysisExecutor")
    @Transactional
    public void scanAndIntervene() {
        log.info("-------------------[AI 감독관] 스캔 시작------------------------");

        List<Action> failingActions = actionRepository
                .findByStatusAndConsecutiveFailuresGreaterThanEqual(
                        ActionStatus.ACTIVE, 3
                );

        if (failingActions.isEmpty()) {
            log.info("-------------------[AI 감독관] 재설계 대상 액션 없음-------------------");
            return;
        }

        log.info("-------------------[AI 감독관] 재설계 대상 액션: {}개-------------------", failingActions.size());

        for (Action action : failingActions) {
            try {
                redesignAction(action);
            } catch (Exception e) {
                log.error("-------------------[AI 감독관] 액션 재설계 실패: {} - {}-------------------",
                        action.getTitle(), e.getMessage());
            }
        }
    }

    private void redesignAction(Action action) {
        User user = action.getUser();
        Goal goal = action.getGoal();

        boolean alreadyPending = recommendationRepository
                .existsByOriginalActionIdAndStatus(action.getId(), "PENDING");

        if (alreadyPending) {
            log.info("이미 대기 중인 재설계 있음 스킵: {}", action.getTitle());
            return;
        }

        log.info("액션 재설계 시작: {} → {} ({}회 연속 실패)",
                user.getUsername(), action.getTitle(), action.getConsecutiveFailures());

        String previousDesignSummary = aiDesignHistoryService
                .getPreviousDesignSummary(goal.getId());

        String question = action.getTitle() + " " + action.getConsecutiveFailures() + "회 연속 미완주";
        ContextBundle context = redesignBrain.recall(user.getId(), question);

        long startedAt = System.currentTimeMillis();
        String aiResponse = ollamaAIService.analyzeAndRedesignActions(
                user.getUsername(),
                action.getConsecutiveFailures(),
                List.of(goal.getTitle()),
                List.of(action.getTitle()),
                user.getEnergy(),
                context.toPromptBlock(),
                previousDesignSummary
        );
        long latencyMs = System.currentTimeMillis() - startedAt;

        AIIntervention intervention = saveRedesign(user, goal, action, aiResponse);
        redesignBrain.record(user.getId(), question, context, aiResponse, latencyMs, intervention.getId());
    }



    private AIIntervention saveRedesign(User user, Goal goal, Action action, String aiResponse) {
        try {
            JsonNode root = objectMapper.readTree(aiResponse);

            AIIntervention intervention = interventionRepository.save(
                    AIIntervention.builder()
                            .user(user)
                            .interventionType(InterventionType.RACE_COURSE_REDESIGN)
                            .triggerReason(String.format(
                                    "\"%s\" 액션 %d일 연속 미완주",
                                    action.getTitle(),
                                    action.getConsecutiveFailures()
                            ))
                            .analysisContent(root.path("analysisContent").asText())
                            .build()
            );

            JsonNode redesigns = root.path("redesignedActions");
            int savedCount = 0;

            for (JsonNode redesign : redesigns) {
                recommendationRepository.save(
                        AIRecommendation.builder()
                                .intervention(intervention)
                                .user(user)
                                .recommendedTitle(redesign.path("newActionTitle").asText())
                                .recommendedDescription(redesign.path("newActionDescription").asText())
                                .recommendedRecurrenceRule(redesign.path("newRecurrenceRule").asText("DAILY"))
                                .aiReasoning(redesign.path("aiReasoning").asText())
                                .status("PENDING")
                                .originalGoalId(goal.getId())
                                .originalActionId(action.getId())
                                .build()
                );
                savedCount++;
            }

            intervention.setRecommendationsCount(savedCount);
            interventionRepository.save(intervention);

            Map<String, Object> aiOutputMap = new HashMap<>();
            aiOutputMap.put("analysisContent", root.path("analysisContent").asText());
            aiOutputMap.put("redesignedActions", objectMapper.convertValue(
                    redesigns, List.class));

            aiDesignHistoryService.saveHistory(
                    user,
                    goal,
                    "REDESIGN",
                    aiOutputMap,
                    action.getConsecutiveFailures() + "회 연속 실패 → 재설계",
                    action.getTitle() + " 연속 실패"
            );

            user.setLastAiInterventionAt(LocalDateTime.now());
            userRepository.save(user);

            notificationCommandService.notify(
                    user,
                    NotificationType.AI_INTERVENTION,
                    "AI 감독관이 새 액션을 추천했어요",
                    "\"" + action.getTitle() + "\" 액션을 다시 설계했어요. 확인해보세요.",
                    "/main/MainScreen"
            );

            log.info("액션 재설계 저장: {} → {} ({}개)",
                    user.getUsername(), action.getTitle(), savedCount);
            return intervention;

        } catch (Exception e) {
            log.error("재설계 저장 실패: {}", e.getMessage());
            throw new RuntimeException("재설계 저장 실패: " + e.getMessage());
        }
    }
}