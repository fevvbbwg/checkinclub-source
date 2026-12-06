package com.checkinclub.checkinclub_back.domain.ai.memory.service;

import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryKind;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.TextStyle;
import java.util.*;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/**
 * 체크인 기록을 규칙으로 집계해 사실 후보를 만든다.
 * 같은 입력이면 항상 같은 결과를 낸다. AI 를 쓰지 않는다.
 */
public class FactAggregator {

    static final int RECENT_DAYS = 28;
    static final int PATTERN_DAYS = 56;
    static final int MOMENTUM_DAYS = 7;

    static final int MIN_SAMPLES = 5;
    static final int MIN_WEEKDAY_SAMPLES = 3;
    static final double MIN_TIME_SHARE = 0.5;
    static final double MIN_RATE_GAP = 0.20;
    static final double MIN_MOMENTUM_GAP = 0.15;

    /** 할 일 하나의 결과. 오늘 이전 날짜만 완수/미완수로 센다 */
    public record TaskSample(LocalDate date, boolean completed, LocalDateTime completedAt, String actionKind) {}

    public record FactDraft(String factKey, MemoryKind kind, String statement, double confidence,
                            Map<String, Object> evidence) {}

    private enum TimeBand {
        MORNING("아침", "5~11시", 5, 11),
        DAYTIME("낮", "11~17시", 11, 17),
        EVENING("저녁", "17~22시", 17, 22),
        NIGHT("밤", "22~5시", 22, 5);

        final String label;
        final String range;
        final int from;
        final int to;

        TimeBand(String label, String range, int from, int to) {
            this.label = label;
            this.range = range;
            this.from = from;
            this.to = to;
        }

        static TimeBand of(int hour) {
            for (TimeBand band : values()) {
                boolean in = band.from < band.to
                        ? hour >= band.from && hour < band.to
                        : hour >= band.from || hour < band.to;
                if (in) return band;
            }
            return NIGHT;
        }
    }

    public List<FactDraft> aggregate(List<TaskSample> samples, LocalDate today) {
        List<FactDraft> facts = new ArrayList<>();
        completionRate(samples, today).ifPresent(facts::add);
        checkinTime(samples, today).ifPresent(facts::add);
        weekdayPattern(samples, today).ifPresent(facts::add);
        momentum(samples, today).ifPresent(facts::add);
        taskType(samples, today).ifPresent(facts::add);
        return facts;
    }

    // 최근 4주 완수율
    Optional<FactDraft> completionRate(List<TaskSample> samples, LocalDate today) {
        List<TaskSample> recent = past(samples, today, RECENT_DAYS);
        if (recent.size() < MIN_SAMPLES) return Optional.empty();

        long done = recent.stream().filter(TaskSample::completed).count();
        double rate = (double) done / recent.size();
        String statement = String.format("최근 4주 할 일 완수율 %d%% (%d개 중 %d개)", pct(rate), recent.size(), done);
        return Optional.of(new FactDraft("COMPLETION_RATE_28D", MemoryKind.COMPLETION_RATE, statement,
                confidence(recent.size(), 1.0),
                evidence(RECENT_DAYS, recent.size(), Map.of("done", done, "rate", round2(rate)))));
    }

    // 주로 체크인하는 시간대
    Optional<FactDraft> checkinTime(List<TaskSample> samples, LocalDate today) {
        List<LocalDateTime> times = samples.stream()
                .filter(s -> s.completed() && s.completedAt() != null)
                .filter(within(today, RECENT_DAYS))
                .map(TaskSample::completedAt)
                .toList();
        if (times.size() < MIN_SAMPLES) return Optional.empty();

        Map<TimeBand, Long> byBand = times.stream()
                .collect(Collectors.groupingBy(t -> TimeBand.of(t.getHour()),
                        () -> new EnumMap<>(TimeBand.class), Collectors.counting()));
        Map.Entry<TimeBand, Long> top = byBand.entrySet().stream()
                .max(Map.Entry.<TimeBand, Long>comparingByValue().thenComparing(e -> -e.getKey().ordinal()))
                .orElseThrow();
        double share = (double) top.getValue() / times.size();
        if (share < MIN_TIME_SHARE) return Optional.empty();

        TimeBand band = top.getKey();
        String statement = String.format("체크인은 주로 %s(%s)에 해요 · 최근 4주 완료 %d건 중 %d건(%d%%)",
                band.label, band.range, times.size(), top.getValue(), pct(share));
        Map<String, Object> counts = new LinkedHashMap<>();
        byBand.forEach((b, n) -> counts.put(b.name(), n));
        return Optional.of(new FactDraft("CHECKIN_TIME_BAND", MemoryKind.TIME_PREFERENCE, statement,
                confidence(times.size(), share),
                evidence(RECENT_DAYS, times.size(), Map.of("band", band.name(), "share", round2(share), "byBand", counts))));
    }

    // 요일별 완수율에서 가장 약한 요일과 강한 요일
    Optional<FactDraft> weekdayPattern(List<TaskSample> samples, LocalDate today) {
        List<TaskSample> window = past(samples, today, PATTERN_DAYS);
        Map<DayOfWeek, List<TaskSample>> byDay = window.stream()
                .collect(Collectors.groupingBy(s -> s.date().getDayOfWeek(), () -> new EnumMap<>(DayOfWeek.class), Collectors.toList()));

        Map<DayOfWeek, Double> rates = new EnumMap<>(DayOfWeek.class);
        byDay.forEach((day, list) -> {
            if (list.size() >= MIN_WEEKDAY_SAMPLES) rates.put(day, rate(list));
        });
        if (rates.size() < 2) return Optional.empty();

        Map.Entry<DayOfWeek, Double> weakest = rates.entrySet().stream().min(Map.Entry.comparingByValue()).orElseThrow();
        Map.Entry<DayOfWeek, Double> strongest = rates.entrySet().stream().max(Map.Entry.comparingByValue()).orElseThrow();
        double gap = strongest.getValue() - weakest.getValue();
        if (gap < MIN_RATE_GAP) return Optional.empty();

        String statement = String.format("%s 완수율이 가장 낮아요(%d%%) · 가장 높은 %s은 %d%%",
                dayName(weakest.getKey()), pct(weakest.getValue()), dayName(strongest.getKey()), pct(strongest.getValue()));
        Map<String, Object> byDayRate = new LinkedHashMap<>();
        rates.forEach((d, r) -> byDayRate.put(d.name(), round2(r)));
        return Optional.of(new FactDraft("WEEKDAY_GAP", MemoryKind.WEEKDAY_PATTERN, statement,
                confidence(window.size(), Math.min(1.0, gap * 2)),
                evidence(PATTERN_DAYS, window.size(), Map.of("weakest", weakest.getKey().name(),
                        "strongest", strongest.getKey().name(), "byDay", byDayRate))));
    }

    // 최근 7일과 그 전 3주의 완수율 비교
    Optional<FactDraft> momentum(List<TaskSample> samples, LocalDate today) {
        List<TaskSample> recent = between(samples, today.minusDays(MOMENTUM_DAYS), today);
        List<TaskSample> before = between(samples, today.minusDays(RECENT_DAYS), today.minusDays(MOMENTUM_DAYS));
        if (recent.size() < MIN_SAMPLES || before.size() < MIN_SAMPLES) return Optional.empty();

        double now = rate(recent);
        double prev = rate(before);
        double diff = now - prev;
        if (Math.abs(diff) < MIN_MOMENTUM_GAP) return Optional.empty();

        String direction = diff > 0 ? "높아요" : "낮아요";
        String statement = String.format("최근 7일 완수율 %d%%로 그 전 3주(%d%%)보다 %s", pct(now), pct(prev), direction);
        return Optional.of(new FactDraft("MOMENTUM_7D", MemoryKind.MOMENTUM, statement,
                confidence(recent.size() + before.size(), Math.min(1.0, Math.abs(diff) * 2.5)),
                evidence(RECENT_DAYS, recent.size() + before.size(), Map.of("recentRate", round2(now),
                        "previousRate", round2(prev), "direction", diff > 0 ? "UP" : "DOWN"))));
    }

    // 실행형 · 측정형 할 일의 완수율 차이
    Optional<FactDraft> taskType(List<TaskSample> samples, LocalDate today) {
        List<TaskSample> window = past(samples, today, PATTERN_DAYS);
        List<TaskSample> execution = window.stream().filter(s -> "EXECUTION".equals(s.actionKind())).toList();
        List<TaskSample> measurement = window.stream().filter(s -> "MEASUREMENT".equals(s.actionKind())).toList();
        if (execution.size() < MIN_SAMPLES || measurement.size() < MIN_SAMPLES) return Optional.empty();

        double exec = rate(execution);
        double meas = rate(measurement);
        if (Math.abs(exec - meas) < MIN_RATE_GAP) return Optional.empty();

        boolean measurementWeaker = meas < exec;
        String statement = measurementWeaker
                ? String.format("측정형 할 일 완수율(%d%%)이 실행형(%d%%)보다 낮아요", pct(meas), pct(exec))
                : String.format("실행형 할 일 완수율(%d%%)이 측정형(%d%%)보다 낮아요", pct(exec), pct(meas));
        return Optional.of(new FactDraft("TASK_TYPE_GAP", MemoryKind.TASK_TYPE, statement,
                confidence(window.size(), Math.min(1.0, Math.abs(exec - meas) * 2)),
                evidence(PATTERN_DAYS, window.size(), Map.of("executionRate", round2(exec),
                        "measurementRate", round2(meas)))));
    }

    /**
     * 표본이 많고 차이가 뚜렷할수록 높다.
     * 표본 5개면 약 0.48, 30개 이상이면 0.9 에서 시작하고, 차이가 약하면 최대 0.15 깎는다.
     */
    static double confidence(int samples, double strength) {
        double base = 0.4 + 0.5 * Math.min(1.0, samples / 30.0);
        double penalty = 0.15 * (1.0 - Math.max(0.0, Math.min(1.0, strength)));
        return round2(Math.max(0.1, base - penalty));
    }

    private static List<TaskSample> past(List<TaskSample> samples, LocalDate today, int days) {
        return between(samples, today.minusDays(days), today);
    }

    // [from, to) 구간. 오늘(to)은 아직 끝나지 않았으므로 넣지 않는다
    private static List<TaskSample> between(List<TaskSample> samples, LocalDate from, LocalDate to) {
        return samples.stream()
                .filter(s -> !s.date().isBefore(from) && s.date().isBefore(to))
                .toList();
    }

    private static Predicate<TaskSample> within(LocalDate today, int days) {
        LocalDate from = today.minusDays(days);
        return s -> !s.date().isBefore(from) && !s.date().isAfter(today);
    }

    private static double rate(List<TaskSample> list) {
        return list.isEmpty() ? 0 : (double) list.stream().filter(TaskSample::completed).count() / list.size();
    }

    private static Map<String, Object> evidence(int windowDays, int samples, Map<String, Object> detail) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("windowDays", windowDays);
        map.put("samples", samples);
        map.putAll(detail);
        return map;
    }

    private static String dayName(DayOfWeek day) {
        return day.getDisplayName(TextStyle.FULL, Locale.KOREAN);
    }

    private static int pct(double rate) {
        return (int) Math.round(rate * 100);
    }

    private static double round2(double v) {
        return Math.round(v * 100) / 100.0;
    }
}
