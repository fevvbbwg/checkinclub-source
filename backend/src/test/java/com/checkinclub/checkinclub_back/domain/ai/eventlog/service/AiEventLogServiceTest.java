package com.checkinclub.checkinclub_back.domain.ai.eventlog.service;

import com.checkinclub.checkinclub_back.domain.ai.brain.BrainPurpose;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.entity.AiEventLog;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.enums.AiOutcome;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.repository.AiEventLogRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AiEventLogServiceTest {

    @Mock AiEventLogRepository events;
    @Mock UserRepository users;
    @Mock DailyCheckinTaskRepository tasks;
    @Mock PlatformTransactionManager transactionManager;

    AiEventLogService service;

    private static final ContextBundle CONTEXT = new ContextBundle(List.of(), List.of());

    @BeforeEach
    void setUp() {
        service = new AiEventLogService(events, users, tasks, transactionManager);
    }

    private static AiEventLog chatAt(Long userId, LocalDateTime createdAt) {
        AiEventLog event = AiEventLog.builder().userId(userId).purpose(BrainPurpose.CHAT).promptVersion("v").build();
        ReflectionTestUtils.setField(event, "createdAt", createdAt);
        return event;
    }

    @Test
    void 답변_뒤_6시간_안에_체크인했는지로_결과를_잇는다() {
        LocalDateTime now = LocalDateTime.of(2026, 11, 8, 15, 15);
        AiEventLog acted = chatAt(1L, now.minusHours(7));
        AiEventLog idle = chatAt(2L, now.minusHours(8));
        when(events.findByPurposeInAndOutcomeIsNullAndCreatedAtBetween(List.of(BrainPurpose.CHAT, BrainPurpose.BRIEFING), now.minusDays(7), now.minusHours(6)))
                .thenReturn(List.of(acted, idle));
        when(tasks.existsByUserIdAndCompletedAtBetween(1L, now.minusHours(7), now.minusHours(1))).thenReturn(true);
        when(tasks.existsByUserIdAndCompletedAtBetween(2L, now.minusHours(8), now.minusHours(2))).thenReturn(false);

        int linked = service.linkOutcomes(now);

        assertThat(linked).isEqualTo(2);
        assertThat(acted.getOutcome()).isEqualTo(AiOutcome.COMPLETED);
        assertThat(idle.getOutcome()).isEqualTo(AiOutcome.NOT_COMPLETED);
        assertThat(acted.getOutcomeAt()).isEqualTo(now);
    }

    @Test
    void 기록할_때의_학습_동의를_함께_남긴다() {
        when(transactionManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        User user = new User();
        user.setAiTrainingConsent(true);
        when(users.findById(1L)).thenReturn(Optional.of(user));
        when(events.save(any())).thenAnswer(inv -> {
            AiEventLog e = inv.getArgument(0);
            ReflectionTestUtils.setField(e, "id", 42L);
            return e;
        });

        Long id = service.record(new AiEventLogService.AiCall(BrainPurpose.CHAT, 1L, "chat-v", "질문", CONTEXT, "답", 120, "AI_CHAT_MESSAGE", 9L));

        ArgumentCaptor<AiEventLog> saved = ArgumentCaptor.forClass(AiEventLog.class);
        verify(events).save(saved.capture());
        assertThat(id).isEqualTo(42L);
        assertThat(saved.getValue().isTrainingConsent()).isTrue();
        assertThat(saved.getValue().getRelatedId()).isEqualTo(9L);
    }

    @Test
    void 기록에_실패해도_예외를_던지지_않는다() {
        when(transactionManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        when(users.findById(1L)).thenReturn(Optional.empty());
        when(events.save(any())).thenThrow(new IllegalStateException("db down"));

        Long id = service.record(new AiEventLogService.AiCall(BrainPurpose.CHAT, 1L, "chat-v", "질문", CONTEXT, "답", 120, null, null));

        assertThat(id).isNull();
    }
}
