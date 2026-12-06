package com.checkinclub.checkinclub_back.domain.personal.report.service;

import com.checkinclub.checkinclub_back.domain.personal.calendar.repository.CalendarConnectionRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.CheckInStatus;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent.*;
import com.checkinclub.checkinclub_back.domain.personal.userContext.entity.UserContext;
import com.checkinclub.checkinclub_back.domain.personal.userContext.repository.UserContextRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * 나라는 사람 — 설문에서 말한 것, 캘린더에서 비어 있는 것, 체크인으로 실제 한 것을 겹쳐 본다.
 * 셋이 어긋나는 지점이 그 사람의 경향이다 (예: 점심이 힘들다고 했는데 실제로는 점심에 가장 잘 움직인다).
 */
@Component
@RequiredArgsConstructor
public class ReportProfiler {

    /** 체크인 습관은 리포트 기간보다 길게 본다 — 한 주만으로는 언제 여유가 있는지 알 수 없다 */
    private static final int HABIT_DAYS = 28;
    private static final int MIN_FREE_MINUTES = 60;

    private static final String SURVEY = "설문";
    private static final String CALENDAR = "캘린더";
    private static final String CHECKINS = "체크인 기록";

    private final UserContextRepository userContextRepository;
    private final CalendarConnectionRepository calendarConnectionRepository;
    private final CheckInRepository checkInRepository;

    public record Result(Profile profile, List<String> facts) {}

    /** 체크인 하나가 놓인 칸 — 요일 × 시간대 */
    private record Slot(DayOfWeek day, int band) {}

    public Result profile(Long userId, LocalDate end, Stats stats, List<DayRate> days) {
        List<Trait> traits = new ArrayList<>();
        List<FreeWindow> windows = new ArrayList<>();
        List<Insight> tendencies = new ArrayList<>();
        List<String> facts = new ArrayList<>();

        // ── 1. 설문: 내가 말한 나
        UserContext ctx = userContextRepository.findByUserId(userId).orElse(null);
        boolean surveyDone = ctx != null && ctx.getLifestyle() != null;
        if (surveyDone) {
            addTrait(traits, "생활", lifestyle(ctx.getLifestyle()), SURVEY);
            addTrait(traits, "하루 여유", availableTime(ctx.getAvailableTime()), SURVEY);
            addTrait(traits, "힘든 시간", hardTime(ctx.getHardTime()), SURVEY);
            addTrait(traits, "동기", motivation(ctx.getMotivation()), SURVEY);
            addTrait(traits, "지난 도전", pastAttempt(ctx.getPastAttempt()), SURVEY);
            facts.add(String.format("설문: %s · 하루 여유 %s · 힘든 시간 %s · 동기 %s · 지난 도전 %s",
                    lifestyle(ctx.getLifestyle()), availableTime(ctx.getAvailableTime()), hardTime(ctx.getHardTime()),
                    motivation(ctx.getMotivation()), pastAttempt(ctx.getPastAttempt())));
        }

        // ── 2. 체크인: 실제로 움직인 칸 (최근 4주)
        List<CheckIn> recent = checkInRepository
                .findByUserIdAndCheckinDateBetween(userId, end.minusDays(HABIT_DAYS - 1), end).stream()
                .filter(c -> c.getStatus() != CheckInStatus.REJECTED && c.getCreatedAt() != null)
                .toList();
        Map<Slot, Integer> slotCounts = new HashMap<>();
        int[] bandCounts = new int[5];
        for (CheckIn c : recent) {
            int band = bandIndex(c.getCreatedAt().getHour());
            bandCounts[band]++;
            slotCounts.merge(new Slot(c.getCheckinDate().getDayOfWeek(), band), 1, Integer::sum);
        }
        int topBand = -1;
        for (int i = 0; i < 5; i++) if (bandCounts[i] > 0 && (topBand < 0 || bandCounts[i] > bandCounts[topBand])) topBand = i;
        if (recent.size() >= 3 && topBand >= 0) {
            addTrait(traits, "실제로 움직이는 때",
                    String.format("%s (%d%%)", BANDS[topBand], ReportAnalyzer.rate(bandCounts[topBand], recent.size())), CHECKINS);
        }
        slotCounts.entrySet().stream()
                .filter(e -> e.getValue() >= 2)
                .sorted(Map.Entry.<Slot, Integer>comparingByValue().reversed())
                .limit(3)
                .forEach(e -> windows.add(new FreeWindow(dayName(e.getKey().day()), BANDS[e.getKey().band()] + " " + RANGES[e.getKey().band()],
                        CHECKINS, String.format("최근 4주 %d회 체크인", e.getValue()))));
        facts.add(String.format("최근 4주 체크인 %d회, 시간대: 새벽 %d · 오전 %d · 오후 %d · 저녁 %d · 심야 %d",
                recent.size(), bandCounts[0], bandCounts[1], bandCounts[2], bandCounts[3], bandCounts[4]));

        // ── 3. 캘린더: 비어 있는 시간
        Map<String, Object> cal = calendarSummary(userId, ctx);
        boolean calendarConnected = cal != null;
        Integer busyPercent = null;
        if (calendarConnected) {
            busyPercent = number(cal.get("busyScoreThisWeek")) == null ? null
                    : (int) Math.round(number(cal.get("busyScoreThisWeek")) * 100);
            boolean lowSignal = Boolean.TRUE.equals(cal.get("lowSignal"));
            if (lowSignal) {
                addTrait(traits, "캘린더", "일정이 적어 빈 시간 판단 보류", CALENDAR);
            } else {
                windows.addAll(0, calendarWindows(cal));
                List<String> heavy = heavyWeekdays(cal);
                if (!heavy.isEmpty()) addTrait(traits, "빡빡한 날", String.join(" · ", heavy), CALENDAR);
            }
            if (busyPercent != null) addTrait(traits, "이번 주 일정 밀도", busyPercent + "%", CALENDAR);
            facts.add(String.format("캘린더: 이번 주 일정 밀도 %s%%, 빈 시간 %s", busyPercent == null ? "?" : busyPercent,
                    windows.stream().filter(w -> CALENDAR.equals(w.source()))
                            .map(w -> w.day() + " " + w.time()).reduce((a, b) -> a + ", " + b).orElse("판단 보류")));
        }

        // ── 경향: 셋이 어긋나는 지점
        if (surveyDone) {
            hardTimeTendency(ctx, recent.size(), bandCounts, topBand, days).ifPresent(tendencies::add);
            loadTendency(ctx, stats, days).ifPresent(tendencies::add);
            pastTendency(ctx, stats).ifPresent(tendencies::add);
        }
        weekendTendency(days).ifPresent(tendencies::add);
        if (busyPercent != null) busyTendency(busyPercent, stats).ifPresent(tendencies::add);

        Profile profile = new Profile(
                summary(ctx, surveyDone, topBand, recent.size(), windows),
                traits, windows.stream().limit(4).toList(), busyPercent,
                tendencies.stream().limit(3).toList(), calendarConnected, surveyDone);
        return new Result(profile, facts);
    }

    // ───────────────────────────── 경향 규칙

    private Optional<Insight> hardTimeTendency(UserContext ctx, int total, int[] bands, int topBand, List<DayRate> days) {
        String hard = ctx.getHardTime();
        if (hard == null || total < 3) return Optional.empty();
        if ("WEEKEND".equals(hard)) {
            int weekend = rateOf(days, 5, 6), weekday = rateOf(days, 0, 4);
            if (weekend < 0 || weekday < 0) return Optional.empty();
            return Optional.of(weekend >= weekday
                    ? new Insight("주말이 힘들다더니 오히려 주말에 강해요", "설문과 달리 주말 달성률이 평일보다 높아요. 주말을 비워 둘 필요는 없어요.",
                        String.format("주말 %d%% · 평일 %d%%", weekend, weekday))
                    : new Insight("말한 대로 주말이 약해요", "스스로 아는 약점이에요. 주말엔 할 일을 하나로 줄여 두세요.",
                        String.format("주말 %d%% · 평일 %d%%", weekend, weekday)));
        }
        int hardBand = switch (hard) {
            case "MORNING" -> 1;
            case "LUNCH" -> 2;
            default -> 3;
        };
        if (hardBand == topBand) {
            return Optional.of(new Insight("힘들다던 시간이 오히려 내 시간",
                    String.format("설문에선 %s이 어렵다고 했지만 실제 체크인은 그 시간에 가장 많아요.", hardTime(hard)),
                    String.format("%s 체크인 %d회 / 전체 %d회", BANDS[hardBand], bands[hardBand], total)));
        }
        if (bands[hardBand] == 0) {
            return Optional.of(new Insight("힘든 시간은 확실히 피하고 있어요",
                    String.format("%s엔 한 번도 체크인하지 않았어요. 할 일을 그 시간에 두지 않는 게 맞아요.", hardTime(hard)),
                    String.format("%s 체크인 0회", BANDS[hardBand])));
        }
        return Optional.empty();
    }

    private Optional<Insight> loadTendency(UserContext ctx, Stats s, List<DayRate> days) {
        long dayCount = days.stream().filter(d -> d.total() > 0).count();
        if (dayCount == 0 || ctx.getAvailableTime() == null) return Optional.empty();
        double perDay = (double) s.totalTasks() / Math.max(1, s.periodDays());
        if ("UNDER_30M".equals(ctx.getAvailableTime()) && perDay >= 2.5) {
            return Optional.of(new Insight("여유보다 많은 할 일",
                    "하루 30분도 안 된다고 했는데 할 일은 그보다 많이 잡혀 있어요. 의지보다 설계가 먼저 무너져요.",
                    String.format("하루 평균 할 일 %.1f개 · 여유 30분 미만", perDay)));
        }
        if ("OVER_1H".equals(ctx.getAvailableTime()) && s.completionRate() < 50) {
            return Optional.of(new Insight("시간보다 시작이 문제",
                    "하루 1시간 넘게 여유가 있다고 했어요. 부족한 건 시간이 아니라 시작 신호예요.",
                    String.format("여유 1시간+ · 달성률 %d%%", s.completionRate())));
        }
        return Optional.empty();
    }

    private Optional<Insight> pastTendency(UserContext ctx, Stats s) {
        if (!"FAILED".equals(ctx.getPastAttempt()) || s.totalTasks() < ReportAnalyzer.MIN_TASKS) return Optional.empty();
        if (s.completionRate() >= 50) {
            return Optional.of(new Insight("지난 실패를 넘어서는 중",
                    "예전에 한 번 멈춘 적이 있다고 했지만 이번엔 절반을 넘겼어요.",
                    String.format("지난 도전 실패 · 지금 %d%%", s.completionRate())));
        }
        return Optional.of(new Insight("지난번과 같은 지점을 조심해요",
                "예전에 멈춘 경험이 있다고 했어요. 지금 속도가 그때와 비슷한지 돌아볼 때예요.",
                String.format("지난 도전 실패 · 지금 %d%%", s.completionRate())));
    }

    private Optional<Insight> weekendTendency(List<DayRate> days) {
        int weekend = rateOf(days, 5, 6), weekday = rateOf(days, 0, 4);
        if (weekend < 0 || weekday < 0 || Math.abs(weekend - weekday) < 25) return Optional.empty();
        return Optional.of(weekend > weekday
                ? new Insight("주말에 몰아서 하는 타입", "평일보다 주말에 훨씬 잘 지켜요. 평일 할 일은 가볍게 두는 게 맞아요.",
                    String.format("주말 %d%% · 평일 %d%%", weekend, weekday))
                : new Insight("평일 루틴형", "평일엔 잘 지키다가 주말에 풀어져요. 주말엔 할 일을 하나만 남겨 보세요.",
                    String.format("평일 %d%% · 주말 %d%%", weekday, weekend)));
    }

    private Optional<Insight> busyTendency(int busy, Stats s) {
        if (s.totalTasks() < ReportAnalyzer.MIN_TASKS) return Optional.empty();
        if (busy >= 50 && s.completionRate() >= 60) {
            return Optional.of(new Insight("바쁜 주에도 버티는 타입", "일정이 꽉 찬 주인데도 할 일을 지켰어요.",
                    String.format("일정 밀도 %d%% · 달성률 %d%%", busy, s.completionRate())));
        }
        if (busy < 25 && s.completionRate() < 40) {
            return Optional.of(new Insight("빈 시간이 많을수록 미뤄요", "캘린더는 여유로운데 달성률은 낮아요. 빈 시간에 할 일을 직접 박아 두세요.",
                    String.format("일정 밀도 %d%% · 달성률 %d%%", busy, s.completionRate())));
        }
        return Optional.empty();
    }

    /** from~to 요일 인덱스(월=0)의 합산 달성률. 할 일이 2개 미만이면 -1 */
    private int rateOf(List<DayRate> days, int from, int to) {
        int total = 0, done = 0;
        for (int i = from; i <= to && i < days.size(); i++) {
            total += days.get(i).total();
            done += Math.round(days.get(i).rate() * days.get(i).total() / 100f);
        }
        return total < ReportAnalyzer.MIN_DAY_TASKS ? -1 : ReportAnalyzer.rate(done, total);
    }

    private String summary(UserContext ctx, boolean surveyDone, int topBand, int checkins, List<FreeWindow> windows) {
        List<String> parts = new ArrayList<>();
        if (surveyDone) {
            parts.add(String.format("%s이고 하루 %s 정도 여유가 있다고 했어요.", lifestyle(ctx.getLifestyle()), availableTime(ctx.getAvailableTime())));
        }
        if (checkins >= 3 && topBand >= 0) parts.add(String.format("실제로는 %s에 가장 많이 움직여요.", BANDS[topBand]));
        if (!windows.isEmpty()) parts.add(String.format("%s %s가 가장 확실한 내 시간이에요.", windows.get(0).day() + "요일", windows.get(0).time()));
        return parts.isEmpty() ? "설문과 캘린더를 연결하면 나를 더 정확히 읽어 드릴게요." : String.join(" ", parts);
    }

    // ───────────────────────────── 캘린더

    @SuppressWarnings("unchecked")
    private Map<String, Object> calendarSummary(Long userId, UserContext ctx) {
        Map<String, Object> s = calendarConnectionRepository.findByUserId(userId)
                .map(c -> c.getLatestSummary())
                .filter(m -> m != null && !m.isEmpty())
                .orElse(null);
        if (s == null && ctx != null && ctx.getAiContextData() != null && ctx.getAiContextData().get("calendar") instanceof Map<?, ?> m) {
            s = (Map<String, Object>) m;
        }
        return s;
    }

    @SuppressWarnings("unchecked")
    private List<FreeWindow> calendarWindows(Map<String, Object> cal) {
        if (!(cal.get("weekdayFreeSlots") instanceof Map<?, ?> slots)) return List.of();
        List<FreeWindow> out = new ArrayList<>();
        List<long[]> lengths = new ArrayList<>();
        for (Map.Entry<?, ?> e : slots.entrySet()) {
            if (!(e.getValue() instanceof List<?> list)) continue;
            String best = null;
            long bestMin = 0;
            for (Object o : list) {
                long m = minutes(String.valueOf(o));
                if (m > bestMin) { bestMin = m; best = String.valueOf(o); }
            }
            if (best == null || bestMin < MIN_FREE_MINUTES) continue;
            DayOfWeek day;
            try { day = DayOfWeek.valueOf(String.valueOf(e.getKey())); } catch (Exception ex) { continue; }
            out.add(new FreeWindow(dayName(day), best.replace("-", "–"), CALENDAR,
                    String.format("빈 시간 %d시간%s", bestMin / 60, bestMin % 60 == 0 ? "" : " " + bestMin % 60 + "분")));
            lengths.add(new long[]{out.size() - 1, bestMin});
        }
        lengths.sort((a, b) -> Long.compare(b[1], a[1]));
        return lengths.stream().limit(2).map(l -> out.get((int) l[0])).toList();
    }

    private List<String> heavyWeekdays(Map<String, Object> cal) {
        if (!(cal.get("heavyDays") instanceof List<?> list)) return List.of();
        return list.stream()
                .map(o -> { try { return LocalDate.parse(String.valueOf(o)).getDayOfWeek(); } catch (Exception e) { return null; } })
                .filter(Objects::nonNull).distinct().sorted().map(ReportProfiler::dayName).toList();
    }

    private static long minutes(String slot) {
        try {
            String[] p = slot.split("-");
            return ChronoUnit.MINUTES.between(LocalTime.parse(p[0]), LocalTime.parse(p[1]));
        } catch (Exception e) {
            return 0;
        }
    }

    private static Double number(Object o) {
        return o instanceof Number n ? n.doubleValue() : null;
    }

    // ───────────────────────────── 이름

    private static final String[] BANDS = {"새벽", "오전", "오후", "저녁", "심야"};
    private static final String[] RANGES = {"04–08시", "08–12시", "12–18시", "18–22시", "22–04시"};

    private static int bandIndex(int hour) {
        if (hour >= 4 && hour < 8) return 0;
        if (hour >= 8 && hour < 12) return 1;
        if (hour >= 12 && hour < 18) return 2;
        if (hour >= 18 && hour < 22) return 3;
        return 4;
    }

    static String dayName(DayOfWeek d) {
        return "월화수목금토일".substring(d.getValue() - 1, d.getValue());
    }

    private static void addTrait(List<Trait> traits, String label, String value, String source) {
        if (value != null && !value.isBlank()) traits.add(new Trait(label, value, source));
    }

    private static String lifestyle(String v) {
        if (v == null) return null;
        return switch (v) {
            case "OFFICE_WORKER" -> "직장인";
            case "STUDENT" -> "학생";
            case "FREELANCER" -> "프리랜서";
            default -> "기타";
        };
    }

    private static String availableTime(String v) {
        if (v == null) return null;
        return switch (v) {
            case "UNDER_30M" -> "30분 미만";
            case "UNDER_1H" -> "30분~1시간";
            case "OVER_1H" -> "1시간 이상";
            default -> null;
        };
    }

    private static String hardTime(String v) {
        if (v == null) return null;
        return switch (v) {
            case "MORNING" -> "아침";
            case "LUNCH" -> "점심";
            case "EVENING" -> "저녁";
            case "WEEKEND" -> "주말";
            default -> null;
        };
    }

    private static String motivation(String v) {
        if (v == null) return null;
        return switch (v) {
            case "HEALTH" -> "건강";
            case "CAREER" -> "커리어";
            case "HABIT" -> "습관";
            case "STUDY" -> "공부";
            default -> "기타";
        };
    }

    private static String pastAttempt(String v) {
        if (v == null) return null;
        return switch (v) {
            case "NONE" -> "처음 도전";
            case "FAILED" -> "멈춘 적 있음";
            case "SUCCEEDED" -> "해낸 적 있음";
            default -> null;
        };
    }
}
