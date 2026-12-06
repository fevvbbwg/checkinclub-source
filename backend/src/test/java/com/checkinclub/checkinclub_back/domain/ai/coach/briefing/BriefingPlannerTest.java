package com.checkinclub.checkinclub_back.domain.ai.coach.briefing;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextLayer;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextTopic;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.ai.coach.briefing.BriefingPlanner.*;
import com.checkinclub.checkinclub_back.domain.ai.coach.enums.SituationType;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class BriefingPlannerTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 11, 8);
    private final BriefingPlanner planner = new BriefingPlanner();
    private final BriefingAdviceWriter writer = new BriefingAdviceWriter();

    private static List<TaskItem> tasks(int pending, int done) {
        List<TaskItem> list = new ArrayList<>();
        for (int i = 0; i < pending; i++) list.add(new TaskItem((long) i + 1, "할 일 " + (i + 1), "목표", null, i + 1, false, null));
        for (int i = 0; i < done; i++) list.add(new TaskItem(100L + i, "끝낸 일", "목표", null, 50 + i, true, null));
        return list;
    }

    private static Input input(List<TaskItem> tasks, Integer condition, List<Situation> situations, long busy) {
        return new Input(tasks, condition, situations, busy > 0, busy, null, null, 0, 0, null);
    }

    @Test
    void 아무_입력이_없으면_순서대로_세_개를_고른다() {
        Plan plan = planner.plan(input(tasks(5, 0), null, List.of(), 0));

        assertThat(plan.picks()).extracting(TaskItem::taskId).containsExactly(1L, 2L, 3L);
        assertThat(plan.headline()).isEqualTo("오늘은 3개만\n먼저 달려요");
        assertThat(plan.reasons()).extracting(Reason::title).containsExactly("남은 할 일이 많아요");
    }

    @Test
    void 컨디션을_낮추면_추천이_바로_줄어든다() {
        assertThat(planner.plan(input(tasks(5, 0), 4, List.of(), 0)).picks()).hasSize(3);
        assertThat(planner.plan(input(tasks(5, 0), 3, List.of(), 0)).picks()).hasSize(2);

        Plan low = planner.plan(input(tasks(5, 0), 2, List.of(), 0));
        assertThat(low.picks()).hasSize(1);
        assertThat(low.reasons().get(0).evidence()).isEqualTo("오늘 컨디션 2/5");
    }

    @Test
    void 상황_모드가_켜지면_분량을_줄이고_쉬어_가는_중이면_하나만_고른다() {
        Plan exam = planner.plan(input(tasks(5, 0), null, List.of(new Situation(SituationType.EXAM, TODAY.plusDays(6))), 0));
        assertThat(exam.picks()).hasSize(2);
        assertThat(exam.reasons().get(0).title()).isEqualTo("시험 기간이에요");
        assertThat(exam.reasons().get(0).body()).startsWith("11/14까지는 2개 이하로");

        Plan rest = planner.plan(input(tasks(5, 0), null, List.of(new Situation(SituationType.REST, TODAY)), 0));
        assertThat(rest.picks()).hasSize(1);
        assertThat(rest.reasons().get(0).title()).isEqualTo("쉬어 가는 중이에요");

        assertThat(BriefingPlanner.situationTitle(SituationType.BUSY)).isEqualTo("바쁜 시기예요");
    }

    @Test
    void 캘린더가_꽉_찬_날엔_하나만_고른다() {
        Plan plan = planner.plan(input(tasks(4, 0), null, List.of(), 9 * 60));

        assertThat(plan.heavyDay()).isTrue();
        assertThat(plan.picks()).hasSize(1);
        assertThat(plan.reasons().get(0).evidence()).isEqualTo("개인 일정 약 9시간 0분");
    }

    @Test
    void 소요_시간을_알면_설문의_여유_시간을_넘지_않게_뺀다() {
        List<TaskItem> list = List.of(
                new TaskItem(1L, "a", null, null, 1, false, 20),
                new TaskItem(2L, "b", null, null, 2, false, 20),
                new TaskItem(3L, "c", null, null, 3, false, 20));
        Input in = new Input(list, null, List.of(), false, 0, "UNDER_30M", null, 0, 0, null);

        assertThat(planner.plan(in).picks()).extracting(TaskItem::taskId).containsExactly(1L);
    }

    @Test
    void 할_일을_하나_끝내도_판단_열쇠는_그대로다() {
        Input before = input(tasks(5, 0), 3, List.of(), 0);
        Input after = input(tasks(4, 1), 3, List.of(), 0);

        assertThat(planner.plan(before).planKey(before)).isEqualTo(planner.plan(after).planKey(after));

        Input lower = input(tasks(4, 1), 2, List.of(), 0);
        assertThat(planner.plan(lower).planKey(lower)).isNotEqualTo(planner.plan(after).planKey(after));
    }

    @Test
    void 다_끝냈거나_할_일이_없으면_그에_맞는_제목을_쓴다() {
        assertThat(planner.plan(input(tasks(0, 2), null, List.of(), 0)).headline()).isEqualTo("오늘 몫을\n다 끝냈어요");
        assertThat(planner.plan(input(List.of(), null, List.of(), 0)).headline()).isEqualTo("오늘은 잡힌 할 일이\n없어요");
    }

    @Test
    void 한마디에_근거에_없는_숫자가_있으면_쓰지_않는다() {
        Plan plan = planner.plan(input(tasks(5, 0), 2, List.of(), 0));
        ContextBundle context = new ContextBundle(List.of(
                EvidenceLine.of("오늘 컨디션 2/5 (나쁨)", ContextLayer.STATE, ContextTopic.CONDITION, TODAY)), List.of());

        assertThat(writer.validate("컨디션이 2점이니 '할 일 1' 하나만 가볍게 시작해요.", plan, context)).isNotNull();
        assertThat(writer.validate("지난주 완수율이 73%였으니 오늘도 충분해요.", plan, context)).isNull();
        assertThat(writer.validate("Great job! 오늘도 달려요", plan, context)).isNull();
        assertThat(writer.validate("  \"따옴표는 벗겨요.\"  ", plan, context)).isEqualTo("따옴표는 벗겨요.");
    }

    @Test
    void AI가_실패하면_첫_할_일로_시작하자는_규칙_문장을_쓴다() {
        Plan plan = planner.plan(input(tasks(3, 0), null, List.of(), 0));

        assertThat(writer.fallback(plan)).isEqualTo("'할 일 1'부터 시작해요. 하나를 끝내면 다음이 훨씬 가벼워져요.");
    }
}
