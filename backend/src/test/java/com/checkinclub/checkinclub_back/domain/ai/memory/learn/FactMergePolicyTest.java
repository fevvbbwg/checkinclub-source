package com.checkinclub.checkinclub_back.domain.ai.memory.learn;

import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryKind;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemorySource;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryStatus;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryVerdict;
import com.checkinclub.checkinclub_back.domain.ai.memory.learn.FactExtraction.Draft;
import com.checkinclub.checkinclub_back.domain.ai.memory.learn.FactMergePolicy.Action;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class FactMergePolicyTest {

    private final FactMergePolicy policy = new FactMergePolicy();

    private static UserMemory memory(long id, MemorySource source, String statement, MemoryVerdict verdict) {
        return UserMemory.builder().id(id).userId(1L).kind(MemoryKind.ROUTINE).statement(statement).confidence(0.5)
                .source(source).lastSeen(LocalDate.now()).status(MemoryStatus.ACTIVE).userVerdict(verdict).build();
    }

    private static Draft draft(String statement, Integer sameAs, Integer replaces) {
        return new Draft(MemoryKind.ROUTINE, statement, false, sameAs, replaces);
    }

    @Test
    void 달라요_한_내용은_다시_살리지_않는다() {
        UserMemory rejected = memory(1, MemorySource.AI_EXTRACT, "아침에 운동해요", MemoryVerdict.REJECTED);
        assertThat(policy.decide(draft("아침에 운동해요", null, null), List.of(), List.of(rejected)).action())
                .isEqualTo(Action.SKIP_REJECTED);
    }

    @Test
    void 대화에서_들은_것을_다시_들으면_강화() {
        UserMemory known = memory(1, MemorySource.AI_EXTRACT, "평일엔 9시에 퇴근해요", null);
        // AI 가 번호를 놓쳐도 문장이 비슷하면 같은 말로 본다
        var decision = policy.decide(draft("평일에는 9시에 퇴근해요", null, null), List.of(known), List.of());
        assertThat(decision.action()).isEqualTo(Action.REINFORCE);
        assertThat(decision.target()).isSameAs(known);
    }

    @Test
    void 알려_준_것과_같으면_새로_만들지_않는다() {
        UserMemory note = memory(1, MemorySource.USER_STATED, "요즘 바빠요", null);
        assertThat(policy.decide(draft("요즘 일이 많아요", 1, null), List.of(note), List.of()).action())
                .isEqualTo(Action.SKIP_KNOWN);
    }

    @Test
    void 대화에서_들은_것을_뒤집으면_교체() {
        UserMemory known = memory(1, MemorySource.AI_EXTRACT, "아침형이에요", null);
        assertThat(policy.decide(draft("요즘은 밤에 집중이 잘 돼요", null, 1), List.of(known), List.of()).action())
                .isEqualTo(Action.REPLACE);
    }

    @Test
    void 사용자가_정한_것과_어긋나면_후보로만_둔다() {
        UserMemory note = memory(1, MemorySource.USER_STATED, "주말엔 쉬고 싶어요", null);
        UserMemory confirmed = memory(2, MemorySource.AI_EXTRACT, "아침형이에요", MemoryVerdict.CONFIRMED);
        assertThat(policy.decide(draft("주말에도 공부해요", null, 1), List.of(note, confirmed), List.of()).action())
                .isEqualTo(Action.CANDIDATE);
        assertThat(policy.decide(draft("밤에 집중이 잘 돼요", null, 2), List.of(note, confirmed), List.of()).action())
                .isEqualTo(Action.CANDIDATE);
    }

    @Test
    void 처음_듣는_것은_신규() {
        assertThat(policy.decide(draft("출퇴근이 1시간 걸려요", null, null), List.of(), List.of()).action())
                .isEqualTo(Action.NEW);
    }
}
