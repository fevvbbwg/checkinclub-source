package com.checkinclub.checkinclub_back.domain.personal.aiDesign.service;

import com.checkinclub.checkinclub_back.domain.personal.aiDesign.dto.AIDesignHistoryItemResponse;
import com.checkinclub.checkinclub_back.domain.personal.aiDesign.dto.GoalAIHistoryResponse;
import com.checkinclub.checkinclub_back.domain.personal.aiDesign.entity.AIDesignHistory;
import com.checkinclub.checkinclub_back.domain.personal.aiDesign.repository.AIDesignHistoryRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.userContext.entity.UserContext;
import com.checkinclub.checkinclub_back.domain.personal.userContext.repository.UserContextRepository;
import com.checkinclub.checkinclub_back.infra.notification.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AIDesignHistoryService {

    private final AIDesignHistoryRepository historyRepository;
    private final UserContextRepository userContextRepository;
    private final NotificationService notificationService;

    /** 기존 호출부 호환용 — completionRateAtTime 기본값 0 */
    @Transactional
    public AIDesignHistory saveHistory(
            User user,
            Goal goal,
            String designType,
            Map<String, Object> aiOutput,
            String designReason,
            String failureSummary
    ) {
        int currentRate = goal.getCompletionRate() != null
                ? goal.getCompletionRate().intValue()
                : 0;
        return saveHistory(user, goal, designType, aiOutput, designReason, failureSummary, currentRate);
    }

    @Transactional
    public AIDesignHistory saveHistory(
            User user,
            Goal goal,
            String designType,
            Map<String, Object> aiOutput,
            String designReason,
            String failureSummary,
            int completionRateAtTime
    ) {
        int nextVersion = historyRepository.countByGoalId(goal.getId()) + 1;

        Map<String, Object> contextSnapshot = buildContextSnapshot(user.getId());

        AIDesignHistory history = AIDesignHistory.builder()
                .user(user)
                .goal(goal)
                .version(nextVersion)
                .designType(designType)
                .contextSnapshot(contextSnapshot)
                .aiOutput(aiOutput)
                .designReason(designReason)
                .failureSummary(failureSummary)
                .completionRateAtTime(completionRateAtTime)
                .build();

        AIDesignHistory saved = historyRepository.save(history);
        log.info("AI 설계 기록 저장 - goalId: {}, version: {}, type: {}, rateAtTime: {}%",
                goal.getId(), nextVersion, designType, completionRateAtTime);

        if (!"INITIAL".equals(designType)) {
            notificationService.send(
                    user.getPushToken(),
                    "AI 코치가 행동을 재설계했어요",
                    "새로운 전략이 준비됐어요. 지금 확인해보세요!",
                    "/main/MainScreen"
            );
        }

        return saved;
    }

    @Transactional(readOnly = true)
    public GoalAIHistoryResponse getGoalAIHistory(Long goalId) {
        List<AIDesignHistory> histories =
                historyRepository.findByGoalIdOrderByVersionDesc(goalId);

        List<AIDesignHistoryItemResponse> items = histories.stream()
                .filter(h -> !"INITIAL".equals(h.getDesignType()))  // 최초 설계는 마커 불필요
                .map(h -> AIDesignHistoryItemResponse.builder()
                        .id(h.getId())
                        .goalId(goalId)
                        .completionRateAtTime(h.getCompletionRateAtTime() != null ? h.getCompletionRateAtTime() : 0)
                        .triggerReason(h.getDesignReason() != null ? h.getDesignReason() : "")
                        .failureSummary(h.getFailureSummary() != null ? h.getFailureSummary() : "")
                        .designReason(h.getDesignReason() != null ? h.getDesignReason() : "")
                        .createdAt(h.getCreatedAt() != null ? h.getCreatedAt().toString() : "")
                        .build())
                .collect(Collectors.toList());

        return GoalAIHistoryResponse.builder()
                .goalId(goalId)
                .items(items)
                .build();
    }

    @Transactional(readOnly = true)
    public String getPreviousDesignSummary(Long goalId) {
        List<AIDesignHistory> histories =
                historyRepository.findByGoalIdOrderByVersionDesc(goalId);

        if (histories.isEmpty()) return "이전 설계 기록 없음";

        StringBuilder sb = new StringBuilder();
        sb.append("이전 설계 기록:\n");

        histories.stream().limit(3).forEach(h -> {
            sb.append(String.format(
                    "- v%d (%s): %s",
                    h.getVersion(),
                    h.getDesignType(),
                    h.getDesignReason() != null ? h.getDesignReason() : "기록 없음"
            ));
            if (h.getFailureSummary() != null) {
                sb.append(" / 실패 원인: ").append(h.getFailureSummary());
            }
            if (h.getEffectivenessRate() != null) {
                sb.append(" / 달성률: ").append(h.getEffectivenessRate()).append("%");
            }
            sb.append("\n");
        });

        return sb.toString();
    }

    @Transactional
    public void updateEffectiveness(Long goalId, int achievementRate) {
        historyRepository.findTopByGoalIdOrderByVersionDesc(goalId)
                .ifPresent(history -> {
                    history.setEffectivenessRate(achievementRate);
                    history.setWasEffective(achievementRate >= 60);
                    log.info("설계 효과 평가 업데이트 - goalId: {}, rate: {}%",
                            goalId, achievementRate);
                });
    }

    private Map<String, Object> buildContextSnapshot(Long userId) {
        return userContextRepository.findByUserId(userId)
                .map(ctx -> {
                    Map<String, Object> snapshot = new HashMap<>();
                    snapshot.put("lifestyle", ctx.getLifestyle());
                    snapshot.put("availableTime", ctx.getAvailableTime());
                    snapshot.put("hardTime", ctx.getHardTime());
                    snapshot.put("experienceLevel", ctx.getExperienceLevel());
                    snapshot.put("pastAttempt", ctx.getPastAttempt());
                    snapshot.put("motivation", ctx.getMotivation());
                    snapshot.put("extraNote", ctx.getExtraNote());
                    snapshot.put("version", ctx.getVersion());
                    return snapshot;
                })
                .orElse(new HashMap<>());
    }

    @Transactional(readOnly = true)
    public String getUserContextSummary(Long userId) {
        return userContextRepository.findByUserId(userId)
                .map(UserContext::toPromptSummary)
                .orElse("사용자 상황 정보 없음");
    }
}