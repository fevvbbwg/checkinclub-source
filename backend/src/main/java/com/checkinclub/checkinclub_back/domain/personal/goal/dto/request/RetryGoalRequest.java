package com.checkinclub.checkinclub_back.domain.personal.goal.dto.request;

import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
public class RetryGoalRequest {
    private LocalDate startDate;
    private LocalDate targetDate;
}
