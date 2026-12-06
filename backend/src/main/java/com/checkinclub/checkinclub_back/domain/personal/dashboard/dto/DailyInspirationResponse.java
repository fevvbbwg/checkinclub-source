package com.checkinclub.checkinclub_back.domain.personal.dashboard.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class DailyInspirationResponse {
    private String quote;
    private String author;
    private String aiAdvice;
}
