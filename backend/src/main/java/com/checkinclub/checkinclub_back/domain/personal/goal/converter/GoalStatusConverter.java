package com.checkinclub.checkinclub_back.domain.personal.goal.converter;

import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

@Converter(autoApply = false)
public class GoalStatusConverter implements AttributeConverter<GoalStatus, String> {

    @Override
    public String convertToDatabaseColumn(GoalStatus attribute) {
        if (attribute == null) {
            return null;
        }

        return switch (attribute) {
            case GOAL_ACTIVE -> "GOAL_ACTIVE";
            case GOAL_READY -> "READY";
            case PAUSED -> "PAUSED";
            case COMPLETED -> "COMPLETED";
            case DELETED -> "DELETED";
        };
    }

    @Override
    public GoalStatus convertToEntityAttribute(String dbData) {
        if (dbData == null || dbData.isBlank()) {
            return null;
        }

        return switch (dbData) {
            case "GOAL_ACTIVE", "ACTIVE" -> GoalStatus.GOAL_ACTIVE;
            case "READY", "GOAL_READY" -> GoalStatus.GOAL_READY;
            case "PAUSED" -> GoalStatus.PAUSED;
            case "COMPLETED" -> GoalStatus.COMPLETED;
            case "DELETED" -> GoalStatus.DELETED;
            default -> {
                try {
                    yield GoalStatus.valueOf(dbData);
                } catch (IllegalArgumentException e) {
                    yield null;
                }
            }
        };
    }
}
