package com.checkinclub.checkinclub_back.domain.ai.coach.forecast;

import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalType;

import static com.checkinclub.checkinclub_back.domain.ai.coach.Josa.ieyo;
import static com.checkinclub.checkinclub_back.domain.ai.coach.Josa.ro;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 지금까지의 기록을 그대로 이어 목표일에 어디쯤 닿는지 계산한다. 성공 확률이 아니다.
 * 수치형은 측정값의 추세, 누적형은 최근 2주 합계, 습관형은 최근 2주에 체크인한 날로 속도를 잡는다.
 */
public class ForecastCalculator {

    /** 이보다 짧게 달렸으면 속도를 믿기 어렵다 */
    static final int MIN_DAYS = 7;
    static final int WINDOW_DAYS = 14;
    /** 지금 속도의 이 배수까지는 해 볼 만하다고 본다 */
    static final double REACHABLE = 1.5;

    public enum Status { ON_TRACK, BEHIND, DONE, NOT_ENOUGH, ENDED, UNSUPPORTED }

    public enum LeverTag { POSSIBLE, STRETCH, OPTION }

    public record Measurement(LocalDate date, double value) {}

    public record Lever(String title, String note, LeverTag tag) {}

    public record Forecast(Status status, String metric, String unit, Double current, Double target, Double projected,
                           Double pacePerWeek, Double neededPerWeek, int daysLeft, List<Lever> levers, String missing,
                           List<String> facts) {}

    public Forecast calculate(GoalType type, Map<String, Object> data, List<Measurement> measurements,
                              Set<LocalDate> activeDays, LocalDate start, LocalDate target, LocalDate today) {
        if (type == null || data == null || start == null || target == null || type == GoalType.TYPE_C) {
            return unsupported();
        }
        data = flatten(data);
        int daysLeft = (int) ChronoUnit.DAYS.between(today, target);
        int daysRun = (int) ChronoUnit.DAYS.between(start, today);
        return switch (type) {
            case TYPE_A -> reach(data, measurements, start, today, daysLeft, daysRun);
            case TYPE_B -> total(data, measurements, start, today, daysLeft, daysRun);
            case TYPE_D -> habit(data, activeDays, start, today, daysLeft, daysRun);
            default -> unsupported();
        };
    }

    // ───────────────────────────── 수치 도달형: 측정값의 추세

    private Forecast reach(Map<String, Object> data, List<Measurement> measurements, LocalDate start, LocalDate today,
                           int daysLeft, int daysRun) {
        Double startValue = number(data.get("start_value"));
        Double targetValue = number(data.get("target_value"));
        if (startValue == null || targetValue == null || startValue.equals(targetValue)) return unsupported();
        String unit = text(data.get("unit"));
        boolean up = !"DECREASE".equals(String.valueOf(data.getOrDefault("direction", "INCREASE")));

        List<Measurement> points = new ArrayList<>();
        points.add(new Measurement(start, startValue));
        measurements.stream()
                .filter(m -> !m.date().isBefore(start) && !m.date().isAfter(today))
                .sorted(Comparator.comparing(Measurement::date))
                .forEach(points::add);
        double current = points.get(points.size() - 1).value();
        List<String> facts = new ArrayList<>();
        facts.add(String.format("목표: %s%s → %s%s, 지금 %s%s", fmt(startValue), unit, fmt(targetValue), unit, fmt(current), unit));

        // 목표는 "3kg 빼기"(3 → 0)인데 몸무게(72kg)를 적는 식이면 추세를 이어 봐야 엉뚱한 값이 나온다
        double span = Math.abs(targetValue - startValue);
        if (current < Math.min(startValue, targetValue) - 2 * span || current > Math.max(startValue, targetValue) + 2 * span) {
            return new Forecast(Status.UNSUPPORTED, "최종 수치", unit, round(current), round(targetValue), null, null, null,
                    daysLeft, List.of(), "측정값이 목표 수치와 많이 달라요. 목표의 시작 · 목표 값을 확인해 주세요", facts);
        }
        if (reached(current, targetValue, up)) return done("최종 수치", unit, current, targetValue, daysLeft, facts);
        if (daysLeft < 0) return ended("최종 수치", unit, current, targetValue, facts);
        if (points.size() < 2 || daysRun < MIN_DAYS) {
            return notEnough("최종 수치", unit, current, targetValue, daysLeft, facts,
                    "측정 기록이 1주 넘게 쌓이면 전망을 보여 드려요");
        }

        double perDay = slope(points);
        double projected = current + perDay * daysLeft;
        double pace = perDay * 7;
        double needed = daysLeft == 0 ? targetValue - current : (targetValue - current) / daysLeft * 7;
        facts.add(String.format("지금 속도: 주 %s%s, 필요한 속도: 주 %s%s, 남은 날 %d일", fmt(pace), unit, fmt(needed), unit, daysLeft));
        facts.add(String.format("지금 속도면 목표일에 %s%s", fmt(projected), unit));

        boolean onTrack = reached(projected, targetValue, up);
        List<Lever> levers = new ArrayList<>();
        String verb = up ? "늘리기" : "줄이기";
        // 목표 쪽으로 움직이는 속도만 속도로 본다. 반대로 가고 있으면 0
        double towardPace = up ? pace : -pace;
        if (onTrack) {
            levers.add(new Lever("지금 속도 그대로", String.format("주 %s씩이면 충분해요", fmt(Math.abs(pace)) + unit), LeverTag.POSSIBLE));
        } else {
            levers.add(new Lever(String.format("주마다 %s씩 %s", fmt(Math.abs(needed)) + unit, verb),
                    "지금은 " + paceNote(towardPace, unit, up), tag(towardPace, Math.abs(needed))));
            if (towards(projected, current, up)) {
                levers.add(new Lever(String.format("목표를 %s 바꾸기", ro(fmt(projected) + unit)),
                        "지금 속도로 닿는 곳이에요", LeverTag.OPTION));
            }
        }
        return new Forecast(onTrack ? Status.ON_TRACK : Status.BEHIND, "최종 수치", unit, round(current), round(targetValue),
                round(projected), round(pace), round(needed), daysLeft, levers, null, facts);
    }

    // ───────────────────────────── 누적형: 최근 합계

    private Forecast total(Map<String, Object> data, List<Measurement> measurements, LocalDate start, LocalDate today,
                           int daysLeft, int daysRun) {
        Double targetTotal = number(data.get("target_total"));
        if (targetTotal == null || targetTotal <= 0) return unsupported();
        double current = orZero(number(data.get("current_total")));
        String unit = text(data.get("unit"));
        List<String> facts = new ArrayList<>();
        facts.add(String.format("목표: 누적 %s%s, 지금 %s%s", fmt(targetTotal), unit, fmt(current), unit));

        if (current >= targetTotal) return done("누적", unit, current, targetTotal, daysLeft, facts);
        if (daysLeft < 0) return ended("누적", unit, current, targetTotal, facts);
        if (daysRun < MIN_DAYS) {
            return notEnough("누적", unit, current, targetTotal, daysLeft, facts, "1주 넘게 기록하면 전망을 보여 드려요");
        }

        int window = Math.min(WINDOW_DAYS, daysRun);
        LocalDate from = today.minusDays(window);
        double recent = measurements.stream().filter(m -> m.date().isAfter(from) && !m.date().isAfter(today))
                .mapToDouble(Measurement::value).sum();
        double perDay = recent / window;
        double projected = current + perDay * daysLeft;
        double pace = perDay * 7;
        double needed = daysLeft == 0 ? targetTotal - current : (targetTotal - current) / daysLeft * 7;
        facts.add(String.format("최근 %d일 합계 %s%s, 지금 속도: 주 %s%s, 필요한 속도: 주 %s%s, 남은 날 %d일",
                window, fmt(recent), unit, fmt(pace), unit, fmt(needed), unit, daysLeft));
        facts.add(String.format("지금 속도면 목표일에 누적 %s%s", fmt(projected), unit));

        boolean onTrack = projected >= targetTotal;
        List<Lever> levers = new ArrayList<>();
        if (onTrack) {
            levers.add(new Lever("지금 속도 그대로", String.format("주 %s씩이면 충분해요", fmt(pace) + unit), LeverTag.POSSIBLE));
        } else {
            levers.add(new Lever(String.format("주마다 %s씩 쌓기", fmt(needed) + unit),
                    "지금은 " + ieyo("주 " + fmt(pace) + unit), tag(pace, needed)));
            if (projected > current) {
                levers.add(new Lever(String.format("목표를 누적 %s 바꾸기", ro(fmt(projected) + unit)),
                        "지금 속도로 닿는 곳이에요", LeverTag.OPTION));
            }
        }
        return new Forecast(onTrack ? Status.ON_TRACK : Status.BEHIND, "누적", unit, round(current), round(targetTotal),
                round(projected), round(pace), round(needed), daysLeft, levers, null, facts);
    }

    // ───────────────────────────── 습관형: 최근 체크인한 날

    private Forecast habit(Map<String, Object> data, Set<LocalDate> activeDays, LocalDate start, LocalDate today,
                           int daysLeft, int daysRun) {
        Double targetDays = number(data.get("target_days"));
        if (targetDays == null || targetDays <= 0) return unsupported();
        double current = orZero(number(data.get("success_days")));
        String unit = "일";
        List<String> facts = new ArrayList<>();
        facts.add(String.format("목표: %s일 성공, 지금 %s일", fmt(targetDays), fmt(current)));

        if (current >= targetDays) return done("성공한 날", unit, current, targetDays, daysLeft, facts);
        if (daysLeft < 0) return ended("성공한 날", unit, current, targetDays, facts);
        if (daysRun < MIN_DAYS) {
            return notEnough("성공한 날", unit, current, targetDays, daysLeft, facts, "1주 넘게 달리면 전망을 보여 드려요");
        }

        int window = Math.min(WINDOW_DAYS, daysRun);
        LocalDate from = today.minusDays(window);
        long recent = activeDays.stream().filter(d -> d.isAfter(from) && !d.isAfter(today)).count();
        double perDay = (double) recent / window;
        // 오늘을 포함해 남은 날마다 하루씩만 더할 수 있다
        int remainingDays = daysLeft + 1;
        double projected = Math.min(current + perDay * remainingDays, current + remainingDays);
        double pace = perDay * 7;
        double needed = (targetDays - current) / remainingDays * 7;
        facts.add(String.format("최근 %d일 중 %d일 체크인, 지금 속도: 주 %s일, 필요한 속도: 주 %s일, 남은 날 %d일",
                window, recent, fmt(pace), fmt(needed), remainingDays));
        facts.add(String.format("지금 속도면 목표일까지 %s일 성공", fmt(Math.floor(projected))));

        boolean onTrack = projected >= targetDays;
        List<Lever> levers = new ArrayList<>();
        if (onTrack) {
            levers.add(new Lever("지금 속도 그대로", String.format("주 %s일이면 충분해요", fmt(Math.ceil(pace))), LeverTag.POSSIBLE));
        } else {
            if (needed <= 7) {
                int days = (int) Math.ceil(needed);
                levers.add(new Lever(String.format("주 %d일 체크인하기", days),
                        "지금은 " + ieyo("주 " + fmt(pace) + "일"), tag(pace, days)));
            }
            levers.add(new Lever(String.format("목표를 %s 바꾸기", ro(fmt(Math.max(current, Math.floor(projected))) + "일")),
                    needed > 7 ? "남은 날을 매일 채워도 닿지 않아요" : "지금 속도로 닿는 곳이에요", LeverTag.OPTION));
        }
        return new Forecast(onTrack ? Status.ON_TRACK : Status.BEHIND, "성공한 날", unit, round(current), round(targetDays),
                (double) (long) Math.floor(projected), round(pace), round(needed), daysLeft, levers, null, facts);
    }

    // ───────────────────────────── 공통

    /** 예전 목표 일부는 설정이 {"TYPE_A이면": {...}} 처럼 한 겹 안에 들어 있다. 바깥 값이 있으면 바깥을 쓴다 */
    @SuppressWarnings("unchecked")
    static Map<String, Object> flatten(Map<String, Object> data) {
        if (data.containsKey("target_value") || data.containsKey("target_total") || data.containsKey("target_days")) return data;
        for (Object v : data.values()) {
            if (v instanceof Map<?, ?> inner && (inner.containsKey("target_value") || inner.containsKey("target_total")
                    || inner.containsKey("target_days"))) {
                Map<String, Object> merged = new java.util.HashMap<>((Map<String, Object>) inner);
                data.forEach((k, val) -> { if (!(val instanceof Map)) merged.put(k, val); });
                return merged;
            }
        }
        return data;
    }

    /** 최소제곱 기울기 (하루당) */
    static double slope(List<Measurement> points) {
        LocalDate origin = points.get(0).date();
        int n = points.size();
        double sx = 0, sy = 0, sxx = 0, sxy = 0;
        for (Measurement p : points) {
            double x = ChronoUnit.DAYS.between(origin, p.date());
            sx += x;
            sy += p.value();
            sxx += x * x;
            sxy += x * p.value();
        }
        double denom = n * sxx - sx * sx;
        return denom == 0 ? 0 : (n * sxy - sx * sy) / denom;
    }

    private static String paceNote(double towardPace, String unit, boolean up) {
        if (towardPace <= 0) return up ? "늘지 않고 있어요" : "줄지 않고 있어요";
        return ieyo("주 " + fmt(towardPace) + unit);
    }

    private static LeverTag tag(double pace, double needed) {
        return pace > 0 && needed <= pace * REACHABLE ? LeverTag.POSSIBLE : LeverTag.STRETCH;
    }

    private static boolean reached(double value, double target, boolean up) {
        return up ? value >= target : value <= target;
    }

    private static boolean towards(double projected, double current, boolean up) {
        return up ? projected > current : projected < current;
    }

    private Forecast done(String metric, String unit, double current, double target, int daysLeft, List<String> facts) {
        return new Forecast(Status.DONE, metric, unit, round(current), round(target), round(current), null, null,
                daysLeft, List.of(), null, facts);
    }

    private Forecast ended(String metric, String unit, double current, double target, List<String> facts) {
        return new Forecast(Status.ENDED, metric, unit, round(current), round(target), null, null, null,
                0, List.of(), null, facts);
    }

    private Forecast notEnough(String metric, String unit, double current, double target, int daysLeft,
                               List<String> facts, String missing) {
        return new Forecast(Status.NOT_ENOUGH, metric, unit, round(current), round(target), null, null, null,
                daysLeft, List.of(), missing, facts);
    }

    private Forecast unsupported() {
        return new Forecast(Status.UNSUPPORTED, null, "", null, null, null, null, null, 0, List.of(),
                "이 목표는 아직 전망을 계산할 수 없어요", List.of());
    }

    static Double round(double v) {
        return Math.round(v * 10) / 10.0;
    }

    /** 소수 첫째 자리까지, 0 은 떼고 */
    static String fmt(double v) {
        double r = round(v);
        return r == Math.rint(r) ? String.valueOf((long) r) : String.valueOf(r);
    }

    private static double orZero(Double v) {
        return v == null ? 0 : v;
    }

    private static String text(Object v) {
        return v == null ? "" : v.toString();
    }

    private static Double number(Object v) {
        if (v instanceof Number n) return n.doubleValue();
        if (v == null) return null;
        try {
            return Double.parseDouble(v.toString());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
