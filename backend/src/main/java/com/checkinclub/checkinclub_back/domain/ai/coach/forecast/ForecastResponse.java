package com.checkinclub.checkinclub_back.domain.ai.coach.forecast;

import com.checkinclub.checkinclub_back.domain.ai.coach.forecast.ForecastCalculator.Forecast;

import java.time.LocalDate;
import java.util.List;

/** 완주 전망. 숫자는 모두 규칙 계산이고 advice 만 AI 문장이다 */
public record ForecastResponse(
        Long goalId,
        String goalTitle,
        LocalDate targetDate,
        String status,
        String metric,
        String unit,
        Double current,
        Double target,
        Double projected,
        Double pacePerWeek,
        Double neededPerWeek,
        int daysLeft,
        List<LeverView> levers,
        String missing,
        String advice,
        boolean aiGenerated,
        Long eventId
) {
    public record LeverView(String title, String note, String tag) {}

    static ForecastResponse of(Long goalId, String goalTitle, LocalDate targetDate, Forecast f,
                               String advice, boolean aiGenerated, Long eventId) {
        return new ForecastResponse(goalId, goalTitle, targetDate, f.status().name(), f.metric(), f.unit(),
                f.current(), f.target(), f.projected(), f.pacePerWeek(), f.neededPerWeek(), f.daysLeft(),
                f.levers().stream().map(l -> new LeverView(l.title(), l.note(), l.tag().name())).toList(),
                f.missing(), advice, aiGenerated, eventId);
    }
}
