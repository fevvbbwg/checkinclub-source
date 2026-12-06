package com.checkinclub.checkinclub_back.domain.personal.checkin.service;

import com.checkinclub.checkinclub_back.domain.ai.memory.event.CheckInCompletedEvent;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarScheduleService;
import com.checkinclub.checkinclub_back.domain.exp.ExpGainResult;
import com.checkinclub.checkinclub_back.domain.exp.ExpService;
import com.checkinclub.checkinclub_back.domain.exp.ExpSource;
import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionKind;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.request.CheckInRequest;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.CheckInFeedResponse;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.CheckInResponse;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckInReaction;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.CheckInDifficulty;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.CheckInStatus;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInCommentRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInReactionRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalType;
import com.checkinclub.checkinclub_back.domain.personal.goal.service.GoalProgressService;
import com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.port.CrewDirectory;
import com.checkinclub.checkinclub_back.domain.test.MinioService;
import com.checkinclub.checkinclub_back.domain.ai.coach.checkin.CheckinFeedbackCoach;
import com.checkinclub.checkinclub_back.domain.ai.coach.checkin.CheckinFeedbackWriter;
import org.springframework.context.ApplicationEventPublisher;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Slf4j
@RequiredArgsConstructor
@Transactional
public class CheckInService {

    private static final String LIKE_EMOJI = "\u2764\uFE0F";

    private final CheckInRepository checkInRepository;
    private final CheckInReactionRepository checkInReactionRepository;
    private final CheckInCommentRepository checkInCommentRepository;
    private final DailyCheckinTaskRepository dailyCheckinTaskRepository;
    private final DailyCheckinTaskService dailyCheckinTaskService;
    private final UserRepository userRepository;
    private final GoalProgressService goalProgressService;
    private final CheckinFeedbackCoach checkinFeedbackCoach;
    private final MinioService minioService;
    private final CrewDirectory crewDirectory;
    private final NotificationCommandService notificationCommandService;
    private final ExpService expService;
    private final CalendarScheduleService calendarScheduleService;
    private final ApplicationEventPublisher eventPublisher;

    public CheckInResponse doCheckIn(Long taskId, Long userId, CheckInRequest request, MultipartFile image) {
        DailyCheckinTask task = dailyCheckinTaskService.getTask(taskId);
        validateTaskOwner(task, userId);
        validateTaskNotCompleted(taskId, task);
        validateCrewInProgress(task);

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "사용자를 찾을 수 없습니다."));

        Action action = task.getAction();
        validateMeasurementInput(action, request);

        String uploadedImageUrl = null;
        if (image != null && !image.isEmpty()) {
            uploadedImageUrl = minioService.uploadFile(image);
        }

        CheckIn checkIn = createCheckIn(
                task,
                action,
                user,
                request,
                null,
                uploadedImageUrl
        );
        CheckIn savedCheckIn = checkInRepository.save(checkIn);

        task.complete();
        dailyCheckinTaskRepository.save(task);

        action.recordCheckIn(true);
        updateActionAfterCheckIn(action);

        if (action.getKind() == ActionKind.MEASUREMENT) {
            goalProgressService.applyMeasurementValue(action, request.getValueReported());
        }

        if (action.getGoal() != null && action.getGoal().getGoalType() == GoalType.TYPE_D) {
            goalProgressService.handleTypeDSuccessIfDailyGoalCompleted(
                    action.getGoal(),
                    userId,
                    task.getTaskDate()
            );
        }
        if (action.getGoal() != null) {
            goalProgressService.recalculateGoalRate(action.getGoal());
        }

        // 기존 기본 스탯 보상 처리
        rewardUser(user);

        // 일일 체크인 성공 시 10 EXP 지급 및 레벨업 시스템 가동
        ExpGainResult expResult = expService.gainExp(user, 10, ExpSource.DAILY_CHECK_IN);

        notifyCrewMembers(user, action.getGoal().getCrewId());
        calendarScheduleService.markCheckedIn(action.getId(), task.getTaskDate());
        boolean paceDown = calendarScheduleService.isHeavyDay(userId, task.getTaskDate());
        long remainingToday = countRemainingToday(user, task, paceDown);
        notifyRemainingToday(user, task, remainingToday);
        String aiFeedback = checkinFeedbackCoach.write(userId, savedCheckIn.getId(), new CheckinFeedbackWriter.Done(
                action.getTitle(), action.getKind() == ActionKind.MEASUREMENT, request.getValueReported(),
                request.getNote(), action.getCurrentStreak(), remainingToday));
        savedCheckIn.setAiFeedback(aiFeedback);
        eventPublisher.publishEvent(new CheckInCompletedEvent(userId, task.getId()));

        log.info("체크인 완료: {} -> {}일 연속, 현재 차량 레벨: {}", action.getTitle(), action.getCurrentStreak(), user.getVehicleLevel());

        return CheckInResponse.builder()
                .checkInId(savedCheckIn.getId())
                .taskId(task.getId())
                .actionTitle(action.getTitle())
                .actionKind(action.getKind().name())
                .aiFeedback(aiFeedback)
                .currentStreak(action.getCurrentStreak())
                .distanceEarned(savedCheckIn.getDistanceEarned())
                .goalCompletionRate(action.getGoal().getCompletionRate().doubleValue())
                .expGained(expResult.getExpGained())
                .totalExp(expResult.getTotalExp())
                .isVehicleUpgraded(expResult.isVehicleUpgraded())
                .newVehicleLevel(expResult.getNewVehicleLevel())
                .newVehicleName(expResult.getNewVehicleName())
                .remainingTodayTasks((int) remainingToday)
                .paceDown(paceDown)
                .build();
    }

    // 오늘 남은 할 일 — 0 이면 앱이 '오늘 몫 완주' 축하를 크게 띄운다
    // 캘린더가 꽉 찬 날엔 워밍업(첫 단계)만 오늘 몫으로 센다
    private long countRemainingToday(User user, DailyCheckinTask justDone, boolean paceDown) {
        return dailyCheckinTaskRepository
                .findByUserIdAndTaskDateOrderByCreatedAtAsc(user.getId(), justDone.getTaskDate())
                .stream()
                .filter(t -> !t.isCompleted())
                .filter(t -> !paceDown || Integer.valueOf(1).equals(t.getAction().getSequenceOrder()))
                .count();
    }

    private void validateCrewInProgress(DailyCheckinTask task) {
        if (!crewDirectory.isRaceInProgress(task.getGoal().getCrewId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "레이스가 공식적으로 시작된 뒤 체크인을 진행할 수 있습니다.");
        }
    }

    private void validateTaskOwner(DailyCheckinTask task, Long userId) {
        if (!task.getUser().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인의 체크인 항목만 수행할 수 있습니다.");
        }
    }

    private void validateTaskNotCompleted(Long taskId, DailyCheckinTask task) {
        if (task.isCompleted()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "이미 완료된 체크인입니다.");
        }

        checkInRepository.findByTaskId(taskId)
                .ifPresent(c -> {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "이미 완료된 체크인입니다.");
                });
    }

    private void validateMeasurementInput(Action action, CheckInRequest request) {
        if (action.getKind() != ActionKind.MEASUREMENT) {
            return;
        }

        if (request == null || request.getValueReported() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "측정형 체크인에는 valueReported가 필요합니다.");
        }
    }

    private CheckIn createCheckIn(
            DailyCheckinTask task,
            Action action,
            User user,
            CheckInRequest request,
            String aiFeedback,
            String uploadedImageUrl
    ) {
        return CheckIn.builder()
                .task(task)
                .action(action)
                .user(user)
                .checkinDate(task.getTaskDate())
                .valueReported(request != null ? request.getValueReported() : null)
                .note(request != null ? request.getNote() : null)
                .proofImageUrl(uploadedImageUrl)
                .aiFeedback(aiFeedback)
                .status(CheckInStatus.VERIFIED)
                .distanceEarned(10L)
                .build();
    }

    private void updateActionAfterCheckIn(Action action) {
        action.setNextCheckinDue(
                java.time.LocalDateTime.now()
                        .plusDays(1)
                        .withHour(23)
                        .withMinute(59)
                        .withSecond(0)
        );
    }

    private void rewardUser(User user) {
        user.completeRace(10L);
        userRepository.save(user);
    }

    private void notifyRemainingToday(User user, DailyCheckinTask justDone, long remaining) {
        try {
            String title;
            String body;
            if (remaining <= 0) {
                title = "오늘 체크인 모두 완료! 🏁";
                body = "오늘 할 체크인을 전부 끝냈어요. 최고의 페이스예요!";
            } else {
                title = "체크인 " + remaining + "개 남았어요";
                body = "'" + justDone.getTitle() + "' 완료! 오늘 남은 체크인 " + remaining + "개를 마저 달려볼까요?";
            }
            notificationCommandService.notify(
                    user,
                    NotificationType.CHECKIN_STATUS,
                    title,
                    body,
                    "/main/MainScreen"
            );
        } catch (Exception e) {
            log.warn("남은 체크인 알림 생성 실패: {}", e.getMessage());
        }
    }

    private void notifyCrewMembers(User actor, Long crewId) {
        List<Long> recipientIds = crewDirectory.findMemberUserIds(crewId).stream()
                .filter(id -> !id.equals(actor.getId()))
                .toList();
        if (recipientIds.isEmpty()) {
            return;
        }

        for (User recipient : userRepository.findAllById(recipientIds)) {
            notificationCommandService.notify(
                    recipient,
                    NotificationType.CHECKIN_CREATED,
                    "크루원이 체크인했어요",
                    actor.getNickname() + "님이 오늘 레이스에 완주했어요",
                    "/main/MainScreen"
            );
        }
    }

    public void rateDifficulty(Long checkInId, Long userId, CheckInDifficulty difficulty) {
        CheckIn checkIn = checkInRepository.findById(checkInId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CHECKIN_NOT_FOUND));
        if (!checkIn.getUser().getId().equals(userId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }
        checkIn.setDifficulty(difficulty);
    }

    @Transactional(readOnly = true)
    public List<CheckInFeedResponse> getCheckInHistory(Long userId) {
        List<CheckIn> checkIns = checkInRepository.findByUserIdOrderByCreatedAtDesc(userId);
        Map<Long, Long> eventIds = checkinFeedbackCoach.eventIdsOf(checkIns.stream().map(CheckIn::getId).toList());
        return checkIns.stream()
                .map(c -> {
                    CheckInFeedResponse r = CheckInFeedResponse.from(c);
                    r.setEventId(eventIds.get(c.getId()));
                    return r;
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CheckInFeedResponse> getCheckInFeed(Long userId, String filter) {
        List<CheckIn> checkIns;
        if (filter == null || filter.isBlank() || filter.equalsIgnoreCase("ALL")) {
            checkIns = checkInRepository.findByUserIdOrderByCreatedAtDesc(userId);
        } else {
            ActionKind kind = ActionKind.valueOf(filter.toUpperCase());
            checkIns = checkInRepository.findByUserIdAndAction_KindOrderByCreatedAtDesc(userId, kind);
        }
        return checkIns.stream().map(CheckInFeedResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<CheckInFeedResponse> getCrewFeed(Long crewId, Long userId) {
        List<CheckIn> checkIns = checkInRepository.findByAction_Goal_CrewIdOrderByCreatedAtDesc(crewId);
        List<Long> checkInIds = checkIns.stream().map(CheckIn::getId).toList();

        Map<Long, Map<String, Integer>> reactionCountsMap =
                (checkInIds.isEmpty() ? List.<Object[]>of() : checkInReactionRepository.countByCheckInIdsGroupByEmoji(checkInIds)).stream()
                        .collect(Collectors.groupingBy(
                                row -> (Long) row[0],
                                Collectors.toMap(row -> (String) row[1], row -> ((Long) row[2]).intValue())
                        ));

        Map<Long, List<String>> myReactionsMap =
                (checkInIds.isEmpty() ? java.util.Collections.<CheckInReaction>emptyList() : checkInReactionRepository.findByCheckInIdInAndUserId(checkInIds, userId)).stream()
                        .collect(Collectors.groupingBy(
                                (CheckInReaction r) -> r.getCheckIn().getId(),
                                Collectors.mapping(
                                        (CheckInReaction r) -> r.getEmoji(),
                                        Collectors.toList())
                        ));

        Map<Long, Integer> commentCountsMap =
                (checkInIds.isEmpty() ? List.<Object[]>of() : checkInCommentRepository.countByCheckInIds(checkInIds)).stream()
                        .collect(Collectors.toMap(
                                row -> (Long) row[0],
                                row -> ((Long) row[1]).intValue()
                        ));

        return checkIns.stream()
                .map(checkIn -> {
                    CheckInFeedResponse response = CheckInFeedResponse.from(checkIn);
                    Map<String, Integer> reactions = reactionCountsMap.getOrDefault(checkIn.getId(), Map.of());
                    List<String> myReactions = myReactionsMap.getOrDefault(checkIn.getId(), List.of());
                    response.setReactionCounts(reactions);
                    response.setMyReactions(myReactions);
                    response.setLikeCount(reactions.getOrDefault(LIKE_EMOJI, 0));
                    response.setLikedByMe(myReactions.contains(LIKE_EMOJI));
                    response.setCommentCount(commentCountsMap.getOrDefault(checkIn.getId(), 0));
                    return response;
                })
                .toList();
    }

    // --- 관리자(Admin) 전용 서비스 메서드 ---

    @Transactional(readOnly = true)
    public Page<CheckInFeedResponse> getAdminCheckInList(String filter, Pageable pageable) {
        Page<CheckIn> checkIns;
        if (filter == null || filter.isBlank() || filter.equalsIgnoreCase("ALL")) {
            checkIns = checkInRepository.findAll(pageable);
        } else {
            ActionKind kind = ActionKind.valueOf(filter.toUpperCase());
            checkIns = checkInRepository.findByAction_Kind(kind, pageable);
        }
        List<Long> checkInIds = checkIns.getContent().stream().map(CheckIn::getId).toList();
        Map<Long, Map<String, Integer>> reactionCountsMap =
                (checkInIds.isEmpty() ? List.<Object[]>of() : checkInReactionRepository.countByCheckInIdsGroupByEmoji(checkInIds)).stream()
                        .collect(Collectors.groupingBy(
                                row -> (Long) row[0],
                                Collectors.toMap(row -> (String) row[1], row -> ((Long) row[2]).intValue())
                        ));
        Map<Long, Integer> commentCountsMap =
                (checkInIds.isEmpty() ? List.<Object[]>of() : checkInCommentRepository.countByCheckInIds(checkInIds)).stream()
                        .collect(Collectors.toMap(
                                row -> (Long) row[0],
                                row -> ((Long) row[1]).intValue()
                        ));

        return checkIns.map(checkIn -> {
            CheckInFeedResponse response = CheckInFeedResponse.from(checkIn);
            Map<String, Integer> reactions = reactionCountsMap.getOrDefault(checkIn.getId(), Map.of());
            response.setReactionCounts(reactions);
            response.setLikeCount(reactions.getOrDefault(LIKE_EMOJI, 0));
            response.setCommentCount(commentCountsMap.getOrDefault(checkIn.getId(), 0));
            return response;
        });
    }

    @Transactional(readOnly = true)
    public Page<CheckInFeedResponse> getAdminUserCheckIns(Long userId, Pageable pageable) {
        Page<CheckIn> checkIns = checkInRepository.findAllByUserIdOrderByCreatedAtDesc(userId, pageable);
        List<Long> checkInIds = checkIns.getContent().stream().map(CheckIn::getId).toList();
        Map<Long, Map<String, Integer>> reactionCountsMap =
                (checkInIds.isEmpty() ? List.<Object[]>of() : checkInReactionRepository.countByCheckInIdsGroupByEmoji(checkInIds)).stream()
                        .collect(Collectors.groupingBy(
                                row -> (Long) row[0],
                                Collectors.toMap(row -> (String) row[1], row -> ((Long) row[2]).intValue())
                        ));
        Map<Long, Integer> commentCountsMap =
                (checkInIds.isEmpty() ? List.<Object[]>of() : checkInCommentRepository.countByCheckInIds(checkInIds)).stream()
                        .collect(Collectors.toMap(row -> (Long) row[0], row -> ((Long) row[1]).intValue()));

        return checkIns.map(checkIn -> {
            CheckInFeedResponse response = CheckInFeedResponse.from(checkIn);
            Map<String, Integer> reactions = reactionCountsMap.getOrDefault(checkIn.getId(), Map.of());
            response.setReactionCounts(reactions);
            response.setLikeCount(reactions.getOrDefault(LIKE_EMOJI, 0));
            response.setCommentCount(commentCountsMap.getOrDefault(checkIn.getId(), 0));
            return response;
        });
    }

    @Transactional(readOnly = true)
    public Page<CheckInFeedResponse> getAdminCrewCheckIns(Long crewId, Pageable pageable) {
        Page<CheckIn> checkIns = checkInRepository.findAllByAction_Goal_CrewIdOrderByCreatedAtDesc(crewId, pageable);
        List<Long> checkInIds = checkIns.getContent().stream().map(CheckIn::getId).toList();
        Map<Long, Map<String, Integer>> reactionCountsMap =
                (checkInIds.isEmpty() ? List.<Object[]>of() : checkInReactionRepository.countByCheckInIdsGroupByEmoji(checkInIds)).stream()
                        .collect(Collectors.groupingBy(row -> (Long) row[0], Collectors.toMap(row -> (String) row[1], row -> ((Long) row[2]).intValue())));
        Map<Long, Integer> commentCountsMap =
                (checkInIds.isEmpty() ? List.<Object[]>of() : checkInCommentRepository.countByCheckInIds(checkInIds)).stream()
                        .collect(Collectors.toMap(row -> (Long) row[0], row -> ((Long) row[1]).intValue()));
        return checkIns.map(checkIn -> {
            CheckInFeedResponse response = CheckInFeedResponse.from(checkIn);
            Map<String, Integer> reactions = reactionCountsMap.getOrDefault(checkIn.getId(), Map.of());
            response.setReactionCounts(reactions);
            response.setLikeCount(reactions.getOrDefault(LIKE_EMOJI, 0));
            response.setCommentCount(commentCountsMap.getOrDefault(checkIn.getId(), 0));
            return response;
        });
    }

    @Transactional(readOnly = true)
    public CheckInFeedResponse getAdminCheckInDetail(Long checkInId) {
        CheckIn checkIn = checkInRepository.findById(checkInId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "체크인을 찾을 수 없습니다."));
        List<Long> checkInIds = List.of(checkInId);
        Map<String, Integer> reactions = checkInReactionRepository.countByCheckInIdsGroupByEmoji(checkInIds).stream()
                .collect(Collectors.toMap(row -> (String) row[1], row -> ((Long) row[2]).intValue()));
        int commentCount = checkInCommentRepository.countByCheckInIds(checkInIds).stream()
                .filter(row -> ((Long) row[0]).equals(checkInId))
                .mapToInt(row -> ((Long) row[1]).intValue())
                .findFirst().orElse(0);
        CheckInFeedResponse response = CheckInFeedResponse.from(checkIn);
        response.setReactionCounts(reactions);
        response.setLikeCount(reactions.getOrDefault(LIKE_EMOJI, 0));
        response.setCommentCount(commentCount);
        return response;
    }

    public void deleteCheckInByAdmin(Long checkInId) {
        CheckIn checkIn = checkInRepository.findById(checkInId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "존재하지 않는 체크인입니다."));
        checkInRepository.delete(checkIn);
    }
}
