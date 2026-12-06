package com.checkinclub.checkinclub_back.domain.ai.memory.service;

import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryKind;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemorySource;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryStatus;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryVerdict;
import com.checkinclub.checkinclub_back.domain.ai.memory.repository.UserMemoryRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.userContext.repository.UserContextRepository;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CoachMemoryServiceTest {

    @Mock UserMemoryRepository memories;
    @Mock UserContextRepository contexts;
    @Mock CheckInRepository checkIns;
    @InjectMocks CoachMemoryService service;

    private static final LocalDate TODAY = LocalDate.now(ZoneId.of("Asia/Seoul"));

    private static UserMemory fact(Long id, Long userId, double confidence) {
        return UserMemory.builder().id(id).userId(userId).kind(MemoryKind.TIME_PREFERENCE).factKey("CHECKIN_TIME_BAND")
                .statement("체크인은 주로 아침(5~11시)에 해요").confidence(confidence).source(MemorySource.CHECKIN_AGG)
                .lastSeen(TODAY).status(UserMemory.statusFor(confidence)).build();
    }

    @Test
    void 달라요라고_하면_폐기하고_다음_집계도_건드리지_않는다() {
        UserMemory memory = fact(1L, 7L, 0.8);
        when(memories.findById(1L)).thenReturn(Optional.of(memory));

        service.judge(7L, 1L, CoachMemoryService.Verdict.REJECT);

        assertThat(memory.getStatus()).isEqualTo(MemoryStatus.DISCARDED);
        assertThat(memory.getUserVerdict()).isEqualTo(MemoryVerdict.REJECTED);
        assertThat(memory.isUserControlled()).isTrue();
        assertThat(memory.isUsableOn(TODAY)).isFalse();
    }

    @Test
    void 맞아요라고_하면_다시_계산해도_신뢰도를_더_준다() {
        UserMemory memory = fact(1L, 7L, 0.45);
        when(memories.findById(1L)).thenReturn(Optional.of(memory));

        service.judge(7L, 1L, CoachMemoryService.Verdict.CONFIRM);
        service.judge(7L, 1L, CoachMemoryService.Verdict.CONFIRM);
        assertThat(memory.getConfidence()).isEqualTo(0.55);
        assertThat(memory.getStatus()).isEqualTo(MemoryStatus.ACTIVE);

        memory.observe("체크인은 주로 아침(5~11시)에 해요", 0.9, Map.of(), TODAY);
        assertThat(memory.getConfidence()).isEqualTo(UserMemory.MAX_CONFIDENCE);
    }

    @Test
    void 남의_사실은_고칠_수_없다() {
        when(memories.findById(1L)).thenReturn(Optional.of(fact(1L, 8L, 0.8)));

        assertThatThrownBy(() -> service.judge(7L, 1L, CoachMemoryService.Verdict.REJECT)).isInstanceOf(BusinessException.class);
    }

    @Test
    void 알려_준_것은_고정된_사실로_저장하고_길이와_기간을_검사한다() {
        when(memories.findByUserIdAndSource(7L, MemorySource.USER_STATED)).thenReturn(List.of());
        when(memories.save(any())).thenAnswer(inv -> inv.getArgument(0));

        UserMemory note = service.addNote(7L, "  이번 달은 마감이 많아요\n", TODAY.plusDays(20));

        assertThat(note.getStatement()).isEqualTo("이번 달은 마감이 많아요");
        assertThat(note.getSource()).isEqualTo(MemorySource.USER_STATED);
        assertThat(note.isPinned()).isTrue();
        assertThat(note.isUsableOn(TODAY.plusDays(20))).isTrue();
        assertThat(note.isUsableOn(TODAY.plusDays(21))).isFalse();

        assertThatThrownBy(() -> service.addNote(7L, " ", null)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.addNote(7L, "가".repeat(101), null)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.addNote(7L, "어제까지", TODAY.minusDays(1))).isInstanceOf(BusinessException.class);
    }
}
