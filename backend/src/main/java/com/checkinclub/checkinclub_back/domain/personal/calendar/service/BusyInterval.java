package com.checkinclub.checkinclub_back.domain.personal.calendar.service;

import java.time.Instant;

public record BusyInterval(Instant start, Instant end) {

    public BusyInterval {
        if (start == null || end == null || !end.isAfter(start)) {
            throw new IllegalArgumentException("바쁜 시간 구간이 올바르지 않습니다.");
        }
    }
}
