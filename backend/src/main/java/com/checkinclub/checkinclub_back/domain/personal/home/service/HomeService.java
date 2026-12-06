package com.checkinclub.checkinclub_back.domain.personal.home.service;

import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.TodayTaskDto;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.DailyCheckinTaskResponse;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.service.DailyCheckinTaskService;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.response.GoalResponse;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.service.GoalService;
import com.checkinclub.checkinclub_back.domain.personal.home.dto.HomeResponse;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.personal.dashboard.service.DailyInspirationService;
import com.checkinclub.checkinclub_back.domain.personal.dashboard.dto.DailyInspirationResponse;
import com.checkinclub.checkinclub_back.domain.personal.dashboard.service.DashboardService;
import com.checkinclub.checkinclub_back.domain.personal.dashboard.dto.DashboardAnalysisResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@Slf4j
@RequiredArgsConstructor
public class HomeService {

    private final UserRepository userRepository;
    private final GoalRepository goalRepository;
    private final GoalService goalService;
    private final DailyCheckinTaskService dailyCheckinTaskService;
    private final DailyCheckinTaskRepository dailyCheckinTaskRepository;
    private final DailyInspirationService dailyInspirationService;
    private final DashboardService dashboardService;

    @Transactional
    public HomeResponse getDashboard(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없어요"));

        dailyCheckinTaskService.createTodayTasksForUser(userId);

        List<Goal> activeGoals = goalRepository.findByUserIdAndStatus(userId, GoalStatus.GOAL_ACTIVE);

        LocalDate todayKst = LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
        List<DailyCheckinTask> todayTasks = dailyCheckinTaskRepository
                .findByUserIdAndTaskDateOrderByCreatedAtAsc(userId, todayKst);

        List<TodayTaskDto> todayTaskDtos = todayTasks.stream()
                .map(TodayTaskDto::from)
                .toList();

        int completedCount = (int) todayTasks.stream()
                .filter(task -> task.getStatus() == ActionTaskStatusType.COMPLETED)
                .count();

        List<GoalResponse> goalResponses = activeGoals.stream()
                .map(goalService::toGoalResponse)
                .toList();

        return HomeResponse.builder()
                .userId(user.getId())
                .username(user.getUsername())
                .nickname(user.getNickname())
                .vehicleName(user.getVehicleName())
                .vehicleLevel(user.getVehicleLevel())
                .totalDistance(user.getTotalDistance())
                .currentStreak(user.getCurrentStreak())
                .longestStreak(user.getLongestStreak())
                .energy(user.getEnergy())
                .activeGoals(goalResponses)
                .todayTasks(todayTaskDtos)
                .todayCompletedCount(completedCount)
                .todayTotalCount(todayTaskDtos.size())
                .dailyInspiration(dailyInspirationService.getTodayInspiration(user, 100)) // 달성률 계산 로직 중복 피하기 위해 일단 100 전달 (AI 프롬프트용)
                .build();
    }
}