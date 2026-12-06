package com.checkinclub.checkinclub_back.domain.personal.goal.service;

import com.checkinclub.checkinclub_back.domain.exp.ExpService;
import com.checkinclub.checkinclub_back.domain.exp.ExpSource;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.request.RetryGoalRequest;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.response.GoalHistoryAttemptResponse;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.response.GoalHistoryItemResponse;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.response.GoalHistoryResponse;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.response.GoalResponse;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalType;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.MedalType;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class GoalMedalService {

    private final GoalRepository goalRepository;
    private final CheckInRepository checkInRepository;
    private final ExpService expService;
    private final GoalService goalService;

    @Transactional
    public int evaluateFinishedGoals() {
        List<Goal> goals = goalRepository.findFinishedGoalsNotEvaluated(LocalDate.now());
        goals.forEach(this::evaluateGoal);
        return goals.size();
    }

    @Transactional
    public GoalResponse retryGoal(Long goalId, Long userId, RetryGoalRequest request) {
        Goal original = goalRepository.findById(goalId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND));

        if (!original.getUser().getId().equals(userId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }
        if (request.getStartDate() == null || request.getTargetDate() == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "재도전 시작일과 종료일은 필수입니다.");
        }
        if (request.getStartDate().isAfter(request.getTargetDate())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "재도전 시작일은 종료일보다 늦을 수 없습니다.");
        }

        Goal retriedGoal = Goal.builder()
                .user(original.getUser())
                .crewId(original.getCrewId())
                .goalType(original.getGoalType())
                .title(original.getTitle())
                .description(original.getDescription())
                .raceCourse(original.getRaceCourse())
                .status(GoalStatus.GOAL_ACTIVE)
                .isAiGenerated(original.getIsAiGenerated())
                .originalGoalId(original.getOriginalGoalId() != null ? original.getOriginalGoalId() : original.getId())
                .completionRate(BigDecimal.ZERO)
                .actionCompletionRate(BigDecimal.ZERO)
                .outcomeProgressRate(BigDecimal.ZERO)
                .typeSpecificData(resetTypeSpecificData(original))
                .targetDate(request.getTargetDate())
                .startDate(request.getStartDate())
                .medalType(null)
                .checkInRate(BigDecimal.ZERO)
                .completedAt(null)
                .isEvaluated(false)
                .build();

        return goalService.toGoalResponse(goalRepository.save(retriedGoal));
    }

    @Transactional(readOnly = true)
    public GoalHistoryResponse getGoalHistory(Long userId) {
        List<Goal> goals = goalRepository.findHistoryGoalsByUserId(userId);
        Map<Long, List<Goal>> grouped = new LinkedHashMap<>();

        for (Goal goal : goals) {
            Long rootId = goal.getOriginalGoalId() != null ? goal.getOriginalGoalId() : goal.getId();
            grouped.computeIfAbsent(rootId, ignored -> new ArrayList<>()).add(goal);
        }

        List<GoalHistoryItemResponse> histories = grouped.entrySet().stream()
                .map(entry -> toHistoryItem(entry.getKey(), entry.getValue()))
                .toList();

        return GoalHistoryResponse.builder()
                .histories(histories)
                .build();
    }

    @Transactional
    public void evaluateGoal(Goal goal) {
        BigDecimal checkInRate = calculateCheckInRate(goal);
        boolean completed = goal.isCompletedForEvaluation();
        boolean earlyCompleted = goal.isEarlyCompleted();
        MedalType medalType = evaluateMedal(completed, checkInRate, earlyCompleted);

        goal.setCheckInRate(checkInRate);
        goal.setMedalType(medalType);
        goal.setIsEvaluated(true);

        if (completed && goal.getCompletedAt() == null) {
            goal.markCompleted();
        }

        rewardUser(goal.getUser(), medalType, completed);

        log.info("Goal medal evaluated | goalId={} | medal={} | checkInRate={} | completed={} | earlyCompleted={}",
                goal.getId(), medalType, checkInRate, completed, earlyCompleted);
    }

    private BigDecimal calculateCheckInRate(Goal goal) {
        long totalDays = goal.getStartDate() != null && goal.getTargetDate() != null
                ? Math.max(1, ChronoUnit.DAYS.between(goal.getStartDate(), goal.getTargetDate()) + 1L)
                : 1L;

        if (goal.getStartDate() == null || goal.getTargetDate() == null) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }

        long verifiedDays = checkInRepository.countDistinctVerifiedDaysByGoal(
                goal.getId(),
                goal.getUser().getId(),
                goal.getStartDate(),
                goal.getTargetDate()
        );

        return BigDecimal.valueOf(verifiedDays)
                .divide(BigDecimal.valueOf(totalDays), 4, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100))
                .setScale(2, RoundingMode.HALF_UP);
    }

    private MedalType evaluateMedal(boolean completed, BigDecimal checkInRate, boolean earlyCompleted) {
        double rate = checkInRate.doubleValue();

        if (completed && rate == 100.0d && earlyCompleted) {
            return MedalType.PLATINUM;
        }
        if (completed && rate >= 90.0d) {
            return MedalType.GOLD;
        }
        if (completed && rate >= 70.0d) {
            return MedalType.SILVER;
        }
        if (completed && rate >= 50.0d) {
            return MedalType.BRONZE;
        }
        return MedalType.NONE;
    }

    private void rewardUser(User user, MedalType medalType, boolean completed) {
        switch (medalType) {
            case PLATINUM -> {
                user.addPt(200);
                expService.gainExp(user, 300, ExpSource.MEDAL_REWARD);
                user.addStreakProtectionCount(1);
            }
            case GOLD -> {
                user.addPt(100);
                expService.gainExp(user, 180, ExpSource.MEDAL_REWARD);
            }
            case SILVER -> {
                user.addPt(70);
                expService.gainExp(user, 130, ExpSource.MEDAL_REWARD);
            }
            case BRONZE -> {
                user.addPt(50);
                expService.gainExp(user, 100, ExpSource.MEDAL_REWARD);
            }
            case NONE -> {
                if (completed) {
                    user.addPt(30);
                    expService.gainExp(user, 60, ExpSource.MEDAL_REWARD);
                }
            }
        }
    }

    private GoalHistoryItemResponse toHistoryItem(Long originalGoalId, List<Goal> goals) {
        List<Goal> sortedGoals = goals.stream()
                .sorted(Comparator.comparing(Goal::getStartDate, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(Goal::getId))
                .toList();

        List<GoalHistoryAttemptResponse> attempts = new ArrayList<>();
        MedalType bestMedal = MedalType.NONE;

        for (int index = 0; index < sortedGoals.size(); index++) {
            Goal goal = sortedGoals.get(index);
            MedalType medal = goal.getMedalType() != null ? goal.getMedalType() : MedalType.NONE;
            if (compareMedal(medal, bestMedal) > 0) {
                bestMedal = medal;
            }

            attempts.add(GoalHistoryAttemptResponse.builder()
                    .goalId(goal.getId())
                    .attemptNumber(index + 1)
                    .medal(medal)
                    .checkInRate(goal.getCheckInRate())
                    .startDate(goal.getStartDate())
                    .targetDate(goal.getTargetDate())
                    .completionRate(goal.getCompletionRate())
                    .build());
        }

        Goal firstGoal = sortedGoals.getFirst();
        return GoalHistoryItemResponse.builder()
                .originalGoalId(originalGoalId)
                .goalTitle(firstGoal.getTitle())
                .bestMedal(bestMedal)
                .attempts(attempts)
                .build();
    }

    private int compareMedal(MedalType left, MedalType right) {
        return Integer.compare(medalRank(left), medalRank(right));
    }

    private int medalRank(MedalType medalType) {
        return switch (medalType) {
            case NONE -> 0;
            case BRONZE -> 1;
            case SILVER -> 2;
            case GOLD -> 3;
            case PLATINUM -> 4;
        };
    }

    private Map<String, Object> resetTypeSpecificData(Goal original) {
        Map<String, Object> copied = original.getTypeSpecificData() == null
                ? new HashMap<>()
                : new HashMap<>(original.getTypeSpecificData());

        GoalType goalType = original.getGoalType();
        if (goalType == null) {
            return copied;
        }

        switch (goalType) {
            case TYPE_A -> {
                if (copied.containsKey("start_value")) {
                    copied.put("current_value", copied.get("start_value"));
                } else {
                    copied.remove("current_value");
                }
            }
            case TYPE_B -> copied.put("current_total", 0);
            case TYPE_D -> {
                copied.put("success_days", 0);
                copied.put("current_streak", 0);
                copied.remove("last_success_date");
            }
        }

        return copied;
    }
}
