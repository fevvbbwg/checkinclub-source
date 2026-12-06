package com.checkinclub.checkinclub_back.domain.personal.calendar.service;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Component
public class CalendarSummarizer {

    public static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    public static final int RANGE_DAYS = 14;
    private static final LocalTime ACTIVE_START = LocalTime.of(7, 0);
    private static final LocalTime ACTIVE_END = LocalTime.of(23, 0);
    private static final long MIN_FREE_MINUTES = 30;
    private static final long HEAVY_DAY_MINUTES = 8 * 60;
    private static final long ACTIVE_MINUTES_PER_DAY = Duration.between(ACTIVE_START, ACTIVE_END).toMinutes();
    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("HH:mm");

    public CalendarSummary summarize(
            List<BusyInterval> sourceIntervals,
            LocalDate startDate,
            LocalDateTime syncedAt
    ) {
        List<BusyInterval> intervals = sourceIntervals == null ? List.of() : sourceIntervals;
        Map<String, LinkedHashSet<String>> freeSlotsByWeekday = new LinkedHashMap<>();
        Map<String, List<String>> dateFreeSlots = new LinkedHashMap<>();
        Map<RecurringKey, Integer> recurringCounts = new LinkedHashMap<>();
        List<String> heavyDays = new ArrayList<>();
        long firstWeekBusyMinutes = 0;
        long nextWeekBusyMinutes = 0;

        for (int dayOffset = 0; dayOffset < RANGE_DAYS; dayOffset++) {
            LocalDate date = startDate.plusDays(dayOffset);
            LocalDateTime activeStart = date.atTime(ACTIVE_START);
            LocalDateTime activeEnd = date.atTime(ACTIVE_END);
            List<LocalInterval> busyForDay = mergeBusyIntervals(intervals, activeStart, activeEnd);

            long busyMinutes = busyForDay.stream()
                    .mapToLong(interval -> Duration.between(interval.start(), interval.end()).toMinutes())
                    .sum();
            if (dayOffset < 7) {
                firstWeekBusyMinutes += busyMinutes;
            } else {
                nextWeekBusyMinutes += busyMinutes;
            }
            if (busyMinutes >= HEAVY_DAY_MINUTES) {
                heavyDays.add(date.toString());
            }

            String weekday = date.getDayOfWeek().name();
            LinkedHashSet<String> weekdaySlots = freeSlotsByWeekday.computeIfAbsent(
                    weekday,
                    ignored -> new LinkedHashSet<>()
            );
            List<LocalInterval> freeForDay = calculateFreeSlots(busyForDay, activeStart, activeEnd);
            dateFreeSlots.put(date.toString(), freeForDay.stream().map(this::format).toList());
            for (LocalInterval freeSlot : freeForDay) {
                weekdaySlots.add(format(freeSlot));
            }

            for (LocalInterval busy : busyForDay) {
                RecurringKey key = new RecurringKey(weekday, format(busy));
                recurringCounts.merge(key, 1, Integer::sum);
            }
        }

        Map<String, List<String>> weekdayFreeSlots = new LinkedHashMap<>();
        freeSlotsByWeekday.forEach((day, slots) -> weekdayFreeSlots.put(day, List.copyOf(slots)));

        List<CalendarSummary.RecurringBlock> recurringBlocks = recurringCounts.entrySet().stream()
                .filter(entry -> entry.getValue() >= 2)
                .map(entry -> new CalendarSummary.RecurringBlock(
                        entry.getKey().day(),
                        entry.getKey().time()
                ))
                .toList();

        return new CalendarSummary(
                syncedAt,
                RANGE_DAYS,
                intervals.size(),
                busyScore(firstWeekBusyMinutes),
                busyScore(nextWeekBusyMinutes),
                weekdayFreeSlots,
                dateFreeSlots,
                recurringBlocks,
                heavyDays,
                intervals.size() < 3
        );
    }

    private List<LocalInterval> mergeBusyIntervals(
            List<BusyInterval> intervals,
            LocalDateTime activeStart,
            LocalDateTime activeEnd
    ) {
        List<LocalInterval> clipped = intervals.stream()
                .map(interval -> new LocalInterval(
                        LocalDateTime.ofInstant(interval.start(), SEOUL),
                        LocalDateTime.ofInstant(interval.end(), SEOUL)
                ))
                .filter(interval -> interval.end().isAfter(activeStart) && interval.start().isBefore(activeEnd))
                .map(interval -> new LocalInterval(
                        interval.start().isBefore(activeStart) ? activeStart : interval.start(),
                        interval.end().isAfter(activeEnd) ? activeEnd : interval.end()
                ))
                .sorted(Comparator.comparing(LocalInterval::start))
                .toList();

        List<LocalInterval> merged = new ArrayList<>();
        for (LocalInterval next : clipped) {
            if (merged.isEmpty()) {
                merged.add(next);
                continue;
            }

            LocalInterval current = merged.get(merged.size() - 1);
            if (!next.start().isAfter(current.end())) {
                LocalDateTime laterEnd = next.end().isAfter(current.end()) ? next.end() : current.end();
                merged.set(merged.size() - 1, new LocalInterval(current.start(), laterEnd));
            } else {
                merged.add(next);
            }
        }
        return merged;
    }

    private List<LocalInterval> calculateFreeSlots(
            List<LocalInterval> busyIntervals,
            LocalDateTime activeStart,
            LocalDateTime activeEnd
    ) {
        List<LocalInterval> freeSlots = new ArrayList<>();
        LocalDateTime cursor = activeStart;

        for (LocalInterval busy : busyIntervals) {
            addFreeSlot(freeSlots, cursor, busy.start());
            if (busy.end().isAfter(cursor)) {
                cursor = busy.end();
            }
        }
        addFreeSlot(freeSlots, cursor, activeEnd);
        return freeSlots;
    }

    private void addFreeSlot(List<LocalInterval> freeSlots, LocalDateTime start, LocalDateTime end) {
        if (Duration.between(start, end).toMinutes() >= MIN_FREE_MINUTES) {
            freeSlots.add(new LocalInterval(start, end));
        }
    }

    private double busyScore(long busyMinutes) {
        double raw = (double) busyMinutes / (ACTIVE_MINUTES_PER_DAY * 7);
        return BigDecimal.valueOf(raw).setScale(2, RoundingMode.HALF_UP).doubleValue();
    }

    private String format(LocalInterval interval) {
        return interval.start().toLocalTime().format(TIME_FORMAT)
                + "-"
                + interval.end().toLocalTime().format(TIME_FORMAT);
    }

    private record LocalInterval(LocalDateTime start, LocalDateTime end) {
    }

    private record RecurringKey(String day, String time) {
    }
}
