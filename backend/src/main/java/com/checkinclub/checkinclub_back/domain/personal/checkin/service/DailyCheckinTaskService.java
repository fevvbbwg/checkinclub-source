package com.checkinclub.checkinclub_back.domain.personal.checkin.service;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.DailyCheckinTaskResponse;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class DailyCheckinTaskService {

    private final DailyCheckinTaskRepository dailyCheckinTaskRepository;
    private final ActionRepository actionRepository;
    private final UserRepository userRepository;
    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    private LocalDate todayKst() {
        return LocalDate.now(KST);
    }

    public void createTodayTasksForUser(Long userId) {
        createTasksForUserByDate(userId, todayKst());
    }

    /**
     * 특정 날짜 기준으로 사용자 task 생성
     * 생성된 개수 반환
     */
    public int createTasksForUserByDate(Long userId, LocalDate taskDate) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없습니다."));

        List<Action> activeActions = actionRepository.findByUserIdAndStatus(userId, ActionStatus.ACTIVE);
        int createdCount = 0;

        for (Action action : activeActions) {
            if (!shouldCreateTask(action, taskDate)) {
                continue;
            }

            boolean alreadyExists = dailyCheckinTaskRepository
                    .existsByActionIdAndUserIdAndTaskDate(action.getId(), userId, taskDate);

            if (alreadyExists) {
                log.debug("이미 task 존재: userId={}, actionId={}, date={}", userId, action.getId(), taskDate);
                continue;
            }

            DailyCheckinTask task = buildTask(user, action, taskDate);
            dailyCheckinTaskRepository.save(task);
            createdCount++;

            log.info("오늘의 체크인 task 생성: userId={}, actionId={}, title={}, date={}",
                    userId, action.getId(), action.getTitle(), taskDate);
        }

        return createdCount;
    }

    /**
     * 오늘 task 조회
     * 조회 전에 createTodayTasksForUser()를 먼저 호출해두면 안정적
     */
    @Transactional(readOnly = true)
    public List<DailyCheckinTaskResponse> getTodayTasks(Long userId) {
        return dailyCheckinTaskRepository
                .findByUserIdAndTaskDateOrderByCreatedAtAsc(userId, todayKst())
                .stream()
                .map(DailyCheckinTaskResponse::from)
                .toList();
    }

    /**
     * 특정 goal의 오늘 task 조회
     */
    @Transactional(readOnly = true)
    public List<DailyCheckinTaskResponse> getTodayTasksByGoal(Long userId, Long goalId) {
        return dailyCheckinTaskRepository
                .findByGoalIdAndUserIdAndTaskDateOrderByCreatedAtAsc(goalId, userId, todayKst())
                .stream()
                .map(DailyCheckinTaskResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public DailyCheckinTask getTask(Long taskId) {
        return dailyCheckinTaskRepository.findById(taskId)
                .orElseThrow(() -> new RuntimeException("오늘의 체크인 항목을 찾을 수 없습니다."));
    }

    /**
     * 자정 정산용
     * 어제까지 완료 안 된 task를 MISSED 처리
     */
    public void markMissedTasksByDate(LocalDate date) {
        List<DailyCheckinTask> tasks = dailyCheckinTaskRepository.findByTaskDate(date);

        int missedCount = 0;

        for (DailyCheckinTask task : tasks) {
            if (task.getStatus() == ActionTaskStatusType.PENDING) {
                task.miss();
                missedCount++;
            }
        }

        log.info("MISSED 처리 완료: date={}, count={}", date, missedCount);
    }

    /**
     * 어제 미완료 task를 MISSED 처리
     */
    public void markMissedTasksOfYesterday() {
        markMissedTasksByDate(todayKst().minusDays(1));
    }

    /**
     * 생성 조건 판단
     */
    private boolean shouldCreateTask(Action action, LocalDate taskDate) {
        if (action == null || action.getGoal() == null || action.getUser() == null) {
            return false;
        }

        Goal goal = action.getGoal();

        if (goal.getStatus() != GoalStatus.GOAL_ACTIVE) {
            return false;
        }

        if (action.getStatus() != ActionStatus.ACTIVE) {
            return false;
        }

        if (!isWithinGoalPeriod(goal, taskDate)) {
            return false;
        }

        if (goal.getStatus() == GoalStatus.COMPLETED || goal.getStatus() == GoalStatus.DELETED) {
            return false;
        }

        return true;
    }

    /**
     * task 생성
     */
    private DailyCheckinTask buildTask(User user, Action action, LocalDate taskDate) {
        return DailyCheckinTask.builder()
                .action(action)
                .goal(action.getGoal())
                .user(user)
                .taskDate(taskDate)
                .title(action.getTitle())
                .description(action.getDescription())
                .actionKind(action.getKind())
                .verificationMethod(action.getVerificationMethod())
                .status(ActionTaskStatusType.PENDING)
                .dueAt(taskDate.atTime(23, 59, 0))
                .build();
    }
    private boolean isWithinGoalPeriod(Goal goal, LocalDate date) {
        if (goal.getStartDate() == null || goal.getTargetDate() == null) {
            return false;
        }

        return (date.isEqual(goal.getStartDate()) || date.isAfter(goal.getStartDate()))
                && (date.isEqual(goal.getTargetDate()) || date.isBefore(goal.getTargetDate()));
    }
}