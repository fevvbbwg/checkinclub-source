package com.checkinclub.checkinclub_back.domain.ai.memory.service;

import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryKind;
import com.checkinclub.checkinclub_back.domain.ai.memory.service.FactAggregator.FactDraft;
import com.checkinclub.checkinclub_back.domain.ai.memory.service.FactAggregator.TaskSample;
import org.junit.jupiter.api.Test;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

class FactAggregatorTest {

    // 2026-11-08 은 일요일
    private static final LocalDate TODAY = LocalDate.of(2026, 11, 8);

    private final FactAggregator aggregator = new FactAggregator();

    @Test
    void 기록이_적으면_사실을_만들지_않는다() {
        List<TaskSample> samples = List.of(
                done(TODAY.minusDays(1), 20),
                missed(TODAY.minusDays(2)),
                done(TODAY.minusDays(3), 21));

        assertThat(aggregator.aggregate(samples, TODAY)).isEmpty();
    }

    @Test
    void 저녁에_주로_체크인하면_시간대_사실을_만든다() {
        List<TaskSample> samples = new ArrayList<>();
        for (int d = 1; d <= 10; d++) samples.add(done(TODAY.minusDays(d), 20));
        samples.add(done(TODAY.minusDays(11), 8));

        FactDraft fact = find(aggregator.aggregate(samples, TODAY), MemoryKind.TIME_PREFERENCE).orElseThrow();

        assertThat(fact.statement()).startsWith("체크인은 주로 저녁(17~22시)에 해요");
        assertThat(fact.statement()).contains("11건 중 10건(91%)");
        assertThat(fact.evidence()).containsEntry("band", "EVENING");
    }

    @Test
    void 시간대가_고르게_흩어지면_시간대_사실을_만들지_않는다() {
        List<TaskSample> samples = new ArrayList<>();
        int[] hours = {8, 13, 19, 23, 9, 14, 20, 0};
        for (int i = 0; i < hours.length; i++) samples.add(done(TODAY.minusDays(i + 1), hours[i]));

        assertThat(find(aggregator.aggregate(samples, TODAY), MemoryKind.TIME_PREFERENCE)).isEmpty();
    }

    @Test
    void 요일별_완수율_차이가_크면_약한_요일을_알려준다() {
        List<TaskSample> samples = new ArrayList<>();
        for (int week = 1; week <= 4; week++) {
            LocalDate base = TODAY.minusWeeks(week);
            samples.add(missed(base.with(DayOfWeek.THURSDAY)));
            samples.add(done(base.with(DayOfWeek.SUNDAY), 20));
            samples.add(done(base.with(DayOfWeek.MONDAY), 20));
        }

        FactDraft fact = find(aggregator.aggregate(samples, TODAY), MemoryKind.WEEKDAY_PATTERN).orElseThrow();

        assertThat(fact.statement()).isEqualTo("목요일 완수율이 가장 낮아요(0%) · 가장 높은 월요일은 100%");
        assertThat(fact.evidence()).containsEntry("weakest", "THURSDAY");
    }

    @Test
    void 최근_7일이_그_전보다_크게_떨어지면_흐름_사실을_만든다() {
        List<TaskSample> samples = new ArrayList<>();
        for (int d = 1; d <= 7; d++) samples.add(d <= 2 ? done(TODAY.minusDays(d), 20) : missed(TODAY.minusDays(d)));
        for (int d = 8; d <= 28; d++) samples.add(d % 5 == 0 ? missed(TODAY.minusDays(d)) : done(TODAY.minusDays(d), 20));

        FactDraft fact = find(aggregator.aggregate(samples, TODAY), MemoryKind.MOMENTUM).orElseThrow();

        assertThat(fact.statement()).isEqualTo("최근 7일 완수율 29%로 그 전 3주(81%)보다 낮아요");
        assertThat(fact.evidence()).containsEntry("direction", "DOWN");
    }

    @Test
    void 오늘_아직_안_한_할_일은_미완수로_세지_않는다() {
        List<TaskSample> samples = new ArrayList<>();
        for (int d = 1; d <= 5; d++) samples.add(done(TODAY.minusDays(d), 20));
        for (int i = 0; i < 5; i++) samples.add(new TaskSample(TODAY, false, null, "EXECUTION"));

        FactDraft fact = find(aggregator.aggregate(samples, TODAY), MemoryKind.COMPLETION_RATE).orElseThrow();

        assertThat(fact.statement()).isEqualTo("최근 4주 할 일 완수율 100% (5개 중 5개)");
    }

    @Test
    void 같은_입력이면_결과가_같다() {
        List<TaskSample> samples = new ArrayList<>();
        for (int d = 1; d <= 20; d++) samples.add(d % 3 == 0 ? missed(TODAY.minusDays(d)) : done(TODAY.minusDays(d), 19));

        assertThat(aggregator.aggregate(samples, TODAY)).isEqualTo(aggregator.aggregate(samples, TODAY));
    }

    @Test
    void 표본이_많고_차이가_뚜렷할수록_신뢰도가_높다() {
        assertThat(FactAggregator.confidence(5, 1.0)).isEqualTo(0.48);
        assertThat(FactAggregator.confidence(30, 1.0)).isEqualTo(0.9);
        assertThat(FactAggregator.confidence(30, 0.0)).isEqualTo(0.75);
    }

    private static TaskSample done(LocalDate date, int hour) {
        return new TaskSample(date, true, date.atTime(hour, 10), "EXECUTION");
    }

    private static TaskSample missed(LocalDate date) {
        return new TaskSample(date, false, null, "EXECUTION");
    }

    private static Optional<FactDraft> find(List<FactDraft> facts, MemoryKind kind) {
        return facts.stream().filter(f -> f.kind() == kind).findFirst();
    }
}
