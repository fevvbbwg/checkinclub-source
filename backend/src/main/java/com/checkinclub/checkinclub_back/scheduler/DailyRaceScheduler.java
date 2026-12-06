package com.checkinclub.checkinclub_back.scheduler;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.entity.DelayedRaceTask;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.enums.TaskStatus;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.enums.TaskType;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.repository.DelayedRaceTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.service.AIInterventionService;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.service.DailyCheckinTaskService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus.ACTIVE;

@Component
@RequiredArgsConstructor
@Slf4j
public class DailyRaceScheduler {

    private final UserRepository userRepository;
    private final ActionRepository actionRepository;
    private final DailyCheckinTaskRepository dailyCheckinTaskRepository;
    private final DelayedRaceTaskRepository delayedRaceTaskRepository;
    private final AIInterventionService aiInterventionService;
    private final DailyCheckinTaskService dailyCheckinTaskService;
    private final NotificationCommandService notificationCommandService;

    /**
     * 00:01
     * 어제까지 완료 안 된 task를 MISSED 처리
     */
    @Scheduled(cron = "0 1 0 * * ?", zone = "Asia/Seoul")
    @Transactional
    public void markYesterdayMissedTasks() {
        log.info("[MISSED 처리] 시작 - {}", LocalDate.now());
        dailyCheckinTaskService.markMissedTasksOfYesterday();
        log.info("[MISSED 처리] 완료");
    }

    /**
     * 00:03
     * 어제 task 기준으로 액션/유저 정산
     */
    @Scheduled(cron = "0 3 0 * * ?", zone = "Asia/Seoul")
    @Transactional
    public void dailySettlement() {
        LocalDate yesterday = LocalDate.now().minusDays(1);
        log.info("[자정 정산] 시작 - settlementDate={}", yesterday);

        List<User> allUsers = userRepository.findAll();

        int actionSuccessCount = 0;
        int actionFailCount = 0;
        int recoveryCount = 0;
        int redesignCount = 0;

        for (User user : allUsers) {
            List<Action> activeActions = actionRepository.findByUserIdAndStatus(user.getId(), ActionStatus.ACTIVE);

            if (activeActions.isEmpty()) {
                continue;
            }

            boolean userCompletedAnyTask = false;

            for (Action action : activeActions) {
                List<DailyCheckinTask> yesterdayTasks = dailyCheckinTaskRepository
                        .findAllByActionIdAndUserIdAndTaskDate(action.getId(), user.getId(), yesterday);

                if (yesterdayTasks.isEmpty()) {
                    log.debug("어제 task 없음: userId={}, actionId={}, date={}",
                            user.getId(), action.getId(), yesterday);
                    continue;
                }

                if (yesterdayTasks.size() > 1) {
                    log.warn("중복 task 감지: userId={}, actionId={}, date={}, count={}",
                            user.getId(), action.getId(), yesterday, yesterdayTasks.size());
                }

                DailyCheckinTask yesterdayTask = yesterdayTasks.get(0);

                if (yesterdayTask.getStatus() == ActionTaskStatusType.COMPLETED) {
                    action.successAction();
                    actionRepository.save(action);

                    userCompletedAnyTask = true;
                    actionSuccessCount++;

                    log.info("액션 성공: {} - {}", user.getUsername(), action.getTitle());
                } else if (yesterdayTask.getStatus() == ActionTaskStatusType.MISSED) {
                    action.failAction();
                    actionRepository.save(action);

                    actionFailCount++;

                    log.info("액션 실패: {} - {} (연속실패 {}회)",
                            user.getUsername(),
                            action.getTitle(),
                            action.getConsecutiveFailures()
                    );

                    if (action.needsRedesign()) {
                        redesignCount++;
                        log.info("재설계 대상 감지: {} - {} ({}회 연속 실패)",
                                user.getUsername(),
                                action.getTitle(),
                                action.getConsecutiveFailures()
                        );
                    }
                }
            }

            if (!userCompletedAnyTask) {
                user.failRace();
                userRepository.save(user);

                if (user.getConsecutiveFailures() >= 3) {
                    scheduleRecoveryMode(user);
                    recoveryCount++;
                }
            }
        }

        log.info("[자정 정산] 완료 — 액션성공: {}, 액션실패: {}, 재설계대상: {}, 복귀예약: {}",
                actionSuccessCount, actionFailCount, redesignCount, recoveryCount);
    }

    /**
     * 00:05
     * 오늘 task 생성
     */
    @Scheduled(cron = "0 5 0 * * ?", zone = "Asia/Seoul")
    public void generateTodayTasks() {
        log.info("[오늘 task 생성] 시작 - {}", LocalDate.now());
        // 한 사람이 실패해도 나머지는 만들어지도록 사용자마다 따로 처리한다
        for (Long userId : userRepository.findAll().stream().map(User::getId).toList()) {
            try {
                dailyCheckinTaskService.createTodayTasksForUser(userId);
            } catch (Exception e) {
                log.warn("[오늘 task 생성] 실패 userId={}: {}", userId, e.getMessage());
            }
        }
        log.info("[오늘 task 생성] 완료");
    }

    /**
     * 00:10
     * AI 감독관 자동 스캔
     */
    @Scheduled(cron = "0 10 0 * * ?", zone = "Asia/Seoul")
    public void aiInterventionScan() {
        log.info("[AI 감독관] 자동 스캔 시작");
        aiInterventionService.scanAndIntervene();
    }

    /**
     * 08:00
     * 모닝 브리핑
     */
    @Scheduled(cron = "0 0 8 * * ?", zone = "Asia/Seoul")
    public void morningBriefing() {
        log.info("[모닝 브리핑] 시작 - {}", LocalDate.now());

        List<User> allUsers = userRepository.findAll();
        int briefingCount = 0;

        for (User user : allUsers) {
            List<Action> activeActions = actionRepository.findByUserIdAndStatus(user.getId(), ACTIVE);

            if (activeActions.isEmpty()) {
                continue;
            }

            int todayTaskCount = dailyCheckinTaskRepository
                    .findByUserIdAndTaskDateOrderByCreatedAtAsc(user.getId(), LocalDate.now())
                    .size();
            if (todayTaskCount == 0) {
                continue;
            }

            log.info("모닝 브리핑 → {} | 오늘 task {}개 | 🔥 {}일 연속",
                    user.getUsername(),
                    todayTaskCount,
                    user.getCurrentStreak()
            );
            int streak = user.getCurrentStreak() == null ? 0 : user.getCurrentStreak();
            String body = streak > 0
                    ? "오늘 체크인 " + todayTaskCount + "개가 기다리고 있어요 🔥 " + streak + "일 연속 중!"
                    : "오늘 체크인 " + todayTaskCount + "개가 기다리고 있어요. 첫 칸부터 채워 볼까요?";
            try {
                if (notificationCommandService.remindCheckin(user, "오늘 레이스를 달려볼까요?", body)) {
                    briefingCount++;
                }
            } catch (Exception e) {
                log.warn("[모닝 브리핑] 알림 실패 userId={}: {}", user.getId(), e.getMessage());
            }
        }

        log.info("[모닝 브리핑] 완료 — {}명에게 발송", briefingCount);
    }

    /**
     * 22:00
     * 아직 오늘 task를 하나도 완료하지 않은 사용자에게 경고
     */
    @Scheduled(cron = "0 0 22 * * ?", zone = "Asia/Seoul")
    public void pitStopWarning() {
        log.info("[피트인 경고] 시작 - {}", LocalDate.now());

        LocalDate today = LocalDate.now();
        List<User> allUsers = userRepository.findAll();
        int warningCount = 0;

        for (User user : allUsers) {
            List<DailyCheckinTask> todayTasks =
                    dailyCheckinTaskRepository.findByUserIdAndTaskDateOrderByCreatedAtAsc(user.getId(), today);

            if (todayTasks.isEmpty()) {
                continue;
            }

            boolean completedAny = todayTasks.stream()
                    .anyMatch(task -> task.getStatus() == ActionTaskStatusType.COMPLETED);

            if (!completedAny) {
                log.info("피트인 경고 → {} | 오늘 아직 체크인 없음 | 에너지 {}",
                        user.getUsername(),
                        user.getEnergy()
                );
                try {
                    if (notificationCommandService.remindCheckin(user,
                            "오늘 체크인을 아직 안 했어요",
                            "자기 전에 딱 한 번만 완료 꾹! 눌러볼까요?")) {
                        warningCount++;
                    }
                } catch (Exception e) {
                    log.warn("[피트인 경고] 알림 실패 userId={}: {}", user.getId(), e.getMessage());
                }
            }
        }

        log.info("[피트인 경고] 완료 — {}명에게 발송", warningCount);
    }

    /**
     * 매 1분
     * 예약된 지연 작업 실행
     */
    @Scheduled(cron = "0 * * * * ?", zone = "Asia/Seoul")
    @Transactional
    public void processDelayedTasks() {
        List<DelayedRaceTask> dueTasks = delayedRaceTaskRepository
                .findByStatusAndScheduledAtBefore(TaskStatus.SCHEDULED, LocalDateTime.now());

        if (dueTasks.isEmpty()) {
            return;
        }

        log.info("[지연 작업] {}개 실행 시작", dueTasks.size());

        for (DelayedRaceTask task : dueTasks) {
            try {
                executeTask(task);
                task.setStatus(TaskStatus.EXECUTED);
                task.setExecutedAt(LocalDateTime.now());

                log.info("지연 작업 완료: {} → {}",
                        task.getTaskType(), task.getUser().getUsername());
            } catch (Exception e) {
                task.setRetryCount(task.getRetryCount() + 1);
                task.setLastError(e.getMessage());

                if (!task.canRetry()) {
                    task.setStatus(TaskStatus.FAILED);
                    log.error("지연 작업 최종 실패: {} → {}",
                            task.getTaskType(), task.getUser().getUsername());
                } else {
                    task.setScheduledAt(LocalDateTime.now().plusMinutes(5));
                    log.warn("지연 작업 재시도 예약: {} ({}/{}회)",
                            task.getTaskType(),
                            task.getRetryCount(),
                            task.getMaxRetries());
                }
            }

            delayedRaceTaskRepository.save(task);
        }
    }

    /**
     * 복귀 모드 예약
     */
    private void scheduleRecoveryMode(User user) {
        boolean alreadyScheduled = delayedRaceTaskRepository
                .existsByUserIdAndTaskTypeAndStatus(
                        user.getId(),
                        TaskType.RECOVERY_MODE,
                        TaskStatus.SCHEDULED
                );

        if (alreadyScheduled) {
            return;
        }

        DelayedRaceTask task = DelayedRaceTask.builder()
                .user(user)
                .taskType(TaskType.RECOVERY_MODE)
                .scheduledAt(LocalDateTime.now().plusDays(3))
                .build();

        delayedRaceTaskRepository.save(task);
        log.info("복귀 모드 예약: {} → 3일 후 실행", user.getUsername());
    }

    private void executeTask(DelayedRaceTask task) {
        switch (task.getTaskType()) {
            case RECOVERY_MODE -> executeRecoveryMode(task);
            case APPROVAL_REMINDER -> executeApprovalReminder(task);
        }
    }

    private void executeRecoveryMode(DelayedRaceTask task) {
        User user = task.getUser();
        user.setRecoveryMode(true);
        userRepository.save(user);

        log.info("복귀 모드 활성화: {} | 차고에 먼지가 쌓였어요...", user.getUsername());
    }

    private void executeApprovalReminder(DelayedRaceTask task) {
        log.info("승인 리마인더: {}", task.getUser().getUsername());
    }
}
