package com.checkinclub.checkinclub_back.domain.personal.calendar.service;

import com.checkinclub.checkinclub_back.domain.personal.calendar.entity.*;
import com.checkinclub.checkinclub_back.domain.personal.calendar.repository.*;
import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarConnectionStatus;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.global.crypto.EncryptedStringConverter;
import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.*;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarScheduleStatus;
import com.checkinclub.checkinclub_back.infra.google.GoogleOAuthClient.GoogleIdentity;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.*;
import org.springframework.transaction.annotation.*;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.jdbc.core.JdbcTemplate;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.*;
import static org.junit.jupiter.api.Assertions.*;

@DataJpaTest(showSql = false, properties = {
        "spring.datasource.url=jdbc:h2:mem:calendar;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa",
        "spring.datasource.password=", "spring.jpa.hibernate.ddl-auto=create-drop",
        "logging.level.org.hibernate.SQL=OFF",
        "google.calendar.token-encryption-key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=" })
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
@Import({CalendarPersistenceService.class, CalendarScheduleService.class, EncryptedStringConverter.class})
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class CalendarPersistenceIntegrationTest {
    @Autowired CalendarPersistenceService persistence;
    @Autowired CalendarConnectionRepository connections;
    @Autowired CalendarOAuthRequestRepository requests;
    @Autowired CalendarScheduleRepository scheduleRepository;
    @Autowired CalendarScheduleService schedules;
    @Autowired ActionRepository actions;
    @Autowired GoalRepository goals;
    @Autowired UserRepository users;
    @Autowired PlatformTransactionManager transactionManager;
    @Autowired JdbcTemplate jdbc;
    @MockBean NotificationCommandService notifications;
    Long userId;

    @BeforeEach void setup() {
        User user = users.saveAndFlush(User.builder().username("calendar-" + java.util.UUID.randomUUID())
                .email(java.util.UUID.randomUUID() + "@example.test").passwordHash("test-only")
                .nickname("test").role("USER").status("ACTIVE").build());
        userId = user.getId();
        connections.saveAndFlush(CalendarConnection.builder().user(user).refreshToken("dummy-refresh-token").build());
    }

    @AfterEach void cleanup() {
        jdbc.update("delete from calendar_schedule where action_id in (select action_id from actions where user_id = ?)", userId);
        jdbc.update("delete from actions where user_id = ?", userId);
        jdbc.update("delete from goals where user_id = ?", userId);
        connections.findByUserId(userId).ifPresent(connections::delete);
        jdbc.update("delete from calendar_oauth_request where user_id = ?", userId);
        users.deleteById(userId);
    }

    @Test void failureStateCommitsEvenWhenGoalTransactionRollsBack() {
        CalendarCredentials credentials = persistence.readCredentials(userId).orElseThrow();
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            persistence.markError(credentials);
            status.setRollbackOnly();
        });
        assertEquals(CalendarConnectionStatus.ERROR, connections.findByUserId(userId).orElseThrow().getStatus());
    }

    @Test void syncFailureStillConsumesManualRateLimit() {
        CalendarCredentials credentials = persistence.beginSync(userId, false);
        persistence.markError(credentials);
        assertThrows(ResponseStatusException.class, () -> persistence.beginSync(userId, false));
    }

    @Test void oauthRequestCanOnlyBeConsumedOnceAndVerifierIsEncrypted() {
        CalendarOAuthRequest request = CalendarOAuthRequest.builder().nonce(java.util.UUID.randomUUID().toString())
                .userId(userId).codeVerifier("dummy-pkce-verifier").expiresAt(Instant.now().plusSeconds(600)).build();
        persistence.saveOAuthRequest(request);
        String stored = jdbc.queryForObject("select code_verifier from calendar_oauth_request where nonce = ?",
                String.class, request.getNonce());
        assertNotEquals("dummy-pkce-verifier", stored);
        assertTrue(stored.startsWith("v1:"));
        assertEquals("dummy-pkce-verifier", persistence.consumeOAuthRequest(request.getNonce(), userId).getCodeVerifier());
        assertThrows(ResponseStatusException.class, () -> persistence.consumeOAuthRequest(request.getNonce(), userId));
    }

    @Test void candidateDraftIsQueuedOnlyAfterCourseIsConfirmed() {
        persistence.saveConnection(userId, new GoogleIdentity("google-test", "test@example.test"), "token", true);
        persistence.updateSettings(userId, true);
        Action action = createDraftAction();
        schedules.confirmGoal(action.getGoal().getId());
        assertEquals(CalendarScheduleStatus.DRAFT, scheduleRepository.findByActionId(action.getId()).getFirst().getStatus());
        action.setStatus(ActionStatus.ACTIVE);
        actions.saveAndFlush(action);
        Goal goal = action.getGoal();
        goal.setStatus(GoalStatus.GOAL_ACTIVE);
        goals.saveAndFlush(goal);
        schedules.confirmGoal(goal.getId());
        CalendarSchedule stored = scheduleRepository.findByActionId(action.getId()).getFirst();
        assertEquals(CalendarScheduleStatus.PENDING, stored.getStatus());
        assertTrue(schedules.claim(stored.getId()).isPresent());
    }

    @Test void removingCandidateCleansItsDraftScheduleBeforeDeletingParent() {
        Action action = createDraftAction();
        schedules.discardCandidateSchedules(action.getGoal().getId());
        actions.deleteById(action.getId());
        assertTrue(scheduleRepository.findByActionId(action.getId()).isEmpty());
    }

    @Test void concurrentManualSyncOnlyAllowsOneRequest() throws Exception {
        try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
            Callable<Boolean> attempt = () -> {
                try { persistence.beginSync(userId, false); return true; }
                catch (ResponseStatusException e) { assertEquals(429, e.getStatusCode().value()); return false; }
            };
            List<Future<Boolean>> attempts = executor.invokeAll(List.of(attempt, attempt));
            int accepted = 0;
            for (Future<Boolean> attemptResult : attempts) if (attemptResult.get()) accepted++;
            assertEquals(1, accepted);
        }
    }

    private Action createDraftAction() {
        LocalDate tomorrow = LocalDate.now(CalendarSummarizer.SEOUL).plusDays(1);
        Goal goal = goals.saveAndFlush(Goal.builder().user(users.findById(userId).orElseThrow())
                .title("Test goal").goalType(GoalType.TYPE_D).status(GoalStatus.GOAL_READY)
                .startDate(tomorrow).targetDate(tomorrow.plusDays(7)).build());
        Action action = actions.saveAndFlush(Action.builder().goal(goal).user(goal.getUser())
                .title("Read").status(ActionStatus.CANDIDATE).build());
        schedules.captureSuggestions(action, new ObjectMapper().valueToTree(Map.of("calendarSchedule", List.of(Map.of(
                "startsAt", tomorrow + "T09:00:00+09:00", "endsAt", tomorrow + "T09:30:00+09:00")))));
        return action;
    }
}
