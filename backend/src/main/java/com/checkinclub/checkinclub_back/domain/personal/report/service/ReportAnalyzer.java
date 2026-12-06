package com.checkinclub.checkinclub_back.domain.personal.report.service;

import com.checkinclub.checkinclub_back.domain.personal.aiDesign.repository.AIDesignHistoryRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.CheckInDifficulty;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.CheckInStatus;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalType;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent.*;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/**
 * 리포트의 뼈대를 규칙으로 만든다. 숫자 · 유형 · 강점과 약점의 주제는 여기서 정해지고,
 * 문장도 일단 템플릿으로 채워 둔다. AI 는 이 초안의 문장만 다시 쓴다 — AI 가 실패해도 리포트는 나온다.
 */
@Component
@RequiredArgsConstructor
public class ReportAnalyzer {

    static final ZoneId KST = ZoneId.of("Asia/Seoul");
    /** 이보다 할 일이 적으면 유형을 판정하지 않는다 — 3개로 사람을 규정하면 사주가 된다 */
    static final int MIN_TASKS = 5;
    /** 요일 · 시간대를 근거로 쓰려면 최소 이만큼은 쌓여야 한다 — 할 일 1개로 "수요일 100%" 라고 하지 않도록 */
    static final int MIN_DAY_TASKS = 2;
    static final int MIN_BAND_CHECKINS = 3;

    private static final String[] DAY_NAMES = {"월", "화", "수", "목", "금", "토", "일"};

    private final DailyCheckinTaskRepository taskRepository;
    private final CheckInRepository checkInRepository;
    private final GoalRepository goalRepository;
    private final AIDesignHistoryRepository aiDesignHistoryRepository;
    private final ReportProfiler profiler;

    /** 초안과, AI 프롬프트에 넘길 사실 목록 */
    public record Draft(ReportContent content, List<String> facts) {}

    @Transactional(readOnly = true)
    public Draft analyzeWeekly(Long userId, LocalDate start, LocalDate end) {
        LocalDate today = LocalDate.now(KST);
        List<DailyCheckinTask> tasks = due(taskRepository.findByUserIdAndTaskDateBetween(userId, start, end), today);
        List<CheckIn> checkIns = valid(checkInRepository.findByUserIdAndCheckinDateBetween(userId, start, end));

        List<DailyCheckinTask> prevTasks = due(
                taskRepository.findByUserIdAndTaskDateBetween(userId, start.minusDays(7), start.minusDays(1)), today);
        Integer prevRate = prevTasks.isEmpty() ? null : rate(countCompleted(prevTasks), prevTasks.size());

        return build(userId, tasks, checkIns, start, end, today, prevRate, null);
    }

    @Transactional(readOnly = true)
    public Draft analyzeRace(Long userId, Long goalId) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND));
        if (!goal.getUser().getId().equals(userId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }

        LocalDate today = LocalDate.now(KST);
        LocalDate start = goal.getStartDate();
        LocalDate end = goal.getTargetDate();
        List<DailyCheckinTask> tasks = due(
                taskRepository.findByGoalIdAndUserIdAndTaskDateBetweenOrderByTaskDateAsc(goalId, userId, start, end), today);
        List<CheckIn> checkIns = valid(checkInRepository.findByUserIdAndAction_Goal_IdOrderByCreatedAtDesc(userId, goalId))
                .stream()
                .filter(c -> !c.getCheckinDate().isBefore(start) && !c.getCheckinDate().isAfter(end))
                .toList();

        int redesigns = aiDesignHistoryRepository.findByGoalIdAndDesignType(goalId, "REDESIGN").size()
                + aiDesignHistoryRepository.findByGoalIdAndDesignType(goalId, "UPGRADE").size();
        double goalRate = goal.getCompletionRate() == null ? 0 : goal.getCompletionRate().doubleValue();
        Race race = new Race(
                goal.getTitle(),
                typeLabel(goal.getGoalType()),
                goalRate >= 90 ? "COMPLETED" : goalRate >= 50 ? "PARTIAL" : "FAILED",
                goal.getMedalType() != null ? goal.getMedalType().name() : null,
                redesigns
        );

        return build(userId, tasks, checkIns, start, end, today, null, race);
    }

    // ───────────────────────────── 조립

    private Draft build(Long userId, List<DailyCheckinTask> tasks, List<CheckIn> checkIns,
                        LocalDate start, LocalDate end, LocalDate today, Integer prevRate, Race race) {

        int total = tasks.size();
        int completed = countCompleted(tasks);
        int skipped = (int) tasks.stream().filter(t -> t.getStatus() == ActionTaskStatusType.SKIPPED).count();
        int missed = total - completed - skipped;
        int completionRate = rate(completed, total);

        Set<LocalDate> activeDates = new TreeSet<>();
        checkIns.forEach(c -> activeDates.add(c.getCheckinDate()));
        tasks.stream().filter(t -> t.getStatus() == ActionTaskStatusType.COMPLETED)
                .forEach(t -> activeDates.add(t.getTaskDate()));

        LocalDate lastDay = end.isAfter(today) ? today : end;
        int periodDays = (int) Math.max(1, ChronoUnit.DAYS.between(start, lastDay) + 1);
        int lateCount = (int) checkIns.stream().filter(c -> Boolean.TRUE.equals(c.getIsLate())).count();
        Map<CheckInDifficulty, Long> diff = checkIns.stream()
                .filter(c -> c.getDifficulty() != null)
                .collect(Collectors.groupingBy(CheckIn::getDifficulty, Collectors.counting()));

        Stats stats = new Stats(
                total, completed, missed, skipped, completionRate, prevRate,
                checkIns.size(), activeDates.size(), periodDays, longestStreak(activeDates), lateCount,
                diff.getOrDefault(CheckInDifficulty.TOO_HARD, 0L).intValue(),
                diff.getOrDefault(CheckInDifficulty.JUST_RIGHT, 0L).intValue(),
                diff.getOrDefault(CheckInDifficulty.TOO_EASY, 0L).intValue()
        );

        List<DayRate> dayRates = dayRates(tasks);
        List<TimeBand> timeBands = timeBands(checkIns, tasks);
        List<GoalFit> goalFits = goalFits(tasks);
        boolean enough = total >= MIN_TASKS;

        int bandTotal = timeBands.stream().mapToInt(TimeBand::count).sum();
        TimeBand topBand = bandTotal < MIN_BAND_CHECKINS ? null : timeBands.stream().filter(b -> b.count() > 0)
                .max(Comparator.comparingInt(TimeBand::count)).orElse(null);
        int topBandShare = topBand == null ? 0 : rate(topBand.count(), bandTotal);

        Persona persona = persona(enough, stats, tasks, topBand, topBandShare);
        List<Insight> strengths = strengths(stats, dayRates, topBand, topBandShare, goalFits);
        List<Insight> weaknesses = weaknesses(stats, dayRates, goalFits);
        Prescription prescription = prescription(stats, dayRates, topBand);
        String fitSummary = fitSummary(goalFits);
        List<String> missions = missions(stats, dayRates, topBand);

        String headline = race != null
                ? String.format("'%s' 레이스, %s로 달렸어요", race.goalTitle(), persona.name())
                : enough
                    ? String.format("이번 주 당신은 %s였어요", persona.name())
                    : "아직 리포트를 쓰기엔 기록이 조금 부족해요";

        ReportProfiler.Result profile = profiler.profile(userId, lastDay, stats, dayRates);

        ReportContent content = new ReportContent(
                enough, false, stats, dayRates, timeBands, persona, headline,
                strengths, weaknesses, goalFits, fitSummary, prescription, missions,
                closing(completionRate, enough), race, profile.profile(), null
        );
        List<String> facts = new ArrayList<>(facts(stats, dayRates, timeBands, goalFits, race, start, lastDay));
        facts.addAll(profile.facts());
        return new Draft(content, facts);
    }

    // ───────────────────────────── 데이터 정리

    /** 아직 오지 않은 날의 할 일은 빼고, 지난 날의 PENDING 은 놓친 것으로 본다 */
    private List<DailyCheckinTask> due(List<DailyCheckinTask> tasks, LocalDate today) {
        return tasks.stream()
                .filter(t -> t.getGoal() == null || t.getGoal().getStatus() != GoalStatus.DELETED)
                .filter(t -> t.getStatus() != ActionTaskStatusType.PENDING || t.getTaskDate().isBefore(today))
                .toList();
    }

    private List<CheckIn> valid(List<CheckIn> checkIns) {
        return checkIns.stream().filter(c -> c.getStatus() != CheckInStatus.REJECTED).toList();
    }

    private int countCompleted(List<DailyCheckinTask> tasks) {
        return (int) tasks.stream().filter(t -> t.getStatus() == ActionTaskStatusType.COMPLETED).count();
    }

    static int rate(long part, long whole) {
        return whole == 0 ? 0 : (int) Math.round(part * 100.0 / whole);
    }

    private int longestStreak(Set<LocalDate> sortedDates) {
        int best = 0, cur = 0;
        LocalDate prev = null;
        for (LocalDate d : sortedDates) {
            cur = (prev != null && prev.plusDays(1).equals(d)) ? cur + 1 : 1;
            best = Math.max(best, cur);
            prev = d;
        }
        return best;
    }

    private List<DayRate> dayRates(List<DailyCheckinTask> tasks) {
        int[] tot = new int[7], done = new int[7];
        for (DailyCheckinTask t : tasks) {
            int i = t.getTaskDate().getDayOfWeek().getValue() - 1;
            tot[i]++;
            if (t.getStatus() == ActionTaskStatusType.COMPLETED) done[i]++;
        }
        List<DayRate> out = new ArrayList<>();
        for (int i = 0; i < 7; i++) out.add(new DayRate(DAY_NAMES[i], rate(done[i], tot[i]), tot[i]));
        return out;
    }

    /** 실제로 움직인 시각 — 체크인 시각을 쓰고, 체크인이 없으면 할 일 완료 시각을 쓴다 */
    private List<TimeBand> timeBands(List<CheckIn> checkIns, List<DailyCheckinTask> tasks) {
        List<LocalDateTime> times = checkIns.stream().map(CheckIn::getCreatedAt).filter(Objects::nonNull).toList();
        if (times.isEmpty()) {
            times = tasks.stream().map(DailyCheckinTask::getCompletedAt).filter(Objects::nonNull).toList();
        }
        int[] c = new int[5];
        for (LocalDateTime t : times) c[bandIndex(t.getHour())]++;
        return List.of(
                new TimeBand("dawn", "새벽", "04–08시", c[0]),
                new TimeBand("morning", "오전", "08–12시", c[1]),
                new TimeBand("afternoon", "오후", "12–18시", c[2]),
                new TimeBand("evening", "저녁", "18–22시", c[3]),
                new TimeBand("night", "심야", "22–04시", c[4])
        );
    }

    private int bandIndex(int hour) {
        if (hour >= 4 && hour < 8) return 0;
        if (hour >= 8 && hour < 12) return 1;
        if (hour >= 12 && hour < 18) return 2;
        if (hour >= 18 && hour < 22) return 3;
        return 4;
    }

    private List<GoalFit> goalFits(List<DailyCheckinTask> tasks) {
        Map<Goal, List<DailyCheckinTask>> byGoal = tasks.stream()
                .filter(t -> t.getGoal() != null)
                .collect(Collectors.groupingBy(DailyCheckinTask::getGoal, LinkedHashMap::new, Collectors.toList()));
        return byGoal.entrySet().stream()
                .map(e -> new GoalFit(
                        e.getKey().getId(),
                        e.getKey().getTitle(),
                        e.getKey().getGoalType() != null ? e.getKey().getGoalType().name() : null,
                        typeLabel(e.getKey().getGoalType()),
                        rate(countCompleted(e.getValue()), e.getValue().size()),
                        e.getValue().size()))
                .sorted(Comparator.comparingInt(GoalFit::rate).reversed())
                .toList();
    }

    static String typeLabel(GoalType type) {
        if (type == null) return "목표";
        return switch (type) {
            case TYPE_A -> "수치 도달형";
            case TYPE_B -> "누적 산출형";
            case TYPE_C -> "프로젝트형";
            case TYPE_D -> "습관 지속형";
        };
    }

    // ───────────────────────────── 유형

    private Persona persona(boolean enough, Stats s, List<DailyCheckinTask> tasks, TimeBand topBand, int topBandShare) {
        if (!enough) {
            return new Persona("warming_up", "탐색 중인 레이서", "나를 알아가는 첫 구간",
                    String.format("할 일 %d개가 쌓였어요. %d개 이상 쌓이면 유형을 판정해 드릴게요.", s.totalTasks(), MIN_TASKS),
                    List.of("데이터 수집 중"));
        }

        // 날짜별 완료 수로 리듬을 본다
        TreeMap<LocalDate, int[]> daily = new TreeMap<>();
        for (DailyCheckinTask t : tasks) {
            int[] v = daily.computeIfAbsent(t.getTaskDate(), d -> new int[2]);
            v[0]++;
            if (t.getStatus() == ActionTaskStatusType.COMPLETED) v[1]++;
        }
        int maxDayDone = daily.values().stream().mapToInt(v -> v[1]).max().orElse(0);
        List<int[]> days = new ArrayList<>(daily.values());
        int half = days.size() / 2;
        int firstRate = rate(days.subList(0, half).stream().mapToInt(v -> v[1]).sum(),
                days.subList(0, half).stream().mapToInt(v -> v[0]).sum());
        int secondRate = rate(days.subList(half, days.size()).stream().mapToInt(v -> v[1]).sum(),
                days.subList(half, days.size()).stream().mapToInt(v -> v[0]).sum());
        double activeRatio = (double) s.activeDays() / Math.max(1, daily.size());

        String code, name, tagline, desc, trait;
        if (s.completionRate() < 40) {
            code = "restart"; name = "재시동 레이서"; tagline = "엔진을 다시 데우는 중";
            desc = String.format("달성률 %d%%로 이번 구간은 숨을 고른 시기예요. 코스를 가볍게 하면 다시 속도가 붙어요.", s.completionRate());
            trait = "재정비 구간";
        } else if (s.completedTasks() >= 4 && daily.size() >= 4 && maxDayDone * 100 >= s.completedTasks() * 40) {
            code = "sprinter"; name = "몰아치기 스프린터"; tagline = "한 번 불붙으면 끝까지";
            desc = String.format("완료한 %d개 중 %d개를 하루에 끝냈어요. 폭발력은 크지만 쉬는 날이 길어지기 쉬워요.", s.completedTasks(), maxDayDone);
            trait = "집중 폭발형";
        } else if (half >= 2 && secondRate - firstRate >= 20) {
            code = "late_boost"; name = "후반 가속형"; tagline = "갈수록 빨라지는 타입";
            desc = String.format("앞쪽 달성률 %d%%에서 뒤쪽 %d%%로 끌어올렸어요. 시동이 늦게 걸리는 대신 마무리가 강해요.", firstRate, secondRate);
            trait = "뒷심";
        } else if (half >= 2 && firstRate - secondRate >= 20) {
            code = "early_burst"; name = "초반 질주형"; tagline = "출발선에서 가장 빠른 사람";
            desc = String.format("앞쪽 %d%%에서 뒤쪽 %d%%로 내려왔어요. 출발은 좋은데 후반 페이스 관리가 숙제예요.", firstRate, secondRate);
            trait = "스타트 대시";
        } else if (s.completionRate() >= 80 && activeRatio >= 0.7) {
            code = "pacemaker"; name = "꾸준한 페이스메이커"; tagline = "흔들리지 않는 일정한 속도";
            desc = String.format("할 일이 있던 날의 %d%%에 움직였고 달성률은 %d%%예요. 리듬 자체가 무기인 타입이에요.",
                    Math.round(activeRatio * 100), s.completionRate());
            trait = "일정한 리듬";
        } else {
            code = "cruiser"; name = "균형 잡힌 크루저"; tagline = "무리하지 않고 멀리 가는 타입";
            desc = String.format("달성률 %d%%로 큰 기복 없이 달렸어요. 잘 되는 요일을 하나 더 만들면 한 단계 올라가요.", s.completionRate());
            trait = "안정적인 주행";
        }

        String prefix = "";
        List<String> traits = new ArrayList<>();
        if (topBand != null && topBandShare >= 40) {
            prefix = switch (topBand.key()) {
                case "dawn" -> "새벽형 ";
                case "morning" -> "아침형 ";
                case "afternoon" -> "오후형 ";
                case "evening" -> "저녁형 ";
                default -> "올빼미형 ";
            };
            traits.add(String.format("%s %d%%", topBand.label(), topBandShare));
        }
        traits.add(trait);
        int rated = s.tooHard() + s.justRight() + s.tooEasy();
        if (rated >= 3) {
            if (s.tooHard() * 100 >= rated * 40) traits.add("버거운 코스");
            else if (s.tooEasy() * 100 >= rated * 40) traits.add("여유 있는 코스");
            else traits.add("딱 맞는 난이도");
        }
        return new Persona(code, prefix + name, tagline, desc, traits);
    }

    // ───────────────────────────── 강점 · 약점

    private List<Insight> strengths(Stats s, List<DayRate> days, TimeBand topBand, int topBandShare, List<GoalFit> fits) {
        List<Insight> out = new ArrayList<>();
        days.stream().filter(d -> d.total() >= MIN_DAY_TASKS && d.rate() >= 70)
                .max(Comparator.comparingInt(DayRate::rate).thenComparingInt(DayRate::total))
                .ifPresent(d -> out.add(new Insight(d.day() + "요일의 집중력",
                        String.format("%s요일엔 할 일을 거의 놓치지 않았어요. 이 요일의 조건을 다른 날에도 옮겨 보세요.", d.day()),
                        String.format("%s요일 달성률 %d%%", d.day(), d.rate()))));
        if (s.prevCompletionRate() != null && s.completionRate() - s.prevCompletionRate() >= 10) {
            out.add(new Insight("지난주보다 올라간 기록",
                    "한 주 만에 눈에 띄게 좋아졌어요. 이번 주에 바꾼 게 있다면 그대로 유지하세요.",
                    String.format("%d%% → %d%%", s.prevCompletionRate(), s.completionRate())));
        }
        if (s.longestStreak() >= 3) {
            out.add(new Insight("끊기지 않은 연속 기록",
                    "며칠 연속으로 움직였다는 건 습관이 자리 잡기 시작했다는 신호예요.",
                    String.format("최장 %d일 연속", s.longestStreak())));
        }
        if (topBand != null && topBandShare >= 50 && s.checkinCount() >= 3) {
            out.add(new Insight(topBand.label() + "의 루틴",
                    String.format("체크인 대부분이 %s에 몰려 있어요. 나에게 맞는 시간대를 이미 찾은 거예요.", topBand.label()),
                    String.format("체크인 %d%%가 %s(%s)", topBandShare, topBand.label(), topBand.range())));
        }
        if (s.lateCount() == 0 && s.checkinCount() >= 3) {
            out.add(new Insight("약속을 지키는 체크인",
                    "한 번도 늦지 않았어요. 정해둔 시간을 지키는 힘이 있어요.",
                    String.format("체크인 %d회 · 지각 0회", s.checkinCount())));
        }
        if (fits.size() >= 2 && fits.get(0).rate() >= 80) {
            GoalFit g = fits.get(0);
            out.add(new Insight("가장 잘 맞는 목표",
                    String.format("'%s'에서 가장 꾸준했어요.", g.title()),
                    String.format("%s · %d%%", g.typeLabel(), g.rate())));
        }
        if (out.isEmpty() && s.completedTasks() > 0) {
            out.add(new Insight("다시 출발선에 선 것",
                    "기록을 남겼다는 것 자체가 다음 주의 기준점이 돼요.",
                    String.format("완료 %d개", s.completedTasks())));
        }
        return out.stream().limit(2).toList();
    }

    private List<Insight> weaknesses(Stats s, List<DayRate> days, List<GoalFit> fits) {
        List<Insight> out = new ArrayList<>();
        days.stream().filter(d -> d.total() >= MIN_DAY_TASKS && d.rate() <= 50)
                .min(Comparator.comparingInt(DayRate::rate).thenComparing(DayRate::total, Comparator.reverseOrder()))
                .ifPresent(d -> out.add(new Insight(d.day() + "요일의 공백",
                        String.format("%s요일에 유독 할 일이 밀렸어요. 이 날은 양을 줄이거나 시간을 옮겨 보세요.", d.day()),
                        String.format("%s요일 달성률 %d%%", d.day(), d.rate()))));
        int rated = s.tooHard() + s.justRight() + s.tooEasy();
        if (rated >= 3 && s.tooHard() * 100 >= rated * 40) {
            out.add(new Insight("버거운 코스 난이도",
                    "힘들었다는 체크인이 많아요. 의지 문제가 아니라 설계 문제일 수 있어요.",
                    String.format("'힘들었어요' %d/%d회", s.tooHard(), rated)));
        }
        if (s.prevCompletionRate() != null && s.prevCompletionRate() - s.completionRate() >= 10) {
            out.add(new Insight("지난주보다 떨어진 페이스",
                    "한 주 사이에 속도가 줄었어요. 일정이 바빴는지, 코스가 무거웠는지 돌아볼 때예요.",
                    String.format("%d%% → %d%%", s.prevCompletionRate(), s.completionRate())));
        }
        if (s.missedTasks() >= 2) {
            out.add(new Insight("놓친 할 일",
                    "체크인 없이 지나간 할 일이 있어요. 알림 시간을 실제 움직이는 시간에 맞춰 보세요.",
                    String.format("놓침 %d개 / 전체 %d개", s.missedTasks(), s.totalTasks())));
        }
        if (s.lateCount() >= 2) {
            out.add(new Insight("늦어지는 체크인",
                    "하고 나서 기록이 늦어지는 경우가 있어요. 끝나자마자 바로 체크인하는 습관을 붙여 보세요.",
                    String.format("지각 %d회", s.lateCount())));
        }
        if (fits.size() >= 2 && fits.get(fits.size() - 1).rate() < 50) {
            GoalFit g = fits.get(fits.size() - 1);
            out.add(new Insight("손이 덜 가는 목표",
                    String.format("'%s'는 다른 목표보다 뒤처졌어요.", g.title()),
                    String.format("%s · %d%%", g.typeLabel(), g.rate())));
        }
        return out.stream().limit(2).toList();
    }

    // ───────────────────────────── 처방

    private Prescription prescription(Stats s, List<DayRate> days, TimeBand topBand) {
        int perWeek = (int) Math.round(s.totalTasks() * 7.0 / Math.max(7, s.periodDays()));
        int rated = s.tooHard() + s.justRight() + s.tooEasy();
        boolean tooHard = rated >= 3 && s.tooHard() * 100 >= rated * 40;
        boolean tooEasy = rated >= 3 && s.tooEasy() * 100 >= rated * 40;

        List<String> focusDays = days.stream().filter(d -> d.total() >= MIN_DAY_TASKS && d.rate() >= 50)
                .sorted(Comparator.comparingInt(DayRate::rate).reversed())
                .limit(3).map(DayRate::day).toList();
        String timeSlot = topBand != null ? topBand.label() + " " + topBand.range() : "기록이 더 필요해요";

        if (s.completionRate() < 50 || tooHard) {
            int target = Math.max(1, (int) Math.round(perWeek * 0.6));
            if (target >= perWeek) {
                // 이미 횟수가 적다 — 줄일 게 아니라 요일을 박아 넣어야 한다
                return new Prescription("요일부터 고정하기",
                        "횟수는 이미 적어요. 문제는 양이 아니라 언제 할지가 정해지지 않은 거예요. 요일과 시간을 하나로 못 박으세요.",
                        String.format("주 %d회 유지 · 요일 고정", Math.max(1, perWeek)), timeSlot, focusDays);
            }
            return new Prescription("강도를 낮춰 리듬부터",
                    "지금 코스는 내 생활보다 무거워요. 횟수를 줄이고 잘 되는 요일에만 배치해서 연속 기록부터 만드세요.",
                    String.format("주 %d회 → 주 %d회", perWeek, target), timeSlot, focusDays);
        }
        if (s.completionRate() >= 85 && (tooEasy || s.completionRate() >= 95)) {
            return new Prescription("한 단계 올려도 좋아요",
                    "지금 코스는 여유가 있어요. 횟수는 그대로 두고 한 번의 양을 10%만 늘려 보세요.",
                    String.format("주 %d회 유지 · 강도 +10%%", perWeek), timeSlot, focusDays);
        }
        return new Prescription("잘 되는 시간에 고정하기",
                "지금 강도는 적당해요. 가장 잘 되는 시간대와 요일에 할 일을 고정하면 달성률이 더 안정돼요.",
                String.format("주 %d회 유지", perWeek), timeSlot, focusDays);
    }

    private String fitSummary(List<GoalFit> fits) {
        if (fits.isEmpty()) return "";
        if (fits.size() == 1) {
            GoalFit g = fits.get(0);
            return String.format("%s 목표 '%s'를 %d%% 달성했어요.", g.typeLabel(), g.title(), g.rate());
        }
        GoalFit best = fits.get(0), worst = fits.get(fits.size() - 1);
        if (best.typeLabel().equals(worst.typeLabel())) {
            return String.format("'%s'(%d%%)가 '%s'(%d%%)보다 잘 맞았어요.", best.title(), best.rate(), worst.title(), worst.rate());
        }
        return String.format("%s(%d%%)이 %s(%d%%)보다 잘 맞는 편이에요.",
                best.typeLabel(), best.rate(), worst.typeLabel(), worst.rate());
    }

    private List<String> missions(Stats s, List<DayRate> days, TimeBand topBand) {
        List<String> out = new ArrayList<>();
        days.stream().filter(d -> d.total() >= MIN_DAY_TASKS && d.rate() <= 50)
                .min(Comparator.comparingInt(DayRate::rate))
                .ifPresent(d -> out.add(String.format("%s요일엔 할 일을 하나만 남기기", d.day())));
        if (topBand != null) out.add(String.format("%s(%s)에 체크인 알림 맞추기", topBand.label(), topBand.range()));
        out.add(String.format("%d일 연속 체크인 도전하기", Math.max(3, s.longestStreak() + 1)));
        if (out.size() < 3) out.add("끝나자마자 바로 체크인하기");
        return out.stream().limit(3).toList();
    }

    private String closing(int rate, boolean enough) {
        if (!enough) return "이번 주 기록이 쌓이면 나만의 유형을 알려드릴게요.";
        if (rate >= 85) return "이 페이스라면 결승선은 이미 보여요.";
        if (rate >= 50) return "절반을 넘겼어요. 리듬만 잡으면 금방이에요.";
        return "멈춘 게 아니라 숨을 고른 거예요. 다음 주에 다시 달려요.";
    }

    /** AI 에게 넘길 사실 — 여기 없는 숫자는 쓰지 못하게 한다 */
    private List<String> facts(Stats s, List<DayRate> days, List<TimeBand> bands, List<GoalFit> fits,
                               Race race, LocalDate start, LocalDate end) {
        List<String> f = new ArrayList<>();
        f.add(String.format("기간: %s ~ %s (%d일)", start, end, s.periodDays()));
        if (race != null) {
            f.add(String.format("레이스: '%s' (%s) · 결과 %s · 메달 %s · AI 재설계 %d회",
                    race.goalTitle(), race.goalType(), race.resultStatus(),
                    race.medal() == null ? "없음" : race.medal(), race.aiRedesignCount()));
        }
        f.add(String.format("할 일 %d개 중 완료 %d · 놓침 %d · 건너뜀 %d → 달성률 %d%%",
                s.totalTasks(), s.completedTasks(), s.missedTasks(), s.skippedTasks(), s.completionRate()));
        if (s.prevCompletionRate() != null) f.add(String.format("지난주 달성률 %d%%", s.prevCompletionRate()));
        f.add(String.format("체크인 %d회 · 움직인 날 %d일 · 최장 연속 %d일 · 지각 %d회",
                s.checkinCount(), s.activeDays(), s.longestStreak(), s.lateCount()));
        f.add(String.format("난이도 응답: 힘들었어요 %d · 적당했어요 %d · 너무 쉬웠어요 %d",
                s.tooHard(), s.justRight(), s.tooEasy()));
        // 할 일 1개짜리 요일은 넘기지 않는다 — AI 가 "수요일 100%" 를 근거로 삼지 않게
        f.add("요일별 달성률: " + days.stream().filter(d -> d.total() >= MIN_DAY_TASKS)
                .map(d -> d.day() + " " + d.rate() + "% (" + d.total() + "개)").collect(Collectors.joining(", ")));
        f.add("시간대별 체크인: " + bands.stream().filter(b -> b.count() > 0)
                .map(b -> b.label() + " " + b.count() + "회").collect(Collectors.joining(", ")));
        if (!fits.isEmpty()) {
            f.add("목표별 달성률: " + fits.stream()
                    .map(g -> String.format("'%s'(%s) %d%%", g.title(), g.typeLabel(), g.rate()))
                    .collect(Collectors.joining(", ")));
        }
        return f;
    }
}
