package com.checkinclub.checkinclub_back.domain.personal.action.service;

import com.checkinclub.checkinclub_back.domain.ai.coach.design.GoalDesignBrain;
import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarScheduleService;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.service.DailyCheckinTaskService;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.userContext.service.UserContextService;
import com.checkinclub.checkinclub_back.infra.ollama.OllamaAIService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ActionDetailTaskTest {
    @Mock ActionRepository actions;
    @Mock GoalRepository goals;
    @Mock CheckInRepository checkins;
    @Mock DailyCheckinTaskRepository dailyTasks;
    @Mock DailyCheckinTaskService dailyTaskService;
    @Mock OllamaAIService ai;
    @Mock NotificationCommandService notifications;
    @Mock UserContextService context;
    @Mock CalendarScheduleService calendar;
    @Mock GoalDesignBrain brain;

    @Test
    void actionDetailCreatesTodaysTaskBeforeReturningItsId() {
        LocalDate todayKst = LocalDate.now(ZoneId.of("Asia/Seoul"));
        User user = User.builder().id(2L).build();
        Goal goal = Goal.builder().id(1L).title("걷기").user(user).build();
        Action action = Action.builder().id(3L).title("스트레칭").goal(goal).user(user)
                .status(ActionStatus.ACTIVE).build();
        DailyCheckinTask task = DailyCheckinTask.builder().id(4L).build();

        when(actions.findById(3L)).thenReturn(Optional.of(action));
        when(checkins.findByActionIdAndUserIdAndCheckinDate(3L, 2L, todayKst))
                .thenReturn(Optional.empty());
        when(dailyTasks.findAllByActionIdAndUserIdAndTaskDate(3L, 2L, todayKst))
                .thenReturn(List.of(task));
        when(checkins.findByActionIdOrderByCheckinDateDesc(3L)).thenReturn(List.of());

        ActionService service = new ActionService(actions, goals, checkins, dailyTasks, dailyTaskService,
                new ObjectMapper(), ai, notifications, context, calendar, brain);
        assertThat(service.getActionDetail(3L, 2L).getTodayTaskId()).isEqualTo(4L);
        InOrder order = inOrder(dailyTaskService, dailyTasks);
        order.verify(dailyTaskService).createTodayTasksForUser(2L);
        order.verify(dailyTasks).findAllByActionIdAndUserIdAndTaskDate(3L, 2L, todayKst);
    }
}
