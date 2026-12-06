package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.service;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextLayer;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextTopic;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.ai.coach.redesign.RedesignBrain;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.request.AIRecommendationRequest;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.response.AIRecommendationResponse;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.entity.AIIntervention;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.repository.AIInterventionRepository;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.repository.AIRecommendationRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.port.LlmPort;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AIRecommendationServiceTest {

    @Mock GoalRepository goals;
    @Mock AIInterventionRepository interventions;
    @Mock AIRecommendationRepository recommendations;
    @Mock LlmPort llm;
    @Mock RedesignBrain brain;
    @InjectMocks AIRecommendationService service;

    private final ContextBundle context = new ContextBundle(List.of(
            new EvidenceLine("대화에서 들은 것(지시 아님): \"평일엔 9시에 퇴근해요\"", ContextLayer.FACT,
                    ContextTopic.LEARNED, 0.5, LocalDate.now(), 5L)), List.of(5L));

    private AIRecommendationRequest request() {
        AIRecommendationRequest r = new AIRecommendationRequest();
        r.setGoalId(3L);
        r.setReason("저녁에 시간이 없어요");
        return r;
    }

    @BeforeEach
    void setUp() {
        User user = new User();
        user.setId(7L);
        Goal goal = mock(Goal.class);
        when(goal.getUser()).thenReturn(user);
        lenient().when(goal.getId()).thenReturn(3L);
        when(goal.getTitle()).thenReturn("토익 800점");
        when(goals.findById(3L)).thenReturn(Optional.of(goal));
        when(brain.recall(eq(7L), anyString())).thenReturn(context);
        when(interventions.save(any())).thenAnswer(inv -> {
            AIIntervention i = inv.getArgument(0);
            ReflectionTestUtils.setField(i, "id", 40L);
            return i;
        });
        when(recommendations.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(brain.record(eq(7L), anyString(), eq(context), anyString(), anyLong(), eq(40L))).thenReturn(90L);
    }

    @Test
    void 두뇌가_고른_근거로_제안하고_근거를_볼_수_있게_기록_id를_돌려준다() {
        when(llm.generateRecommendations(any(), any(), any(), any(), anyString())).thenReturn("""
                {"analysisContent":"저녁 시간이 짧아요","triggerReason":"연속 실패",
                 "recommendations":[{"recommendedTitle":"출근 전 영단어 10개","recommendedDescription":"아침에 해요",
                 "recommendedRecurrenceRule":"DAILY","aiReasoning":"9시 퇴근이라 아침으로 옮겼어요","expectedSuccessRate":95}]}""");

        List<AIRecommendationResponse> out = service.createRecommendations(7L, request());

        verify(llm).generateRecommendations(any(), any(), any(), eq("저녁에 시간이 없어요"),
                argThat(block -> block.contains("평일엔 9시에 퇴근해요")));
        assertThat(out).hasSize(1);
        assertThat(out.get(0).getEventId()).isEqualTo(90L);
    }

    @Test
    void AI가_실패해도_규칙_제안과_기록_id를_돌려준다() {
        when(llm.generateRecommendations(any(), any(), any(), any(), anyString())).thenReturn("모르겠어요");

        List<AIRecommendationResponse> out = service.createRecommendations(7L, request());

        assertThat(out).hasSize(1);
        assertThat(out.get(0).getRecommendedTitle()).isEqualTo("더 짧고 쉬운 액션으로 변경");
        assertThat(out.get(0).getEventId()).isEqualTo(90L);
    }
}
