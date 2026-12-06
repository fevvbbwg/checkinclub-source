package com.checkinclub.checkinclub_back.dto.response;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDate;

@Getter
@AllArgsConstructor
public class DailyCheckinCountResponse {
    private LocalDate date;
    private long count;
}
