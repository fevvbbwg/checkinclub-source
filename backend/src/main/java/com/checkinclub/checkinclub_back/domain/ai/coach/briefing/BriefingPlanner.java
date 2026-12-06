package com.checkinclub.checkinclub_back.domain.ai.coach.briefing;

import com.checkinclub.checkinclub_back.domain.ai.coach.enums.SituationType;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * 오늘 브리핑의 숫자와 판단. 몇 개를 어떤 순서로 할지, 왜 그렇게 정했는지를 규칙으로 정한다.
 * AI 를 쓰지 않으므로 같은 입력이면 항상 같은 결과다.
 */
public class BriefingPlanner {

    static final int BASE_PICKS = 3;
    static final long HEAVY_MINUTES = 8 * 60;

    private static final DateTimeFormatter MD = DateTimeFormatter.ofPattern("M/d");
    private static final Map<String, Integer> AVAILABLE_MINUTES = Map.of("UNDER_30M", 30, "UNDER_1H", 60);
    private static final Map<String, String> AVAILABLE_LABEL = Map.of(
            "UNDER_30M", "30분 미만", "UNDER_1H", "30분~1시간", "OVER_1H", "1시간 이상");
    private static final Map<String, String> HARD_LABEL = Map.of(
            "MORNING", "아침", "LUNCH", "점심", "EVENING", "저녁", "WEEKEND", "주말");

    public record TaskItem(Long taskId, String title, String goalTitle, String rationale,
                           Integer sequenceOrder, boolean completed, Integer estimatedMinutes) {}

    public record Situation(SituationType type, LocalDate endDate) {}

    public record Input(
            List<TaskItem> tasks,
            Integer conditionScore,
            List<Situation> situations,
            boolean calendarConnected,
            long busyMinutes,
            String availableTime,
            String hardTime,
            int currentStreak,
            int longestStreak,
            Fact momentum
    ) {}

    /** user_memory 에서 가져온 흐름 사실 */
    public record Fact(Long memoryId, String statement, String direction) {}

    public record Reason(String title, String body, String evidence, String source) {}

    public record Plan(
            String headline,
            int pendingCount,
            int pickLimit,
            List<TaskItem> picks,
            List<Reason> reasons,
            boolean heavyDay,
            List<Long> usedMemoryIds
    ) {
        /** 같은 판단에서 나온 브리핑인지 가르는 열쇠. 할 일을 하나 끝냈다고 바뀌지는 않는다 */
        public String planKey(Input input) {
            String situations = input.situations().stream()
                    .map(s -> s.type().name() + "~" + s.endDate())
                    .sorted()
                    .reduce((a, b) -> a + "," + b).orElse("");
            return String.join("|", "limit=" + pickLimit, "condition=" + input.conditionScore(),
                    "situations=" + situations, "heavy=" + heavyDay);
        }
    }

    public Plan plan(Input input) {
        List<TaskItem> pending = input.tasks().stream()
                .filter(t -> !t.completed())
                .sorted(Comparator.comparing((TaskItem t) -> t.sequenceOrder() == null ? Integer.MAX_VALUE : t.sequenceOrder())
                        .thenComparing(t -> t.taskId() == null ? Long.MAX_VALUE : t.taskId()))
                .toList();

        boolean heavy = input.calendarConnected() && input.busyMinutes() >= HEAVY_MINUTES;
        List<Reason> reasons = new ArrayList<>();
        int limit = BASE_PICKS;

        Integer score = input.conditionScore();
        if (score != null) {
            if (score <= 2) {
                limit = Math.min(limit, 1);
                reasons.add(new Reason("컨디션이 낮아요", "오늘은 하나만 해도 충분해요. 끝내면 오늘 몫을 채운 걸로 봐요.",
                        "오늘 컨디션 " + score + "/5", "컨디션"));
            } else if (score == 3) {
                limit = Math.min(limit, 2);
                reasons.add(new Reason("컨디션이 보통이에요", "무리하지 않게 두 개까지만 골랐어요.",
                        "오늘 컨디션 3/5", "컨디션"));
            } else {
                reasons.add(new Reason("컨디션이 좋아요", "평소 분량대로 달려도 돼요.",
                        "오늘 컨디션 " + score + "/5", "컨디션"));
            }
        }

        for (Situation situation : input.situations()) {
            int cap = situation.type() == SituationType.REST ? 1 : 2;
            limit = Math.min(limit, cap);
            reasons.add(new Reason(situationTitle(situation.type()),
                    situation.endDate().format(MD) + "까지는 " + cap + "개 이하로 줄여서 이어 가요.",
                    "상황 모드 · " + situation.type().label() + " ~" + situation.endDate().format(MD), "상황 모드"));
        }

        if (heavy) {
            limit = Math.min(limit, 1);
            reasons.add(new Reason("오늘 일정이 많아요", "워밍업 하나만 해도 오늘 몫 완주로 칠게요.",
                    String.format("개인 일정 약 %d시간 %d분", input.busyMinutes() / 60, input.busyMinutes() % 60), "캘린더"));
        }

        List<TaskItem> picks = new ArrayList<>(pending.subList(0, Math.min(limit, pending.size())));
        trimToAvailableTime(picks, input.availableTime());

        if (!picks.isEmpty() && picks.size() < pending.size() && reasons.isEmpty()) {
            reasons.add(new Reason("남은 할 일이 많아요",
                    String.format("남은 %d개를 한 번에 보면 부담이 커요. 순서가 빠른 %d개를 먼저 골랐어요.", pending.size(), picks.size()),
                    String.format("남은 할 일 %d개 · 먼저 할 일 %d개", pending.size(), picks.size()), "오늘 할 일"));
        }

        if (input.availableTime() != null && AVAILABLE_LABEL.containsKey(input.availableTime())) {
            String hard = input.hardTime() == null ? null : HARD_LABEL.get(input.hardTime());
            reasons.add(new Reason("설문에서 알려 준 시간을 봤어요",
                    hard != null ? "여유 시간과 힘든 시간을 함께 보고 분량을 판단해요." : "알려 준 여유 시간을 기준으로 분량을 판단해요.",
                    "하루 여유 " + AVAILABLE_LABEL.get(input.availableTime()) + (hard != null ? " · 힘든 때 " + hard : ""), "설문"));
        }

        List<Long> memoryIds = new ArrayList<>();
        Fact momentum = input.momentum();
        if (momentum != null) {
            boolean up = "UP".equals(momentum.direction());
            reasons.add(new Reason(up ? "요즘 흐름이 좋아요" : "최근 조금 내려왔어요",
                    up ? "지금 속도를 이어 가요." : "오늘은 작게 시작해도 돼요.",
                    momentum.statement(), "체키가 알아낸 사실"));
            if (momentum.memoryId() != null) memoryIds.add(momentum.memoryId());
        }

        if (input.currentStreak() > 0) {
            reasons.add(new Reason(input.currentStreak() + "일째 이어 가고 있어요",
                    pending.isEmpty() ? "오늘 기록까지 이어졌어요." : "오늘 하나만 해도 " + (input.currentStreak() + 1) + "일로 늘어요.",
                    String.format("현재 연속 %d일 · 최장 %d일", input.currentStreak(), Math.max(input.longestStreak(), input.currentStreak())),
                    "체크인"));
        }

        return new Plan(headline(input.tasks().size(), pending.size(), picks.size()), pending.size(), limit,
                List.copyOf(picks), List.copyOf(reasons), heavy, List.copyOf(memoryIds));
    }

    // 소요 시간을 아는 할 일만 있을 때, 설문의 하루 여유 시간을 넘기면 뒤에서부터 뺀다. 최소 하나는 남긴다
    private static void trimToAvailableTime(List<TaskItem> picks, String availableTime) {
        Integer cap = availableTime == null ? null : AVAILABLE_MINUTES.get(availableTime);
        if (cap == null || picks.isEmpty() || picks.stream().anyMatch(t -> t.estimatedMinutes() == null)) return;
        int total = picks.stream().mapToInt(TaskItem::estimatedMinutes).sum();
        while (picks.size() > 1 && total > cap) {
            total -= picks.remove(picks.size() - 1).estimatedMinutes();
        }
    }

    static String situationTitle(SituationType type) {
        if (type == SituationType.OTHER) return "상황 모드가 켜져 있어요";
        String label = type.label();
        char last = label.charAt(label.length() - 1);
        boolean hasFinal = last >= 0xAC00 && last <= 0xD7A3 && (last - 0xAC00) % 28 != 0;
        return label + (hasFinal ? "이에요" : "예요");
    }

    static String headline(int total, int pending, int picks) {
        if (total == 0) return "오늘은 잡힌 할 일이\n없어요";
        if (pending == 0) return "오늘 몫을\n다 끝냈어요";
        if (picks < pending) return "오늘은 " + picks + "개만\n먼저 달려요";
        return "오늘은 " + picks + "개를\n달리면 돼요";
    }
}
