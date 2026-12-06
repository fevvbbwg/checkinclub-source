package com.checkinclub.checkinclub_back.domain.personal.report.service;

import com.checkinclub.checkinclub_back.domain.personal.report.entity.PersonalReport;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent.DayRate;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent.Prescription;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent.Stats;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent.TimeBand;
import org.junit.jupiter.api.Test;

import java.time.DayOfWeek;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ReportNudgeTest {

    private static ReportContent content(boolean enough, List<TimeBand> bands, List<DayRate> days,
                                         List<String> focusDays, List<String> missions) {
        Stats stats = new Stats(10, 6, 4, 0, 60, null, 6, 5, 7, 3, 0, 0, 0, 0);
        Prescription rx = new Prescription("잘 되는 시간에 고정하기", "detail", "주 5회 유지", "저녁 18–22시", focusDays);
        return new ReportContent(enough, true, stats, days, bands, null, "저녁에 몰아서 끝내는 타입이에요",
                List.of(), List.of(), List.of(), "", rx, missions, "closing", null, null, null);
    }

    private static List<TimeBand> bands(int dawn, int morning, int afternoon, int evening, int night) {
        return List.of(
                new TimeBand("dawn", "새벽", "04–08시", dawn),
                new TimeBand("morning", "오전", "08–12시", morning),
                new TimeBand("afternoon", "오후", "12–18시", afternoon),
                new TimeBand("evening", "저녁", "18–22시", evening),
                new TimeBand("night", "심야", "22–04시", night));
    }

    private static final List<DayRate> DAYS = List.of(
            new DayRate("월", 100, 2), new DayRate("화", 0, 2), new DayRate("수", 50, 2),
            new DayRate("목", 80, 2), new DayRate("금", 0, 1), new DayRate("토", 0, 0), new DayRate("일", 0, 0));

    @Test
    void 가장_많이_체크인한_시간대의_알림_시각을_고른다() {
        assertThat(ReportNudge.reminderHour(content(true, bands(0, 1, 2, 5, 1), DAYS, List.of(), List.of())))
                .contains(19);
        assertThat(ReportNudge.reminderHour(content(true, bands(4, 1, 0, 0, 0), DAYS, List.of(), List.of())))
                .contains(7);
    }

    @Test
    void 기록이_모자라거나_체크인이_없으면_알림_시각이_없다() {
        assertThat(ReportNudge.reminderHour(content(false, bands(0, 0, 0, 5, 0), DAYS, List.of(), List.of())))
                .isEmpty();
        assertThat(ReportNudge.reminderHour(content(true, bands(0, 0, 0, 0, 0), DAYS, List.of(), List.of())))
                .isEmpty();
        assertThat(ReportNudge.reminderHour(null)).isEmpty();
        // 체크인 2번으로는 시간대를 말하지 않는다 (분석기와 같은 기준 3번)
        assertThat(ReportNudge.reminderHour(content(true, bands(0, 0, 1, 1, 0), DAYS, List.of(), List.of())))
                .isEmpty();
    }

    @Test
    void 약한_요일은_할_일이_2개_이상이고_50퍼센트_이하인_날_중_가장_낮은_날() {
        // 금요일은 0% 지만 할 일이 1개라 근거가 약해서 뺀다
        assertThat(ReportNudge.weakDay(content(true, bands(0, 0, 0, 1, 0), DAYS, List.of(), List.of())))
                .contains("화");
    }

    @Test
    void 약한_요일엔_하나만_해도_된다고_말한다() {
        ReportContent c = content(true, bands(0, 0, 0, 5, 0), DAYS, List.of("월", "목"), List.of("화요일엔 할 일을 하나만 남기기"));
        ReportNudge.Message m = ReportNudge.prescription(c, DayOfWeek.TUESDAY, 3);
        assertThat(m.title()).contains("화요일");
        assertThat(m.body()).contains("3개 중 하나만").contains("저녁(18–22시)");
    }

    @Test
    void 잘_되는_요일엔_이어서_끝내자고_말한다() {
        ReportContent c = content(true, bands(0, 0, 0, 5, 0), DAYS, List.of("월", "목"), List.of());
        ReportNudge.Message m = ReportNudge.prescription(c, DayOfWeek.THURSDAY, 2);
        assertThat(m.title()).contains("잘 되는 목요일");
        assertThat(m.body()).contains("남은 2개");
    }

    @Test
    void 평범한_요일엔_이번_주_미션을_곁들인다() {
        ReportContent c = content(true, bands(0, 0, 0, 5, 0), DAYS, List.of("월", "목"), List.of("5일 연속 체크인 도전하기"));
        ReportNudge.Message m = ReportNudge.prescription(c, DayOfWeek.SATURDAY, 1);
        assertThat(m.title()).contains("저녁(18–22시)");
        assertThat(m.body()).contains("5일 연속 체크인 도전하기");
    }

    @Test
    void 주간_리포트_도착_알림은_AI_요약과_유형을_담는다() {
        PersonalReport r = PersonalReport.builder().personaName("꾸준한 저녁형").headline("화요일만 흔들렸어요").build();
        r.setCompletionRate(72);
        ReportNudge.Message m = ReportNudge.weeklyArrived(r);
        assertThat(m.title()).contains("꾸준한 저녁형");
        assertThat(m.body()).isEqualTo("화요일만 흔들렸어요 (달성률 72%)");
    }

    @Test
    void 요약이_없으면_달성률로_대신한다() {
        PersonalReport r = PersonalReport.builder().build();
        r.setCompletionRate(40);
        ReportNudge.Message m = ReportNudge.weeklyArrived(r);
        assertThat(m.title()).isEqualTo("지난주 리포트가 도착했어요 📊");
        assertThat(m.body()).contains("40%");
    }

    @Test
    void 중간_점검은_지난주와_비교한다() {
        PersonalReport r = PersonalReport.builder()
                .content(content(true, bands(0, 0, 0, 5, 0), DAYS, List.of(), List.of("화요일엔 할 일을 하나만 남기기")))
                .build();
        r.setCompletionRate(50);

        ReportNudge.Message up = ReportNudge.midweek(r, 7, 10, 3);
        assertThat(up.title()).isEqualTo("이번 주 중간 점검 · 70%");
        assertThat(up.body()).contains("10개 중 7개").contains("지난주(50%)보다 좋아요").contains("남은 3일");

        assertThat(ReportNudge.midweek(r, 3, 10, 3).body()).contains("조금 낮아요");
        assertThat(ReportNudge.midweek(r, 5, 10, 3).body()).contains("비슷해요");
    }
}
