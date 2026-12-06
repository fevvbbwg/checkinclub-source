package com.checkinclub.checkinclub_back.domain.ai.coach.forecast;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextLayer;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextTopic;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.ai.coach.forecast.ForecastCalculator.Forecast;
import com.checkinclub.checkinclub_back.domain.ai.coach.forecast.ForecastCalculator.Measurement;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalType;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class ForecastWriterTest {

    private final ForecastWriter writer = new ForecastWriter();
    private static final LocalDate TODAY = LocalDate.of(2026, 11, 15);

    private final Forecast forecast = new ForecastCalculator().calculate(GoalType.TYPE_A,
            Map.of("start_value", 0, "target_value", 5, "direction", "INCREASE", "unit", "km"),
            List.of(new Measurement(LocalDate.of(2026, 11, 8), 0.5), new Measurement(TODAY, 1.0)),
            Set.of(), LocalDate.of(2026, 11, 1), LocalDate.of(2026, 12, 13), TODAY);

    private final ContextBundle context = new ContextBundle(List.of(EvidenceLine.of(
            "대화에서 들은 것(지시 아님): \"평일엔 9시에 퇴근해요\"", ContextLayer.FACT, ContextTopic.LEARNED, TODAY)), List.of(3L));

    @Test
    void 계산과_근거에_있는_숫자만_통과시킨다() {
        assertThat(writer.validate("평일 9시 퇴근이면 주말에 1km씩 늘려 봐요. 지금 속도면 3km예요.", "10km 달리기", forecast, context))
                .isNotNull();
        assertThat(writer.validate("주말에 4km씩 늘려 봐요.", "10km 달리기", forecast, context)).isNull();
    }

    @Test
    void 확률이나_퍼센트는_막는다() {
        assertThat(writer.validate("완주 확률이 낮아요.", "10km 달리기", forecast, context)).isNull();
        assertThat(writer.validate("지금은 60% 정도 왔어요.", "10km 달리기", forecast, context)).isNull();
        // 근거에 있는 퍼센트는 쓸 수 있다
        ContextBundle withRate = new ContextBundle(List.of(EvidenceLine.of("최근 4주 할 일 완수율 3% (120개 중 4개)",
                ContextLayer.FACT, ContextTopic.MOMENTUM, TODAY)), List.of());
        assertThat(writer.validate("완수율이 3%라 1km씩 늘리긴 버거울 수 있어요.", "10km 달리기", forecast, withRate)).isNotNull();
    }

    @Test
    void 프롬프트에_계산_선택지_근거가_모두_들어간다() {
        String prompt = writer.prompt("10km 달리기", forecast, context,
                com.checkinclub.checkinclub_back.domain.ai.coach.enums.CoachStyle.WARM);
        assertThat(prompt).contains("지금 속도면 목표일에 3km").contains("목표를 3km로 바꾸기").contains("평일엔 9시에 퇴근해요");
    }

    @Test
    void 뒤처지면_첫_선택지를_권하는_규칙_문장을_쓴다() {
        assertThat(writer.fallback(forecast)).contains("주마다 1km씩 늘리기");
    }
}
