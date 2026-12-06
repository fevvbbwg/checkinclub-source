package com.checkinclub.checkinclub_back.domain.personal.raceResult.service;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.aiDesign.entity.AIDesignHistory;
import com.checkinclub.checkinclub_back.domain.personal.aiDesign.repository.AIDesignHistoryRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.raceResult.dto.response.RaceResultResponse;
import com.checkinclub.checkinclub_back.domain.personal.raceResult.entity.RaceResultReport;
import com.checkinclub.checkinclub_back.domain.personal.raceResult.repository.RaceResultReportRepository;
import com.checkinclub.checkinclub_back.domain.port.LlmPort;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class RaceResultService {

    private final GoalRepository goalRepository;
    private final ActionRepository actionRepository;
    private final CheckInRepository checkInRepository;
    private final AIDesignHistoryRepository aiDesignHistoryRepository;
    private final RaceResultReportRepository raceResultReportRepository;
    private final LlmPort ollamaAIService;
    private final ObjectMapper objectMapper;

    /** 저장된 결과만 읽는다. 아직 만들지 않았으면 null */
    @Transactional(readOnly = true)
    public RaceResultResponse getRaceResult(Long goalId, Long userId) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND));
        checkOwner(goal, userId);

        return raceResultReportRepository.findByGoalId(goalId)
                .map(RaceResultResponse::from)
                .orElse(null);
    }

    /** 목표당 1건만 만든다. 이미 있으면 기존 결과를 돌려준다 */
    @Transactional
    public RaceResultResponse createRaceResult(Long goalId, Long userId) {
        // 동시에 들어온 요청은 앞 요청이 끝날 때까지 기다렸다가 저장된 결과를 읽는다
        Goal goal = goalRepository.findByIdForUpdate(goalId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND));
        checkOwner(goal, userId);

        return raceResultReportRepository.findByGoalId(goalId)
                .map(RaceResultResponse::from)
                .orElseGet(() -> {
                    if (goal.getDaysRemaining() > 0) {
                        throw new BusinessException(ErrorCode.INVALID_REQUEST,
                                "아직 진행 중인 레이스입니다. 레이스가 종료된 후 결과를 확인할 수 있어요.");
                    }
                    return generateAndSave(goal);
                });
    }

    private void checkOwner(Goal goal, Long userId) {
        if (!goal.getUser().getId().equals(userId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }
    }

    private RaceResultResponse generateAndSave(Goal goal) {
        Long goalId = goal.getId();
        Long userId = goal.getUser().getId();

        List<Action> actions = actionRepository.findByGoalId(goalId);
        List<CheckIn> checkIns = checkInRepository
                .findByUserIdAndAction_Goal_IdOrderByCreatedAtDesc(userId, goalId);

        int totalCheckins = actions.stream().mapToInt(Action::getTotalCheckins).sum();
        int successfulCheckins = actions.stream().mapToInt(Action::getSuccessfulCheckins).sum();
        int longestStreak = calculateLongestStreak(checkIns);
        int totalDays = (int) ChronoUnit.DAYS.between(goal.getStartDate(), goal.getTargetDate());
        int activeDays = countActiveDays(checkIns);
        int aiRedesignCount = countRedesigns(goalId);
        double finalCompletionRate = goal.getCompletionRate().doubleValue();
        String status = resolveStatus(finalCompletionRate);

        List<String> failureSummaries = aiDesignHistoryRepository
                .findByGoalIdOrderByVersionDesc(goalId)
                .stream()
                .filter(h -> h.getFailureSummary() != null && !h.getFailureSummary().isBlank())
                .map(AIDesignHistory::getFailureSummary)
                .collect(Collectors.toList());

        AiAnalysis ai = callAiAnalysis(goal, totalDays, finalCompletionRate,
                successfulCheckins, totalCheckins, longestStreak, aiRedesignCount, failureSummaries, goalId);

        RaceResultReport report = RaceResultReport.builder()
                .goal(goal)
                .user(goal.getUser())
                .finalCompletionRate(finalCompletionRate)
                .totalCheckins(totalCheckins)
                .successfulCheckins(successfulCheckins)
                .longestStreak(longestStreak)
                .totalDays(totalDays)
                .activeDays(activeDays)
                .aiRedesignCount(aiRedesignCount)
                .topFailureReasons(ai.topFailureReasons())
                .nextActionRecommendation(ai.nextActionRecommendation())
                .encouragementMessage(ai.encouragementMessage())
                .status(status)
                .build();

        RaceResultReport saved = raceResultReportRepository.save(report);
        return RaceResultResponse.from(saved);
    }

    private record AiAnalysis(
            List<String> topFailureReasons,
            String nextActionRecommendation,
            String encouragementMessage
    ) {}

    private AiAnalysis callAiAnalysis(
            Goal goal, int totalDays, double finalCompletionRate,
            int successfulCheckins, int totalCheckins, int longestStreak,
            int aiRedesignCount, List<String> failureSummaries, Long goalId
    ) {
        try {
            String aiRaw = ollamaAIService.generateRaceReport(
                    goal.getTitle(),
                    goal.getGoalType().name(),
                    goal.getStartDate().toString(),
                    goal.getTargetDate().toString(),
                    totalDays,
                    finalCompletionRate,
                    successfulCheckins,
                    totalCheckins,
                    longestStreak,
                    aiRedesignCount,
                    failureSummaries
            );

            JsonNode root = objectMapper.readTree(aiRaw);
            List<String> reasons = new ArrayList<>();
            JsonNode reasonsNode = root.path("topFailureReasons");
            if (reasonsNode.isArray()) {
                reasonsNode.forEach(r -> reasons.add(r.asText()));
            }
            return new AiAnalysis(
                    reasons,
                    root.path("nextActionRecommendation").asText(defaultNextAction()),
                    root.path("encouragementMessage").asText(defaultEncouragement(finalCompletionRate))
            );
        } catch (Exception e) {
            log.warn("레이스 결과 AI 분석 실패 — 기본값 사용 | goalId={} | error={}", goalId, e.getMessage());
            return new AiAnalysis(List.of(), defaultNextAction(), defaultEncouragement(finalCompletionRate));
        }
    }

    private int calculateLongestStreak(List<CheckIn> checkIns) {
        if (checkIns.isEmpty()) return 0;

        List<LocalDate> sortedDates = checkIns.stream()
                .map(CheckIn::getCheckinDate)
                .collect(Collectors.toSet())
                .stream()
                .sorted()
                .toList();

        if (sortedDates.isEmpty()) return 0;

        int maxStreak = 1;
        int current = 1;
        for (int i = 1; i < sortedDates.size(); i++) {
            if (sortedDates.get(i).minusDays(1).equals(sortedDates.get(i - 1))) {
                current++;
                if (current > maxStreak) maxStreak = current;
            } else {
                current = 1;
            }
        }
        return maxStreak;
    }

    private int countActiveDays(List<CheckIn> checkIns) {
        return (int) checkIns.stream()
                .map(CheckIn::getCheckinDate)
                .distinct()
                .count();
    }

    private int countRedesigns(Long goalId) {
        return aiDesignHistoryRepository.findByGoalIdAndDesignType(goalId, "REDESIGN").size()
                + aiDesignHistoryRepository.findByGoalIdAndDesignType(goalId, "UPGRADE").size();
    }

    private String resolveStatus(double rate) {
        if (rate >= 90) return "COMPLETED";
        if (rate >= 50) return "PARTIAL";
        return "FAILED";
    }

    private String defaultNextAction() {
        return "다음 레이스에서는 작은 단계부터 시작하여 꾸준한 습관을 만들어 보세요.";
    }

    private String defaultEncouragement(double rate) {
        if (rate >= 90) return "완주를 축하합니다! 당신의 꾸준함이 결승선을 만들었어요.";
        if (rate >= 50) return String.format("%.0f%%까지 완주한 것 자체가 대단한 성과입니다. 포기하지 않은 당신이 이미 승자입니다.", rate);
        return "도전 자체가 용기입니다. 다음 레이스에서 더 강한 모습으로 돌아오세요!";
    }
}
