package com.checkinclub.checkinclub_back.domain.ai.coach.dto;

import com.checkinclub.checkinclub_back.domain.ai.coach.entity.DailyCondition;
import com.checkinclub.checkinclub_back.domain.ai.coach.entity.UserSituation;
import com.checkinclub.checkinclub_back.domain.ai.coach.enums.CoachStyle;

import java.time.LocalDate;

public final class CoachDtos {

    private CoachDtos() {
    }

    public record ConditionRequest(Integer score, String note) {}

    public record ConditionResponse(LocalDate date, int score, String note) {
        public static ConditionResponse from(DailyCondition c) {
            return new ConditionResponse(c.getDate(), c.getScore(), c.getNote());
        }
    }

    public record SituationRequest(String type, LocalDate startDate, LocalDate endDate, String note) {}

    public record SituationResponse(Long situationId, String type, String label, LocalDate startDate,
                                    LocalDate endDate, String note, boolean active) {
        public static SituationResponse from(UserSituation s, LocalDate today) {
            return new SituationResponse(s.getId(), s.getType().name(), s.getType().label(), s.getStartDate(),
                    s.getEndDate(), s.getNote(), s.isActiveOn(today));
        }
    }

    public record CoachStyleRequest(String style) {}

    public record CoachStyleResponse(String style, String label) {
        public static CoachStyleResponse from(CoachStyle style) {
            return new CoachStyleResponse(style.name(), style.label());
        }
    }
}
