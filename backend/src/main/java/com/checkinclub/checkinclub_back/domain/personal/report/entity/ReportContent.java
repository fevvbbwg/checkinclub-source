package com.checkinclub.checkinclub_back.domain.personal.report.entity;

import java.util.List;

/**
 * 리포트 본문. jsonb 한 칸에 통째로 저장한다.
 * 수치(stats · dayRates · timeBands · goalFits)는 규칙으로 계산하고,
 * 문장(headline · detail · missions · closing)은 AI 가 그 수치를 읽고 쓴다.
 */
public record ReportContent(
        boolean enoughData,
        boolean aiGenerated,
        Stats stats,
        List<DayRate> dayRates,
        List<TimeBand> timeBands,
        Persona persona,
        String headline,
        List<Insight> strengths,
        List<Insight> weaknesses,
        List<GoalFit> goalFits,
        String fitSummary,
        Prescription prescription,
        List<String> missions,
        String closing,
        Race race,
        Profile profile,
        Plan plan
) {

    public record Stats(
            int totalTasks,
            int completedTasks,
            int missedTasks,
            int skippedTasks,
            int completionRate,
            Integer prevCompletionRate,
            int checkinCount,
            int activeDays,
            int periodDays,
            int longestStreak,
            int lateCount,
            int tooHard,
            int justRight,
            int tooEasy
    ) {}

    /** day: 월 ~ 일, rate: 0~100, total 이 0 이면 그 요일엔 할 일이 없었다 */
    public record DayRate(String day, int rate, int total) {}

    public record TimeBand(String key, String label, String range, int count) {}

    public record Persona(String code, String name, String tagline, String description, List<String> traits) {}

    /** evidence 는 규칙이 뽑은 숫자 근거. AI 문장이 근거 없이 떠다니지 않게 항상 같이 보여준다 */
    public record Insight(String title, String detail, String evidence) {}

    public record GoalFit(Long goalId, String title, String goalType, String typeLabel, int rate, int total) {}

    public record Prescription(String title, String detail, String frequency, String timeSlot, List<String> focusDays) {}

    /**
     * 나라는 사람 — 설문(말한 것) · 캘린더(비어 있는 것) · 체크인(실제로 한 것)을 겹쳐 본다.
     * source 는 "설문" / "캘린더" / "체크인 기록" 중 하나. 근거가 어디서 왔는지 항상 같이 보여준다
     */
    public record Profile(
            String summary,
            List<Trait> traits,
            List<FreeWindow> freeWindows,
            Integer busyPercent,
            List<Insight> tendencies,
            boolean calendarConnected,
            boolean surveyDone
    ) {}

    public record Trait(String label, String value, String source) {}

    public record FreeWindow(String day, String time, String source, String note) {}

    /**
     * 캘린더 플랜 — 다음 며칠의 개인 일정 밀도(규칙)와 그날 할 만큼의 행동(규칙), 한 줄 조언(AI).
     * level: 여유 / 보통 / 빡빡, focus: 그날 권하는 강도
     */
    public record Plan(int busyPercent, int heavyCount, String bestDay, List<PlanDay> days) {}

    public record PlanDay(String date, String day, int busyMinutes, String level, String freeWindow,
                          String focus, List<String> actions, String tip) {}

    public record Race(String goalTitle, String goalType, String resultStatus, String medal, int aiRedesignCount) {}
}
