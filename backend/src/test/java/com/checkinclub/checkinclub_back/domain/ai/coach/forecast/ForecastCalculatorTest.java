package com.checkinclub.checkinclub_back.domain.ai.coach.forecast;

import com.checkinclub.checkinclub_back.domain.ai.coach.Josa;
import com.checkinclub.checkinclub_back.domain.ai.coach.forecast.ForecastCalculator.Forecast;
import com.checkinclub.checkinclub_back.domain.ai.coach.forecast.ForecastCalculator.LeverTag;
import com.checkinclub.checkinclub_back.domain.ai.coach.forecast.ForecastCalculator.Measurement;
import com.checkinclub.checkinclub_back.domain.ai.coach.forecast.ForecastCalculator.Status;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalType;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class ForecastCalculatorTest {

    private final ForecastCalculator calc = new ForecastCalculator();
    private static final LocalDate START = LocalDate.of(2026, 11, 1);
    private static final LocalDate TODAY = LocalDate.of(2026, 11, 15);
    private static final LocalDate TARGET = LocalDate.of(2026, 12, 13);   // 28일 남음

    private Map<String, Object> reach(double start, double target, String direction) {
        return Map.of("start_value", start, "target_value", target, "direction", direction, "unit", "km");
    }

    @Test
    void 수치형은_측정값_추세로_목표일_값을_잇는다() {
        // 2주에 1km → 주 0.5km, 28일 뒤 1 + 2 = 3km
        List<Measurement> ms = List.of(new Measurement(LocalDate.of(2026, 11, 8), 0.5), new Measurement(TODAY, 1.0));
        Forecast f = calc.calculate(GoalType.TYPE_A, reach(0, 5, "INCREASE"), ms, Set.of(), START, TARGET, TODAY);

        assertThat(f.status()).isEqualTo(Status.BEHIND);
        assertThat(f.pacePerWeek()).isEqualTo(0.5);
        assertThat(f.projected()).isEqualTo(3.0);
        assertThat(f.neededPerWeek()).isEqualTo(1.0);
        assertThat(f.levers()).extracting(ForecastCalculator.Lever::title)
                .containsExactly("주마다 1km씩 늘리기", "목표를 3km로 바꾸기");
        assertThat(f.levers().get(0).tag()).isEqualTo(LeverTag.STRETCH);
    }

    @Test
    void 줄이는_목표는_방향을_반대로_본다() {
        List<Measurement> ms = List.of(new Measurement(TODAY, 78));
        Forecast f = calc.calculate(GoalType.TYPE_A, reach(80, 75, "DECREASE"), ms, Set.of(), START, TARGET, TODAY);

        // 2주에 2kg 감량 → 28일 뒤 74kg, 목표 75kg 아래라 닿는다
        assertThat(f.status()).isEqualTo(Status.ON_TRACK);
        assertThat(f.projected()).isEqualTo(74.0);
    }

    @Test
    void 일주일이_안_됐으면_지어내지_않는다() {
        Forecast f = calc.calculate(GoalType.TYPE_A, reach(0, 5, "INCREASE"),
                List.of(new Measurement(TODAY, 1)), Set.of(), TODAY.minusDays(3), TARGET, TODAY);

        assertThat(f.status()).isEqualTo(Status.NOT_ENOUGH);
        assertThat(f.projected()).isNull();
        assertThat(f.missing()).isNotBlank();
    }

    @Test
    void 누적형은_최근_2주_합계로_속도를_잡는다() {
        Map<String, Object> data = Map.of("target_total", 100, "current_total", 30, "unit", "km");
        List<Measurement> ms = List.of(new Measurement(TODAY.minusDays(3), 10), new Measurement(TODAY.minusDays(10), 10),
                new Measurement(TODAY.minusDays(20), 10));
        Forecast f = calc.calculate(GoalType.TYPE_B, data, ms, Set.of(), START, TARGET, TODAY);

        // 14일 20km → 주 10km, 28일 뒤 30 + 40 = 70
        assertThat(f.pacePerWeek()).isEqualTo(10.0);
        assertThat(f.projected()).isEqualTo(70.0);
        assertThat(f.status()).isEqualTo(Status.BEHIND);
    }

    @Test
    void 습관형은_남은_날을_매일_채워도_모자라면_목표_조정만_권한다() {
        Map<String, Object> data = Map.of("target_days", 40, "success_days", 5);
        Set<LocalDate> active = new HashSet<>(List.of(TODAY, TODAY.minusDays(1)));
        Forecast f = calc.calculate(GoalType.TYPE_D, data, List.of(), active, START, TARGET, TODAY);

        assertThat(f.status()).isEqualTo(Status.BEHIND);
        assertThat(f.levers()).hasSize(1);
        assertThat(f.levers().get(0).tag()).isEqualTo(LeverTag.OPTION);
        assertThat(f.levers().get(0).note()).contains("매일 채워도");
    }

    @Test
    void 이미_닿았으면_완료로_본다() {
        Forecast f = calc.calculate(GoalType.TYPE_A, reach(0, 5, "INCREASE"),
                List.of(new Measurement(TODAY, 6)), Set.of(), START, TARGET, TODAY);

        assertThat(f.status()).isEqualTo(Status.DONE);
        assertThat(f.levers()).isEmpty();
    }

    @Test
    void 프로젝트형과_데이터가_없는_목표는_계산하지_않는다() {
        assertThat(calc.calculate(GoalType.TYPE_C, Map.of(), List.of(), Set.of(), START, TARGET, TODAY).status())
                .isEqualTo(Status.UNSUPPORTED);
        assertThat(calc.calculate(GoalType.TYPE_A, Map.of("unit", "점"), List.of(), Set.of(), START, TARGET, TODAY).status())
                .isEqualTo(Status.UNSUPPORTED);
    }

    @Test
    void 한_겹_안에_든_예전_설정도_읽는다() {
        Map<String, Object> data = Map.of("TYPE_A이면", Map.of("unit", "분", "direction", "INCREASE",
                "start_value", 0, "target_value", 90), "current_value", 24);
        Forecast f = calc.calculate(GoalType.TYPE_A, data, List.of(new Measurement(TODAY, 24)), Set.of(), START, TARGET, TODAY);

        assertThat(f.status()).isIn(Status.ON_TRACK, Status.BEHIND);
        assertThat(f.unit()).isEqualTo("분");
        assertThat(f.target()).isEqualTo(90.0);
    }

    @Test
    void 측정값이_목표_설정과_동떨어지면_계산하지_않는다() {
        // "3kg 빼기"(3 → 0) 목표에 몸무게를 적은 경우
        Forecast f = calc.calculate(GoalType.TYPE_A, reach(3, 0, "DECREASE"),
                List.of(new Measurement(TODAY, 72.5)), Set.of(), START, TARGET, TODAY);

        assertThat(f.status()).isEqualTo(Status.UNSUPPORTED);
        assertThat(f.projected()).isNull();
    }

    @Test
    void 반대로_가고_있으면_가능이라고_하지_않는다() {
        List<Measurement> ms = List.of(new Measurement(TODAY, 81));
        Forecast f = calc.calculate(GoalType.TYPE_A, reach(80, 75, "DECREASE"), ms, Set.of(), START, TARGET, TODAY);

        assertThat(f.status()).isEqualTo(Status.BEHIND);
        assertThat(f.levers().get(0).tag()).isEqualTo(LeverTag.STRETCH);
        assertThat(f.levers().get(0).note()).isEqualTo("지금은 줄지 않고 있어요");
    }

    @Test
    void 단위에_맞는_조사를_붙인다() {
        assertThat(Josa.ieyo("주 3.2분")).isEqualTo("주 3.2분이에요");
        assertThat(Josa.ieyo("주 2km")).isEqualTo("주 2km예요");
        assertThat(Josa.ieyo("주 3일")).isEqualTo("주 3일이에요");
        assertThat(Josa.ro("36.2분")).isEqualTo("36.2분으로");
        assertThat(Josa.ro("20일")).isEqualTo("20일로");
        assertThat(Josa.ro("70kg")).isEqualTo("70kg으로");
        assertThat(Josa.ro("3km")).isEqualTo("3km로");
        assertThat(Josa.ro("5")).isEqualTo("5로");
        assertThat(Josa.eul("'영단어 20개'")).isEqualTo("'영단어 20개'를");
        assertThat(Josa.iga("'걷기 30분'")).isEqualTo("'걷기 30분'이");
    }
}
