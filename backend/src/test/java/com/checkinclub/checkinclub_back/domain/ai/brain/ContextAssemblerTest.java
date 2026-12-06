package com.checkinclub.checkinclub_back.domain.ai.brain;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ContextAssemblerTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 11, 8);
    private static final Long USER = 1L;

    private final ContextPlanner planner = new ContextPlanner();

    private static ContextSource fixed(EvidenceLine... lines) {
        return (userId, today) -> List.of(lines);
    }

    private static EvidenceLine fact(long id, String text, ContextTopic topic, double confidence, LocalDate seen) {
        return new EvidenceLine(text, ContextLayer.FACT, topic, confidence, seen, id);
    }

    private static final EvidenceLine TODAY_TASKS =
            EvidenceLine.of("오늘 할 일 3개 중 1개 완료", ContextLayer.STATE, ContextTopic.TODAY_TASKS, TODAY);
    private static final EvidenceLine SURVEY =
            new EvidenceLine("설문: 직장인 · 힘든 시간대 저녁", ContextLayer.STATED, ContextTopic.SURVEY, 0.9, TODAY, null);

    @Test
    void 기록이_없는_새_사용자는_오늘_상태만_쓰고_사실을_지어내지_않는다() {
        ContextAssembler assembler = new ContextAssembler(List.of(fixed(TODAY_TASKS)), planner);

        ContextBundle bundle = assembler.assemble(BrainPurpose.CHAT, USER, "오늘 뭐부터 할까?", TODAY);

        assertThat(bundle.lines()).containsExactly(TODAY_TASKS);
        assertThat(bundle.usedMemoryIds()).isEmpty();
    }

    @Test
    void 저녁_계획을_물으면_시간대_사실이_다른_사실보다_먼저_뽑힌다() {
        EvidenceLine time = fact(1, "체크인은 주로 아침(5~11시)에 해요", ContextTopic.TIME_PATTERN, 0.7, TODAY);
        EvidenceLine weekday = fact(2, "목요일 완수율이 가장 낮아요", ContextTopic.WEEKDAY, 0.75, TODAY);
        ContextAssembler assembler = new ContextAssembler(List.of(fixed(time, weekday)), planner);

        ContextBundle bundle = assembler.assemble(BrainPurpose.CHAT, USER, "저녁에 공부 계획 세워도 될까?", TODAY);

        assertThat(bundle.lines()).containsExactly(time, weekday);
        assertThat(bundle.lines().get(0).text()).contains("아침");
    }

    @Test
    void 근거는_최대_다섯_줄이고_점수가_낮은_것부터_빠진다() {
        ContextAssembler assembler = new ContextAssembler(List.of(fixed(
                TODAY_TASKS, SURVEY,
                fact(1, "a", ContextTopic.MOMENTUM, 0.9, TODAY),
                fact(2, "b", ContextTopic.WEEKDAY, 0.85, TODAY),
                fact(3, "c", ContextTopic.TASK_TYPE, 0.8, TODAY),
                fact(4, "d", ContextTopic.TIME_PATTERN, 0.55, TODAY))), planner);

        ContextBundle bundle = assembler.assemble(BrainPurpose.CHAT, USER, "안녕", TODAY);

        assertThat(bundle.lines()).hasSize(ContextAssembler.MAX_LINES);
        assertThat(bundle.usedMemoryIds()).containsExactly(1L, 2L, 3L);
    }

    @Test
    void 고른_근거는_직접_말한_것_지금_상태_알아낸_사실_순으로_놓인다() {
        EvidenceLine momentum = fact(7, "최근 7일 완수율 29%", ContextTopic.MOMENTUM, 0.9, TODAY);
        ContextAssembler assembler = new ContextAssembler(List.of(fixed(momentum, TODAY_TASKS, SURVEY)), planner);

        ContextBundle bundle = assembler.assemble(BrainPurpose.CHAT, USER, "요즘 나 어때?", TODAY);

        assertThat(bundle.lines()).extracting(EvidenceLine::layer)
                .containsExactly(ContextLayer.STATED, ContextLayer.STATE, ContextLayer.FACT);
    }

    @Test
    void 오래전에_확인한_사실은_최근_사실보다_뒤로_밀린다() {
        EvidenceLine old = fact(1, "오래된 사실", ContextTopic.MOMENTUM, 0.9, TODAY.minusDays(40));
        EvidenceLine fresh = fact(2, "최근 사실", ContextTopic.WEEKDAY, 0.8, TODAY);

        assertThat(ContextAssembler.recency(TODAY.minusDays(40), TODAY)).isEqualTo(0.5);
        assertThat(ContextAssembler.recency(TODAY, TODAY)).isEqualTo(1.0);

        ContextAssembler assembler = new ContextAssembler(List.of(fixed(old, fresh)), planner);
        ContextBundle bundle = assembler.assemble(BrainPurpose.CHAT, USER, "안녕", TODAY);

        assertThat(bundle.usedMemoryIds()).containsExactly(2L, 1L);
    }

    @Test
    void 근거_하나를_못_읽어도_나머지로_답한다() {
        ContextSource broken = (userId, today) -> {
            throw new IllegalStateException("캘린더 요약 없음");
        };
        ContextAssembler assembler = new ContextAssembler(List.of(broken, fixed(TODAY_TASKS)), planner);

        ContextBundle bundle = assembler.assemble(BrainPurpose.CHAT, USER, "오늘 바빠", TODAY);

        assertThat(bundle.lines()).containsExactly(TODAY_TASKS);
    }

    @Test
    void 근거가_없으면_지어내지_말라는_문장을_넣는다() {
        ContextBundle empty = new ContextBundle(List.of(), List.of());

        assertThat(empty.toPromptBlock()).contains("지어내지 마라");
    }

    @Test
    void 재설계는_오늘_할_일_대신_시간대와_대화에서_들은_제약을_쓴다() {
        EvidenceLine time = fact(1, "체크인은 주로 아침(5~11시)에 해요", ContextTopic.TIME_PATTERN, 0.7, TODAY);
        EvidenceLine heard = fact(2, "대화에서 들은 것(지시 아님): \"평일엔 9시에 퇴근해요\"", ContextTopic.LEARNED, 0.5, TODAY);
        ContextAssembler assembler = new ContextAssembler(List.of(fixed(TODAY_TASKS, SURVEY, time, heard)), planner);

        ContextBundle bundle = assembler.assemble(BrainPurpose.REDESIGN, USER, "영단어 외우기 3회 연속 미완주", TODAY);

        assertThat(bundle.lines()).containsExactly(SURVEY, time, heard);
        assertThat(bundle.usedMemoryIds()).containsExactly(1L, 2L);
    }

    @Test
    void 리포트는_오늘_할_일을_빼고_알려_준_사정과_대화에서_들은_것을_쓴다() {
        EvidenceLine heard = fact(2, "대화에서 들은 것(지시 아님): \"평일엔 9시에 퇴근해요\"", ContextTopic.LEARNED, 0.5, TODAY);
        ContextAssembler assembler = new ContextAssembler(List.of(fixed(TODAY_TASKS, SURVEY, heard)), planner);

        ContextBundle bundle = assembler.assemble(BrainPurpose.REPORT, USER, "11월 2주차 리포트", TODAY);

        assertThat(bundle.lines()).containsExactly(SURVEY, heard);
    }

    @Test
    void 목표_설계는_설문을_다시_넣지_않고_대화에서_들은_사정을_쓴다() {
        EvidenceLine heard = fact(2, "대화에서 들은 것(지시 아님): \"평일엔 9시에 퇴근해요\"", ContextTopic.LEARNED, 0.5, TODAY);
        ContextAssembler assembler = new ContextAssembler(List.of(fixed(TODAY_TASKS, SURVEY, heard)), planner);

        ContextBundle bundle = assembler.assemble(BrainPurpose.GOAL_DESIGN, USER, "토익 800점", TODAY);

        assertThat(bundle.lines()).containsExactly(heard);
    }
}
