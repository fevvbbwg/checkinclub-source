package com.checkinclub.checkinclub_back.domain.personal.calendar.service;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public record CalendarSummary(
        LocalDateTime syncedAt,
        int rangeDays,
        int eventCount,
        double busyScoreThisWeek,
        double busyScoreNextWeek,
        Map<String, List<String>> weekdayFreeSlots,
        Map<String, List<String>> dateFreeSlots,
        List<RecurringBlock> recurringBlocks,
        List<String> heavyDays,
        boolean lowSignal
) {

    public Map<String, Object> toContextMap() {
        Map<String, Object> value = new LinkedHashMap<>();
        value.put("syncedAt", syncedAt.toString());
        value.put("rangeDays", rangeDays);
        value.put("eventCount", eventCount);
        value.put("busyScoreThisWeek", busyScoreThisWeek);
        value.put("busyScoreNextWeek", busyScoreNextWeek);
        value.put("weekdayFreeSlots", weekdayFreeSlots);
        value.put("dateFreeSlots", dateFreeSlots);
        value.put("recurringBlocks", recurringBlocks.stream()
                .map(block -> Map.of("day", block.day(), "time", block.time()))
                .toList());
        value.put("heavyDays", heavyDays);
        value.put("lowSignal", lowSignal);
        return value;
    }

    public record RecurringBlock(String day, String time) {
    }
}
