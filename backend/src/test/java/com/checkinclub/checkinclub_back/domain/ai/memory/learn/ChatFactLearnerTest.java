package com.checkinclub.checkinclub_back.domain.ai.memory.learn;

import com.checkinclub.checkinclub_back.domain.ai.eventlog.repository.AiEventLogRepository;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.service.AiEventLogService;
import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryKind;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemorySource;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryStatus;
import com.checkinclub.checkinclub_back.domain.ai.memory.learn.FactMergePolicy.Action;
import com.checkinclub.checkinclub_back.domain.ai.memory.repository.UserMemoryRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.port.LlmPort;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ChatFactLearnerTest {

    @Mock UserRepository users;
    @Mock UserMemoryRepository memories;
    @Mock AiEventLogRepository events;
    @Mock AiEventLogService eventLog;
    @Mock LlmPort llm;
    @Mock PlatformTransactionManager tx;
    @InjectMocks ChatFactLearner learner;

    private static final LocalDate TODAY = LocalDate.now(ZoneId.of("Asia/Seoul"));
    private final User user = new User();

    @BeforeEach
    void setUp() {
        user.setChatLearning(true);
        lenient().when(users.findById(1L)).thenReturn(Optional.of(user));
    }

    private static UserMemory learned(long id, String statement, double confidence) {
        return UserMemory.builder().id(id).userId(1L).kind(MemoryKind.ROUTINE).statement(statement)
                .confidence(confidence).source(MemorySource.AI_EXTRACT).lastSeen(TODAY.minusDays(3))
                .status(UserMemory.statusFor(confidence)).evidence(Map.of("mentions", 1, "messageIds", List.of(10L)))
                .build();
    }

    private void savedGetsId() {
        when(memories.save(any())).thenAnswer(inv -> {
            UserMemory m = inv.getArgument(0);
            ReflectionTestUtils.setField(m, "id", 99L);
            return m;
        });
    }

    @Test
    void 대화에서_배우기를_끄면_AI를_부르지_않는다() {
        user.setChatLearning(false);
        assertThat(learner.learn(1L, 20L, "저는 평일엔 9시에 퇴근해요")).isEmpty();
        verifyNoInteractions(llm, memories, eventLog);
    }

    @Test
    void 건강_이야기는_AI로_보내지도_저장하지도_않는다() {
        assertThat(learner.learn(1L, 20L, "요즘 병원 다니느라 저녁이 힘들어요")).isEmpty();
        verifyNoInteractions(llm, memories, eventLog);
    }

    @Test
    void 하루_한도를_넘으면_부르지_않는다() {
        when(events.countByUserIdAndPurposeAndCreatedAtAfter(eq(1L), any(), any())).thenReturn((long) ChatFactLearner.DAILY_MAX);
        assertThat(learner.learn(1L, 20L, "저는 평일엔 9시에 퇴근해요")).isEmpty();
        verifyNoInteractions(llm);
    }

    @Test
    void 처음_들은_사실은_바로_쓰는_가장_낮은_신뢰도로_저장한다() {
        when(llm.callAiJson(anyString())).thenReturn("""
                {"facts":[{"kind":"ROUTINE","statement":"평일엔 9시에 퇴근해요","temporary":false,"same_as":null,"replaces":null}]}""");
        savedGetsId();

        List<ChatFactLearner.Applied> applied = learner.learn(1L, 20L, "저는 평일엔 9시에 퇴근해요");

        assertThat(applied).extracting(ChatFactLearner.Applied::action).containsExactly(Action.NEW);
        ArgumentCaptor<UserMemory> saved = ArgumentCaptor.forClass(UserMemory.class);
        verify(memories).save(saved.capture());
        UserMemory m = saved.getValue();
        assertThat(m.getSource()).isEqualTo(MemorySource.AI_EXTRACT);
        assertThat(m.getStatus()).isEqualTo(MemoryStatus.ACTIVE);
        assertThat(m.getConfidence()).isEqualTo(FactMergePolicy.NEW_CONFIDENCE);
        assertThat(m.getValidUntil()).isNull();
        assertThat(m.getEvidence()).containsEntry("mentions", 1).containsEntry("messageIds", List.of(20L));
        verify(eventLog).record(argThat(call -> call.context().usedMemoryIds().contains(99L)));
    }

    @Test
    void 같은_말을_다시_들으면_신뢰도를_올린다() {
        UserMemory known = learned(5, "평일엔 9시에 퇴근해요", 0.5);
        when(memories.findByUserIdAndSource(1L, MemorySource.AI_EXTRACT)).thenReturn(List.of(known));
        when(memories.findAllById(List.of(5L))).thenReturn(List.of(known));
        when(llm.callAiJson(anyString())).thenReturn("""
                {"facts":[{"kind":"ROUTINE","statement":"평일엔 9시 퇴근이에요","temporary":false,"same_as":1,"replaces":null}]}""");

        learner.learn(1L, 21L, "평일엔 9시 퇴근이라 저녁이 짧아요");

        assertThat(known.getConfidence()).isEqualTo(0.65);
        assertThat(known.getLastSeen()).isEqualTo(TODAY);
        assertThat(known.getEvidence()).containsEntry("mentions", 2).containsEntry("messageIds", List.of(10L, 21L));
        verify(memories, never()).save(any());
    }

    @Test
    void 정반대로_말하면_옛_사실은_이력으로_남기고_바꾼다() {
        UserMemory known = learned(5, "아침형이에요", 0.65);
        when(memories.findByUserIdAndSource(1L, MemorySource.AI_EXTRACT)).thenReturn(List.of(known));
        when(memories.findAllById(List.of(5L))).thenReturn(List.of(known));
        when(llm.callAiJson(anyString())).thenReturn("""
                {"facts":[{"kind":"PREFERENCE","statement":"요즘은 밤에 집중이 잘 돼요","temporary":false,"same_as":null,"replaces":1}]}""");
        savedGetsId();

        learner.learn(1L, 22L, "저 요즘은 밤에 집중이 잘 돼요");

        assertThat(known.getStatus()).isEqualTo(MemoryStatus.DISCARDED);
        assertThat(known.getSupersededBy()).isEqualTo(99L);
        assertThat(known.getUserVerdict()).isNull();
    }

    @Test
    void 기간이_있는_일은_2주만_기억한다() {
        when(llm.callAiJson(anyString())).thenReturn("""
                {"facts":[{"kind":"LIFE_EVENT","statement":"다음 주에 출장을 가요","temporary":true}]}""");
        savedGetsId();

        learner.learn(1L, 23L, "저 다음 주에 출장 가요");

        ArgumentCaptor<UserMemory> saved = ArgumentCaptor.forClass(UserMemory.class);
        verify(memories).save(saved.capture());
        assertThat(saved.getValue().getValidUntil()).isEqualTo(TODAY.plusDays(ChatFactLearner.TEMPORARY_DAYS - 1));
    }

    @Test
    void 맞다고_한_대화_사실은_후보여도_바로_쓴다() {
        UserMemory candidate = learned(5, "주말에도 공부해요", FactMergePolicy.CANDIDATE_CONFIDENCE);
        candidate.confirm(TODAY.atStartOfDay());
        assertThat(candidate.getStatus()).isEqualTo(MemoryStatus.ACTIVE);
        assertThat(candidate.getConfidence()).isEqualTo(UserMemory.CONFIRMED_LEARNED);
    }
}
