package com.checkinclub.checkinclub_back.domain.personal.calendar.service;

import org.junit.jupiter.api.Test;

import java.time.*;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class CalendarSummarizerTest {

    private final CalendarSummarizer summarizer = new CalendarSummarizer();
    private final LocalDate startDate = LocalDate.of(2026, 10, 12);
    private final LocalDateTime syncedAt = LocalDateTime.of(2026, 10, 12, 6, 0);

    @Test
    void emptyCalendarUsesWholeActiveWindowAndMarksLowSignal() {
        CalendarSummary summary = summarizer.summarize(List.of(), startDate, syncedAt);

        assertTrue(summary.lowSignal());
        assertEquals(0, summary.eventCount());
        assertEquals(0.0, summary.busyScoreThisWeek());
        assertTrue(summary.weekdayFreeSlots().get("MONDAY").contains("07:00-23:00"));
    }

    @Test
    void calculatesHeavyDaysAndRecurringBusyBlocks() {
        List<BusyInterval> busy = List.of(
                interval(startDate, 9, 0, 10, 0),
                interval(startDate.plusDays(2), 7, 0, 16, 0),
                interval(startDate.plusDays(7), 9, 0, 10, 0)
        );

        CalendarSummary summary = summarizer.summarize(busy, startDate, syncedAt);

        assertFalse(summary.lowSignal());
        assertEquals(0.09, summary.busyScoreThisWeek());
        assertEquals(0.01, summary.busyScoreNextWeek());
        assertTrue(summary.heavyDays().contains("2026-10-14"));
        assertTrue(summary.recurringBlocks().contains(
                new CalendarSummary.RecurringBlock("MONDAY", "09:00-10:00")
        ));
    }

    @Test
    void mergesOverlappingBusyIntervalsBeforeFindingFreeTime() {
        List<BusyInterval> busy = List.of(
                interval(startDate, 8, 0, 10, 0),
                interval(startDate, 9, 0, 11, 0)
        );

        CalendarSummary summary = summarizer.summarize(busy, startDate, syncedAt);
        List<String> mondaySlots = summary.weekdayFreeSlots().get("MONDAY");

        assertTrue(mondaySlots.contains("07:00-08:00"));
        assertTrue(mondaySlots.contains("11:00-23:00"));
        assertFalse(mondaySlots.contains("10:00-23:00"));
    }

    private BusyInterval interval(LocalDate date, int startHour, int startMinute, int endHour, int endMinute) {
        Instant start = date.atTime(startHour, startMinute).atZone(CalendarSummarizer.SEOUL).toInstant();
        Instant end = date.atTime(endHour, endMinute).atZone(CalendarSummarizer.SEOUL).toInstant();
        return new BusyInterval(start, end);
    }

    @Test
    void preservesDifferentAvailabilityForSameWeekdayAcrossTwoWeeks() {
        CalendarSummary summary = summarizer.summarize(
                List.of(interval(startDate, 9, 0, 17, 0)), startDate, syncedAt);
        assertEquals(List.of("07:00-09:00", "17:00-23:00"), summary.dateFreeSlots().get("2026-10-12"));
        assertEquals(List.of("07:00-23:00"), summary.dateFreeSlots().get("2026-10-19"));
    }
}
