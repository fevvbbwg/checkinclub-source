package com.checkinclub.checkinclub_back.domain.personal.goal.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.goal.enums.MedalType;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Builder
public class GoalHistoryAttemptResponse {
    private Long goalId;
    private int attemptNumber;
    private MedalType medal;
    private BigDecimal checkInRate;
    private LocalDate startDate;
    private LocalDate targetDate;
    private BigDecimal completionRate;
}
