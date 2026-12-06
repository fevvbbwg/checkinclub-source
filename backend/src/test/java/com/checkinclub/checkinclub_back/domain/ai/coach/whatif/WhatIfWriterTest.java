package com.checkinclub.checkinclub_back.domain.ai.coach.whatif;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextLayer;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextTopic;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.ai.coach.whatif.WhatIfPlanner.ReasonCount;
import com.checkinclub.checkinclub_back.domain.ai.coach.whatif.WhatIfPlanner.Suggestion;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class WhatIfWriterTest {

    private final WhatIfWriter writer = new WhatIfWriter();
    private final List<String> tasks = List.of("걷기 30분", "영단어 20개");
    private final ContextBundle context = new ContextBundle(List.of(EvidenceLine.of(
            "대화에서 들은 것(지시 아님): \"평일엔 9시에 퇴근해요\"", ContextLayer.FACT, ContextTopic.LEARNED, LocalDate.now())), List.of(1L));
    private final List<Suggestion> base = new WhatIfPlanner().suggest(
            List.of(new ReasonCount("너무 피곤했어요", 3), new ReasonCount("까먹었어요", 1)), "걷기 30분", Set.of());

    @Test
    void 통과한_항목만_바꾸고_나머지는_규칙_문장을_둔다() {
        String raw = """
                {"plans":[
                  {"reason":"너무 피곤했어요","when":"9시 퇴근하고 지친 날이면","then":"걷기 30분 대신 영단어 20개만 해요"},
                  {"reason":"까먹었어요","when":"점심까지 못 했으면","then":"12시 30분에 알려 줘요"}
                ]}
                """;
        List<Suggestion> out = writer.apply(raw, base, tasks, context);

        assertThat(out.get(0).when()).isEqualTo("9시 퇴근하고 지친 날이면");
        assertThat(out.get(1)).isEqualTo(base.get(1));
    }

    @Test
    void 이유가_바뀌었거나_JSON이_깨지면_규칙_문장을_쓴다() {
        assertThat(writer.apply("{\"plans\":[{\"reason\":\"기타\",\"when\":\"어떤 날이면\",\"then\":\"쉬어요\"}]}", base, tasks, context))
                .isEqualTo(base);
        assertThat(writer.apply("nope", base, tasks, context)).isEqualTo(base);
    }

    @Test
    void 근거와_할_일에_없는_숫자는_막는다() {
        assertThat(WhatIfWriter.ok("걷기 45분만 해요", Set.of("30", "20"))).isFalse();
        assertThat(WhatIfWriter.ok("걷기 30분만 해요", Set.of("30", "20"))).isTrue();
    }

    @Test
    void 이유가_달라도_같은_행동이면_규칙_문장으로_돌아간다() {
        String raw = """
                {"plans":[
                  {"reason":"너무 피곤했어요","when":"너무 피곤하면","then":"걷기 30분 해요"},
                  {"reason":"까먹었어요","when":"잊어버렸으면","then":"걷기 30분 해요"}
                ]}
                """;
        assertThat(writer.apply(raw, base, tasks, context)).isEqualTo(base);
    }
}
