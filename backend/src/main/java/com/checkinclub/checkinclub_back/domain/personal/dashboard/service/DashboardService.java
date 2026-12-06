package com.checkinclub.checkinclub_back.domain.personal.dashboard.service;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.CheckInStatus;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.dashboard.dto.DashboardAnalysisResponse;
import com.checkinclub.checkinclub_back.domain.personal.dashboard.dto.GoalRateDto;
import com.checkinclub.checkinclub_back.domain.personal.dashboard.dto.PatternDto;
import com.checkinclub.checkinclub_back.domain.personal.dashboard.dto.WeeklyCheckinDto;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Slf4j
@RequiredArgsConstructor
public class DashboardService {

    private final UserRepository userRepository;
    private final GoalRepository goalRepository;
    private final ActionRepository actionRepository;
    private final CheckInRepository checkInRepository;

    @Transactional(readOnly = true)
    public DashboardAnalysisResponse getAnalysis(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없어요"));

        LocalDate today = LocalDate.now();
        LocalDate weekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate weekEnd = today.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));
        LocalDate monthStart = today.withDayOfMonth(1);
        LocalDate twoWeeksAgo = today.minusWeeks(2);
        LocalDate threeWeeksAgo = today.minusWeeks(3);

        List<CheckIn> weekCheckins = checkInRepository
                .findByUserIdAndCheckinDateBetween(userId, weekStart, weekEnd);

        List<CheckIn> twoWeekCheckins = checkInRepository
                .findByUserIdAndCheckinDateBetween(userId, twoWeeksAgo, today);

        List<CheckIn> threeWeekCheckins = checkInRepository
                .findByUserIdAndCheckinDateBetween(userId, threeWeeksAgo, today);

        List<CheckIn> monthCheckins = checkInRepository
                .findByUserIdAndCheckinDateBetween(userId, monthStart, today);

        long totalCheckins = checkInRepository.countByUserId(userId);
        long successCount = checkInRepository.countByUserIdAndStatus(userId, CheckInStatus.VERIFIED);
        long failCount = totalCheckins - successCount;
        long lateCount = checkInRepository.countByUserIdAndIsLate(userId, true);

        int weekTotal = getWeekTotalActions(userId, weekStart, weekEnd);
        int weekSuccess = weekCheckins.size();
        int weekSuccessRate = weekTotal > 0 ? (weekSuccess * 100 / weekTotal) : 0;

        List<WeeklyCheckinDto> weeklyData = buildWeeklyData(weekCheckins, userId, weekStart);
        List<WeeklyCheckinDto> monthlyData = buildMonthlyData(monthCheckins, userId, monthStart, today);

        PatternDto pattern = analyzePattern(twoWeekCheckins, userId, twoWeeksAgo, today);
        List<GoalRateDto> goalRates = buildGoalRates(userId);
        List<List<Boolean>> heatmap = buildHeatmap(threeWeekCheckins, threeWeeksAgo);

        String recentComment = generateComment(pattern, weekSuccessRate);
        String aiGood = generateAiGood(user, weekSuccessRate);
        String aiBad = generateAiBad(pattern);
        String aiStrategy = generateAiStrategy(pattern, weekSuccessRate);

        return DashboardAnalysisResponse.builder()
                .currentStreak(user.getCurrentStreak() != null ? user.getCurrentStreak() : 0)
                .bestStreak(user.getLongestStreak() != null ? user.getLongestStreak() : 0)
                .weekSuccessRate(weekSuccessRate)
                .totalCheckins(totalCheckins)
                .successCount(successCount)
                .failCount(failCount)
                .lateCount(lateCount)
                .totalDistance(user.getTotalDistance() != null ? user.getTotalDistance() : 0L)
                .recentComment(recentComment)
                .weeklyData(weeklyData)
                .monthlyData(monthlyData)
                .pattern(pattern)
                .goalRates(goalRates)
                .heatmap(heatmap)
                .aiGoodPoint(aiGood)
                .aiBadPoint(aiBad)
                .aiStrategy(aiStrategy)
                // 🚀 이 아래 3줄이 새롭게 추가된 부분입니다!
                .vehicleLevel(user.getVehicleLevel() != null ? user.getVehicleLevel() : 1)
                .vehicleName(user.getVehicleName() != null ? user.getVehicleName() : "낡은 카트")
                .exp(user.getExp() != null ? user.getExp() : 0)
                .build();
    }


    private List<WeeklyCheckinDto> buildWeeklyData(
            List<CheckIn> checkins, Long userId, LocalDate weekStart
    ) {
        String[] dayLabels = {"월", "화", "수", "목", "금", "토", "일"};
        List<WeeklyCheckinDto> result = new ArrayList<>();

        // TODO: recurrenceRule 기반 실제 기대 액션 수 계산 나중에 !!!!할거
        int dailyExpectedCount = getDailyExpectedActionCount(userId);

        for (int i = 0; i < 7; i++) {
            LocalDate date = weekStart.plusDays(i);
            final LocalDate finalDate = date;

            int doneCount = (int) checkins.stream()
                    .filter(c -> c.getCheckinDate().equals(finalDate))
                    .count();

            int totalCount = dailyExpectedCount;
            int rate = totalCount > 0 ? (doneCount * 100 / totalCount) : 0;

            result.add(WeeklyCheckinDto.builder()
                    .day(dayLabels[i])
                    .date(date)
                    .totalCount(totalCount)
                    .doneCount(doneCount)
                    .rate(rate)
                    .label(dayLabels[i])
                    .build());
        }

        return result;
    }


    private List<WeeklyCheckinDto> buildMonthlyData(
            List<CheckIn> checkins, Long userId, LocalDate monthStart, LocalDate today
    ) {
        List<WeeklyCheckinDto> result = new ArrayList<>();
        LocalDate cursor = monthStart;
        int week = 1;

        while (!cursor.isAfter(today)) {
            LocalDate weekEnd = cursor.plusDays(6);
            if (weekEnd.isAfter(today)) {
                weekEnd = today;
            }

            final LocalDate start = cursor;
            final LocalDate end = weekEnd;

            int doneCount = (int) checkins.stream()
                    .filter(c -> !c.getCheckinDate().isBefore(start)
                            && !c.getCheckinDate().isAfter(end))
                    .count();

            long daysInThisWeekBlock = ChronoUnit.DAYS.between(start, end) + 1;

            // TODO: recurrenceRule 기반 실제 기대 액션 수 계산 필요 나중에 !!!!할거
            int totalCount = getDailyExpectedActionCount(userId) * (int) daysInThisWeekBlock;
            int rate = totalCount > 0 ? (doneCount * 100 / totalCount) : 0;

            result.add(WeeklyCheckinDto.builder()
                    .day(null)
                    .date(start)
                    .totalCount(totalCount)
                    .doneCount(doneCount)
                    .rate(rate)
                    .label(week + "주")
                    .build());

            cursor = cursor.plusDays(7);
            week++;
        }

        return result;
    }


    private PatternDto analyzePattern(
            List<CheckIn> checkins, Long userId,
            LocalDate from, LocalDate to
    ) {
        Map<DayOfWeek, Long> dayCount = checkins.stream()
                .collect(Collectors.groupingBy(
                        c -> c.getCheckinDate().getDayOfWeek(),
                        Collectors.counting()
                ));

        String bestDay = getDayLabel(dayCount.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(DayOfWeek.MONDAY));

        String worstDay = getDayLabel(dayCount.entrySet().stream()
                .min(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(DayOfWeek.SUNDAY));

        long totalDays = ChronoUnit.DAYS.between(from, to) + 1;
        int twoWeekRate = totalDays > 0
                ? (int) (checkins.size() * 100 / totalDays)
                : 0;

        int failPatternCount = detectFailPattern(checkins, from, to);

        return PatternDto.builder()
                .bestDay(bestDay)
                .worstDay(worstDay)
                .bestTime("오전 8~10시")       // TODO: 실제 체크인 시간 분석(나중에 연동)
                .worstTime("밤 9시 이후")      // TODO: 실제 체크인 시간 분석 (나중에 연동)
                .bestTimeRange("오전 8~10시")
                .worstTimeRange("밤 9시 이후")
                .recentTwoWeekRate(twoWeekRate)
                .failPatternCount(failPatternCount)
                .build();
    }


    private int detectFailPattern(List<CheckIn> checkins, LocalDate from, LocalDate to) {
        Set<LocalDate> checkinDates = checkins.stream()
                .map(CheckIn::getCheckinDate)
                .collect(Collectors.toSet());

        int failStreak = 0;
        int patternCount = 0;
        boolean countedInCurrentStreak = false;

        LocalDate cursor = from;
        while (!cursor.isAfter(to)) {
            if (!checkinDates.contains(cursor)) {
                failStreak++;
                if (failStreak >= 3 && !countedInCurrentStreak) {
                    patternCount++;
                    countedInCurrentStreak = true;
                }
            } else {
                failStreak = 0;
                countedInCurrentStreak = false;
            }
            cursor = cursor.plusDays(1);
        }

        return patternCount;
    }


    private List<GoalRateDto> buildGoalRates(Long userId) {
        List<Goal> goals = goalRepository
                .findByUserIdAndStatus(userId, GoalStatus.GOAL_ACTIVE);

        return goals.stream()
                .map(goal -> GoalRateDto.builder()
                        .goalId(goal.getId())
                        .title(goal.getTitle())
                        .rate(goal.getCompletionRate() != null
                                ? goal.getCompletionRate().intValue()
                                : 0)
                        .goalType(goal.getGoalType() != null
                                ? goal.getGoalType().name()
                                : null)
                        .build())
                .collect(Collectors.toList());
    }


    private List<List<Boolean>> buildHeatmap(
            List<CheckIn> checkins, LocalDate from
    ) {
        Set<LocalDate> checkinDates = checkins.stream()
                .map(CheckIn::getCheckinDate)
                .collect(Collectors.toSet());

        List<List<Boolean>> heatmap = new ArrayList<>();

        for (int week = 0; week < 3; week++) {
            List<Boolean> row = new ArrayList<>();
            for (int day = 0; day < 7; day++) {
                LocalDate date = from.plusDays((long) week * 7 + day);
                row.add(checkinDates.contains(date));
            }
            heatmap.add(row);
        }

        return heatmap;
    }


    private int getWeekTotalActions(Long userId, LocalDate from, LocalDate to) {
        long days = ChronoUnit.DAYS.between(from, to) + 1;
        return getDailyExpectedActionCount(userId) * (int) days;
    }


    private int getDailyExpectedActionCount(Long userId) {
        List<Action> actions = actionRepository
                .findByUserIdAndStatus(userId, ActionStatus.ACTIVE);

        // TODO: recurrenceRule 기반 실제 날짜별 기대 액션 수 계산으로 교체(나중에 연동!)
        return actions.size();
    }


    private String getDayLabel(DayOfWeek day) {
        return switch (day) {
            case MONDAY -> "월요일";
            case TUESDAY -> "화요일";
            case WEDNESDAY -> "수요일";
            case THURSDAY -> "목요일";
            case FRIDAY -> "금요일";
            case SATURDAY -> "토요일";
            case SUNDAY -> "일요일";
        };
    }


    private String generateComment(PatternDto pattern, int weekRate) {
        if (weekRate >= 80) {
            return "이번 주 훌륭한 페이스예요! 계속 달려봐요 🏎️";
        }
        if (weekRate >= 60) {
            return pattern.getWorstTime() + " 미완료 비율이 높아요";
        }
        return "이번 주 페이스가 조금 흔들렸어요. 다시 달려봐요!";
    }


    private String generateAiGood(User user, int weekRate) {
        if (weekRate >= 80) {
            return "이번 주는 초반부터 끝까지 흐름이 좋았어요.";
        }
        if (user.getCurrentStreak() != null && user.getCurrentStreak() >= 5) {
            return "연속 완주 기록이 잘 유지되고 있어요.";
        }
        return "꾸준히 체크인을 시도하고 있어요.";
    }

    private String generateAiBad(PatternDto pattern) {
        return pattern.getWorstDay() + "에 체크인 누락이 자주 발생해요. "
                + pattern.getWorstTime() + " 루틴이 흔들리는 패턴이 보여요.";
    }

    private String generateAiStrategy(PatternDto pattern, int weekRate) {
        if (weekRate < 60) {
            return "목표 난이도를 조금 낮추고 작은 성공부터 쌓아봐요.";
        }
        return pattern.getWorstDay() + " 체크인 난이도를 낮추고, "
                + pattern.getWorstTime() + " 리마인더를 앞당기는 것을 추천해요.";
    }
}