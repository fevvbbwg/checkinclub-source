package com.checkinclub.checkinclub_back.domain.ai.coach.briefing;

import com.checkinclub.checkinclub_back.domain.ai.coach.briefing.BriefingPlanner.Fact;
import com.checkinclub.checkinclub_back.domain.ai.coach.briefing.BriefingPlanner.Input;
import com.checkinclub.checkinclub_back.domain.ai.coach.briefing.BriefingPlanner.Situation;
import com.checkinclub.checkinclub_back.domain.ai.coach.briefing.BriefingPlanner.TaskItem;
import com.checkinclub.checkinclub_back.domain.ai.coach.service.CoachContextService;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryKind;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryStatus;
import com.checkinclub.checkinclub_back.domain.ai.memory.repository.UserMemoryRepository;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarConnectService;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarScheduleService;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.personal.userContext.entity.UserContext;
import com.checkinclub.checkinclub_back.domain.personal.userContext.repository.UserContextRepository;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** 브리핑 규칙에 넣을 값을 한 트랜잭션 안에서 읽는다 */
@Component
@RequiredArgsConstructor
@Slf4j
public class BriefingInputLoader {

    private final DailyCheckinTaskRepository taskRepository;
    private final UserRepository userRepository;
    private final UserContextRepository userContextRepository;
    private final UserMemoryRepository memoryRepository;
    private final CoachContextService coachContextService;
    private final CalendarConnectService calendarConnectService;
    private final CalendarScheduleService calendarScheduleService;

    /** 캘린더 값은 토큰 복호화 실패가 트랜잭션을 깨지 않도록 바깥에서 구해 넘긴다 */
    @Transactional(readOnly = true)
    public Input load(Long userId, LocalDate today, CalendarState calendar) {
        User user = userRepository.findById(userId).orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        List<TaskItem> tasks = taskRepository.findByUserIdAndTaskDateOrderByCreatedAtAsc(userId, today).stream()
                .filter(t -> t.getStatus() != ActionTaskStatusType.SKIPPED)
                .map(BriefingInputLoader::toItem)
                .toList();

        Integer condition = coachContextService.findCondition(userId, today).map(c -> c.getScore()).orElse(null);
        List<Situation> situations = coachContextService.findOpenSituations(userId, today).stream()
                .filter(s -> s.isActiveOn(today))
                .map(s -> new Situation(s.getType(), s.getEndDate()))
                .toList();

        UserContext context = userContextRepository.findByUserId(userId).orElse(null);

        Fact momentum = memoryRepository.findByUserIdAndStatusInOrderByConfidenceDesc(userId, List.of(MemoryStatus.ACTIVE))
                .stream()
                .filter(m -> m.getKind() == MemoryKind.MOMENTUM && m.isUsableOn(today))
                .findFirst()
                .map(m -> new Fact(m.getId(), m.getStatement(),
                        m.getEvidence() == null ? null : String.valueOf(((Map<?, ?>) m.getEvidence()).get("direction"))))
                .orElse(null);

        return new Input(tasks, condition, situations, calendar.connected(), calendar.busyMinutes(),
                context == null ? null : context.getAvailableTime(),
                context == null ? null : context.getHardTime(),
                user.getCurrentStreak() == null ? 0 : user.getCurrentStreak(),
                user.getLongestStreak() == null ? 0 : user.getLongestStreak(),
                momentum);
    }

    public record CalendarState(boolean connected, long busyMinutes) {}

    /** 트랜잭션 밖에서 부른다. 실패하면 연결 안 됨으로 본다 */
    public CalendarState calendar(Long userId, LocalDate today) {
        try {
            if (!calendarConnectService.getStatus(userId).connected()) return new CalendarState(false, 0);
            return new CalendarState(true, calendarScheduleService.busyMinutes(userId, today));
        } catch (Exception e) {
            log.warn("캘린더 상태 확인 실패 userId={} | {}", userId, e.getMessage());
            return new CalendarState(false, 0);
        }
    }

    private static TaskItem toItem(DailyCheckinTask task) {
        var action = task.getAction();
        return new TaskItem(
                task.getId(),
                task.getTitle(),
                task.getGoal() == null ? null : task.getGoal().getTitle(),
                action == null ? null : action.getRationale(),
                action == null ? null : action.getSequenceOrder(),
                task.getStatus() == ActionTaskStatusType.COMPLETED,
                action == null ? null : action.getEstimatedMinutes());
    }
}
