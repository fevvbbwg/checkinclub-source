package com.checkinclub.checkinclub_back.domain.personal.goal.service;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionKind;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalType;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class GoalProgressService {

    private final GoalRepository goalRepository;
    private final ActionRepository actionRepository;
    private final DailyCheckinTaskRepository dailyCheckinTaskRepository;

    public void applyMeasurementValue(Action action, BigDecimal valueReported) {
        if (valueReported == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "측정형 체크인은 수치 입력이 필요합니다.");
        }

        Goal goal = action.getGoal();
        if (goal == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "액션에 연결된 목표가 없습니다.");
        }

        Map<String, Object> data = goal.getTypeSpecificData();
        if (data == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "목표의 측정 데이터가 없습니다.");
        }

        if (goal.getGoalType() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "목표 타입이 없습니다.");
        }

        switch (goal.getGoalType()) {
            case TYPE_A -> {
                data.put("current_value", valueReported);
                log.info("TYPE_A 측정값 반영 | goalId={} | current_value={}", goal.getId(), valueReported);
            }
            case TYPE_B -> {
                BigDecimal currentTotal = toBigDecimal(data.get("current_total"));
                BigDecimal updatedTotal = currentTotal.add(valueReported);
                data.put("current_total", updatedTotal);
                log.info("TYPE_B 측정값 반영 | goalId={} | current_total={}", goal.getId(), updatedTotal);
            }
            case TYPE_D -> log.info("TYPE_D는 측정값 직접 반영 없음 | goalId={}", goal.getId());
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "지원하지 않는 GoalType입니다.");
        }

        goal.setTypeSpecificData(data);
        goalRepository.save(goal);
    }

    public void handleTypeDSuccessIfDailyGoalCompleted(Goal goal, Long userId, LocalDate taskDate) {
        if (goal == null || goal.getGoalType() != GoalType.TYPE_D) {
            return;
        }

        Map<String, Object> data = goal.getTypeSpecificData();
        if (data == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "목표의 타입 데이터가 없습니다.");
        }

        var dayTasks = dailyCheckinTaskRepository
                .findByGoalIdAndUserIdAndTaskDateOrderByCreatedAtAsc(goal.getId(), userId, taskDate);

        if (dayTasks.isEmpty()) {
            return;
        }

        boolean allCompleted = dayTasks.stream()
                .allMatch(task -> task.getStatus() == ActionTaskStatusType.COMPLETED);

        if (!allCompleted) {
            return;
        }

        String today = taskDate.toString();
        String lastSuccessDate = data.get("last_success_date") != null
                ? data.get("last_success_date").toString()
                : null;

        if (today.equals(lastSuccessDate)) {
            return;
        }

        int successDays = toInt(data.get("success_days"), 0);
        int currentStreak = toInt(data.get("current_streak"), 0);

        LocalDate previousSuccessDate = null;
        if (lastSuccessDate != null && !lastSuccessDate.isBlank()) {
            try {
                previousSuccessDate = LocalDate.parse(lastSuccessDate);
            } catch (Exception ignored) {
            }
        }

        successDays += 1;

        if (previousSuccessDate != null && previousSuccessDate.plusDays(1).isEqual(taskDate)) {
            currentStreak += 1;
        } else {
            currentStreak = 1;
        }

        data.put("success_days", successDays);
        data.put("current_streak", currentStreak);
        data.put("last_success_date", today);

        goal.setTypeSpecificData(data);
        goalRepository.save(goal);

        recalculateGoalRate(goal);

        log.info("TYPE_D 하루 성공 처리 완료 | goalId={} | date={} | successDays={} | currentStreak={}",
                goal.getId(), taskDate, successDays, currentStreak);
    }

    public void recalculateGoalRate(Goal goal) {
        try {
            if (goal.getGoalType() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "목표 타입이 없습니다.");
            }

            Map<String, Object> data = goal.getTypeSpecificData();
            if (data == null) {
                log.warn("Goal 달성률 재계산 실패: typeSpecificData 없음 | goalId={}", goal.getId());
                goal.updateCompletionRate(BigDecimal.ZERO);
                goal.updateOutcomeProgressRate(BigDecimal.ZERO);
                goal.updateActionCompletionRate(BigDecimal.ZERO);
                goalRepository.save(goal);
                return;
            }

            // 목표 진척도 (결과 달성률)
            BigDecimal outcomeRate = switch (goal.getGoalType()) {
                case TYPE_A -> calcTypeA(data);
                case TYPE_B -> calcTypeB(data);
                case TYPE_D -> calcTypeD(goal);
                default -> BigDecimal.ZERO;
            };
            BigDecimal normalizedOutcome = outcomeRate.setScale(1, RoundingMode.HALF_UP);

            // 코스 수행률 (EXECUTION 액션들의 체크인 완료 비율)
            BigDecimal actionRate = calcActionCompletionRate(goal);
            BigDecimal normalizedAction = actionRate.setScale(1, RoundingMode.HALF_UP);

            // 체크인율 = 지금까지 한 체크인 수 / (전체 일수 × 일일 행동 수)
            BigDecimal checkInRate = calcCheckInRate(goal).setScale(1, RoundingMode.HALF_UP);

            goal.updateOutcomeProgressRate(normalizedOutcome);
            goal.updateActionCompletionRate(normalizedAction);
            goal.updateCompletionRate(normalizedOutcome);
            goal.setCheckInRate(checkInRate);

            // 목표 달성 = 전체 체크인 완료(체크인율 100%) → 자동 완주
            if (checkInRate.compareTo(BigDecimal.valueOf(100)) >= 0
                    && goal.getStatus() == com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus.GOAL_ACTIVE) {
                goal.markCompleted();
            }

            goalRepository.save(goal);

            log.info("Goal 진행률 재계산 완료 | goalId={} | outcomeRate={}% | actionRate={}% | checkInRate={}%",
                    goal.getId(), normalizedOutcome, normalizedAction, checkInRate);
        } catch (Exception e) {
            log.warn("Goal 달성률 재계산 실패 | goalId={} | error={}", goal.getId(), e.getMessage());
            throw e;
        }
    }

    private BigDecimal calcCheckInRate(Goal goal) {
        if (goal.getStartDate() == null || goal.getTargetDate() == null) {
            return BigDecimal.ZERO;
        }
        List<Action> actions = actionRepository.findByGoalId(goal.getId())
                .stream()
                .filter(a -> a.getStatus() == ActionStatus.ACTIVE)
                .toList();
        if (actions.isEmpty()) {
            return BigDecimal.ZERO;
        }
        long totalDays = java.time.temporal.ChronoUnit.DAYS.between(goal.getStartDate(), goal.getTargetDate()) + 1;
        if (totalDays <= 0) {
            return BigDecimal.ZERO;
        }
        long totalPossible = totalDays * actions.size();
        if (totalPossible <= 0) {
            return BigDecimal.ZERO;
        }
        long done = actions.stream()
                .mapToLong(a -> a.getSuccessfulCheckins() == null ? 0 : a.getSuccessfulCheckins())
                .sum();
        double rate = ((double) done / (double) totalPossible) * 100;
        return clampPercent(rate);
    }

    private BigDecimal calcActionCompletionRate(Goal goal) {
        List<Action> executionActions = actionRepository.findByGoalId(goal.getId())
                .stream()
                .filter(a -> a.getKind() == ActionKind.EXECUTION && a.getStatus() == ActionStatus.ACTIVE)
                .toList();

        if (executionActions.isEmpty()) {
            return BigDecimal.ZERO;
        }

        double totalSuccess = executionActions.stream()
                .mapToInt(Action::getSuccessfulCheckins)
                .sum();
        double totalCheckins = executionActions.stream()
                .mapToInt(Action::getTotalCheckins)
                .sum();

        if (totalCheckins == 0) return BigDecimal.ZERO;

        double rawRate = (totalSuccess / totalCheckins) * 100;
        return clampPercent(rawRate);
    }

    private BigDecimal calcTypeA(Map<String, Object> data) {
        double start = toDouble(data.get("start_value"));
        double target = toDouble(data.get("target_value"));
        double current = toDouble(data.get("current_value"));

        if (start == target) return BigDecimal.ZERO;

        String direction = String.valueOf(data.getOrDefault("direction", "DECREASE"));

        double rawRate = "DECREASE".equals(direction)
                ? (start - current) / (start - target) * 100
                : (current - start) / (target - start) * 100;

        return clampPercent(rawRate);
    }

    private BigDecimal calcTypeB(Map<String, Object> data) {
        double targetTotal = toDouble(data.get("target_total"));
        double currentTotal = toDouble(data.get("current_total"));

        if (targetTotal == 0) return BigDecimal.ZERO;

        double rawRate = currentTotal / targetTotal * 100;
        return clampPercent(rawRate);
    }

    private BigDecimal calcTypeD(Goal goal) {
        Map<String, Object> data = goal.getTypeSpecificData();

        int targetDays = toInt(data.get("target_days"), 30);
        int successDays = toInt(data.get("success_days"), 0);

        if (targetDays <= 0) return BigDecimal.ZERO;

        double rawRate = (double) successDays / targetDays * 100;
        return clampPercent(rawRate);
    }

    private BigDecimal clampPercent(double rawRate) {
        double clamped = Math.max(0, Math.min(rawRate, 100));
        return BigDecimal.valueOf(clamped);
    }

    private BigDecimal toBigDecimal(Object val) {
        if (val == null) return BigDecimal.ZERO;
        if (val instanceof BigDecimal bd) return bd;
        if (val instanceof Number n) return BigDecimal.valueOf(n.doubleValue());
        try {
            return new BigDecimal(val.toString());
        } catch (Exception e) {
            return BigDecimal.ZERO;
        }
    }

    private double toDouble(Object val) {
        if (val == null) return 0.0;
        if (val instanceof Number n) return n.doubleValue();
        try {
            return Double.parseDouble(val.toString());
        } catch (Exception e) {
            return 0.0;
        }
    }

    private int toInt(Object val, int defaultVal) {
        if (val == null) return defaultVal;
        if (val instanceof Number n) return n.intValue();
        try {
            return Integer.parseInt(val.toString());
        } catch (Exception e) {
            return defaultVal;
        }
    }
}