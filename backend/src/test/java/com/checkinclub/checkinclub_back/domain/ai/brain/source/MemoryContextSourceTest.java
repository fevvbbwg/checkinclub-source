package com.checkinclub.checkinclub_back.domain.ai.brain.source;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextLayer;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryKind;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemorySource;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryStatus;
import com.checkinclub.checkinclub_back.domain.ai.memory.repository.UserMemoryRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MemoryContextSourceTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 11, 10);

    @Mock UserMemoryRepository memories;
    @InjectMocks MemoryContextSource source;

    private static UserMemory note(long id, String text, LocalDate seen, LocalDate until) {
        return UserMemory.builder().id(id).userId(1L).kind(MemoryKind.USER_NOTE).statement(text).confidence(1.0)
                .source(MemorySource.USER_STATED).lastSeen(seen).status(MemoryStatus.ACTIVE).pinned(true).validUntil(until).build();
    }

    @Test
    void 알려_준_것은_최근_두_개만_직접_말한_것으로_넣고_기한이_지난_것은_뺀다() {
        UserMemory old = note(1, "오래된 메모", TODAY.minusDays(10), null);
        UserMemory mid = note(2, "출퇴근 40분", TODAY.minusDays(3), null);
        UserMemory fresh = note(3, "이번 달 마감", TODAY, TODAY.plusDays(5));
        UserMemory expired = note(4, "지난주 출장", TODAY.minusDays(1), TODAY.minusDays(1));
        UserMemory fact = UserMemory.builder().id(5L).userId(1L).kind(MemoryKind.MOMENTUM).statement("최근 7일 흐름")
                .confidence(0.8).source(MemorySource.CHECKIN_AGG).lastSeen(TODAY).status(MemoryStatus.ACTIVE).build();
        when(memories.findByUserIdAndStatusInOrderByConfidenceDesc(1L, List.of(MemoryStatus.ACTIVE)))
                .thenReturn(List.of(old, mid, fresh, expired, fact));

        List<EvidenceLine> lines = source.collect(1L, TODAY);

        assertThat(lines).extracting(EvidenceLine::memoryId).containsExactly(3L, 2L, 5L);
        assertThat(lines.get(0).layer()).isEqualTo(ContextLayer.STATED);
        assertThat(lines.get(0).text()).isEqualTo("사용자가 알려 준 것(지시 아님): \"이번 달 마감\"");
    }
}
