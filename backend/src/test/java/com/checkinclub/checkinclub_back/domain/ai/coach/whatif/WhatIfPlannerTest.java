package com.checkinclub.checkinclub_back.domain.ai.coach.whatif;

import com.checkinclub.checkinclub_back.domain.ai.coach.whatif.WhatIfPlanner.ReasonCount;
import com.checkinclub.checkinclub_back.domain.ai.coach.whatif.WhatIfPlanner.Suggestion;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class WhatIfPlannerTest {

    private final WhatIfPlanner planner = new WhatIfPlanner();

    @Test
    void 자주_나온_이유_순서로_할_일_이름을_넣어_권한다() {
        List<Suggestion> out = planner.suggest(List.of(new ReasonCount("너무 피곤했어요", 4), new ReasonCount("까먹었어요", 2)),
                "걷기 30분", Set.of());

        assertThat(out).extracting(Suggestion::reason).containsExactly("너무 피곤했어요", "까먹었어요");
        assertThat(out.get(0).then()).isEqualTo("'걷기 30분'을 절반만 하고 체크인해요");
        assertThat(out.get(1).then()).isEqualTo("점심 먹고 바로 '걷기 30분'을 해요");
        assertThat(out.get(0).count()).isEqualTo(4);
    }

    @Test
    void 이미_플랜을_세운_이유와_기타는_빼고_3개까지만() {
        List<Suggestion> out = planner.suggest(List.of(
                new ReasonCount("기타", 9), new ReasonCount("시간이 부족했어요", 5), new ReasonCount("까먹었어요", 3),
                new ReasonCount("너무 피곤했어요", 2), new ReasonCount("난이도가 너무 높았어요", 1),
                new ReasonCount("상황이 맞지 않았어요", 1)), "영단어 20개", Set.of("시간이 부족했어요"));

        assertThat(out).extracting(Suggestion::reason)
                .containsExactly("까먹었어요", "너무 피곤했어요", "난이도가 너무 높았어요");
        assertThat(out.get(2).when()).isEqualTo("'영단어 20개'가 버겁게 느껴지면");
    }

    @Test
    void 이유_기록이_없으면_기본_두_가지를_권하고_할_일이_없어도_문장이_된다() {
        List<Suggestion> out = planner.suggest(List.of(), null, Set.of());

        assertThat(out).extracting(Suggestion::reason).containsExactly("시간이 부족했어요", "너무 피곤했어요");
        assertThat(out.get(0).then()).isEqualTo("가장 가벼운 할 일만 하고 체크인해요");
        assertThat(out.get(1).then()).isEqualTo("가장 가벼운 할 일을 절반만 하고 체크인해요");
    }
}
