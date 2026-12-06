package com.checkinclub.checkinclub_back.domain.ai.eventlog.service;

import com.checkinclub.checkinclub_back.domain.ai.brain.BrainPurpose;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.entity.AiEventLog;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.repository.AiEventLogRepository;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.repository.AiFeedbackRepository;
import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.repository.UserMemoryRepository;
import com.checkinclub.checkinclub_back.domain.ai.memory.service.CoachMemoryService;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AnswerFeedbackServiceTest {

    @Mock AiEventLogRepository events;
    @Mock AiFeedbackRepository feedbacks;
    @Mock UserMemoryRepository memories;
    @Mock CoachMemoryService coachMemoryService;
    @InjectMocks AnswerFeedbackService service;

    private static AiEventLog event(Long userId, List<Long> used) {
        return AiEventLog.builder().id(10L).userId(userId).purpose(BrainPurpose.CHAT).promptVersion("v").usedMemoryIds(used).build();
    }

    @Test
    void 근거가_틀렸다며_짚은_사실은_폐기한다() {
        when(events.findById(10L)).thenReturn(Optional.of(event(7L, List.of(3L))));
        when(coachMemoryService.judge(7L, 3L, CoachMemoryService.Verdict.REJECT))
                .thenReturn(UserMemory.builder().id(3L).statement("체크인은 주로 아침에 해요").build());
        when(feedbacks.save(any())).thenAnswer(inv -> inv.getArgument(0));

        AnswerFeedbackService.FeedbackResult result = service.feedback(7L, 10L, "wrong_evidence", 3L, null, false);

        verify(coachMemoryService).judge(7L, 3L, CoachMemoryService.Verdict.REJECT);
        assertThat(result.applied()).containsExactly("'체크인은 주로 아침에 해요'은(는) 이제 근거로 쓰지 않을게요");
    }

    @Test
    void 답변에_쓰지_않은_사실은_짚을_수_없다() {
        when(events.findById(10L)).thenReturn(Optional.of(event(7L, List.of(3L))));

        assertThatThrownBy(() -> service.feedback(7L, 10L, "WRONG_EVIDENCE", 99L, null, false))
                .isInstanceOf(BusinessException.class);
        verifyNoInteractions(coachMemoryService, feedbacks);
    }

    @Test
    void 기억해_달라고_하면_알려_준_것으로_저장한다() {
        when(events.findById(10L)).thenReturn(Optional.of(event(7L, List.of())));
        when(coachMemoryService.addNote(7L, "오후엔 회의가 많아요", null))
                .thenReturn(UserMemory.builder().statement("오후엔 회의가 많아요").build());
        when(feedbacks.save(any())).thenAnswer(inv -> inv.getArgument(0));

        AnswerFeedbackService.FeedbackResult result = service.feedback(7L, 10L, "TIME_MISMATCH", null, " 오후엔 회의가 많아요 ", true);

        assertThat(result.applied()).containsExactly("'오후엔 회의가 많아요'을(를) 기억할게요");
    }

    @Test
    void 남의_답변에는_의견을_남길_수_없다() {
        when(events.findById(10L)).thenReturn(Optional.of(event(8L, List.of())));

        assertThatThrownBy(() -> service.feedback(7L, 10L, "HELPFUL", null, null, false)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.evidence(7L, 10L)).isInstanceOf(BusinessException.class);
    }
}
