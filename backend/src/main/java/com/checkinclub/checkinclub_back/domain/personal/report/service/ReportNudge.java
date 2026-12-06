package com.checkinclub.checkinclub_back.domain.personal.report.service;

import com.checkinclub.checkinclub_back.domain.personal.report.entity.PersonalReport;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent.DayRate;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent.TimeBand;

import java.time.DayOfWeek;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * 리포트가 이미 분석해 둔 내용(시간대 · 요일 · 처방 · 미션)으로 알림 문장을 만든다.
 * 알림마다 AI 를 새로 부르지 않는다 — 문장의 재료는 리포트를 만들 때 AI 가 쓴 것이다.
 */
public final class ReportNudge {

    private ReportNudge() {}

    public record Message(String title, String body) {}

    private static final String[] DAY_NAMES = {"월", "화", "수", "목", "금", "토", "일"};

    /** 시간대마다 알림을 보낼 시각. 시간대가 시작하고 조금 지나 할 일을 떠올리게 한다 */
    private static final Map<String, Integer> BAND_HOUR = Map.of(
            "dawn", 7,
            "morning", 9,
            "afternoon", 14,
            "evening", 19,
            "night", 21
    );

    private static final int MIN_DAY_TASKS = 2;

    /** 시간대를 말하려면 체크인이 이만큼은 있어야 한다 (ReportAnalyzer.MIN_BAND_CHECKINS 와 같다) */
    private static final int MIN_BAND_CHECKINS = ReportAnalyzer.MIN_BAND_CHECKINS;

    /** 체크인을 가장 많이 한 시간대. 기록이 모자라면 비어 있다 */
    public static Optional<TimeBand> topBand(ReportContent c) {
        if (c == null || !c.enoughData() || c.timeBands() == null) return Optional.empty();
        if (c.timeBands().stream().mapToInt(TimeBand::count).sum() < MIN_BAND_CHECKINS) return Optional.empty();
        return c.timeBands().stream()
                .filter(b -> b.count() > 0)
                .max(Comparator.comparingInt(TimeBand::count));
    }

    /** 처방 알림을 보낼 시각(0–23). 보낼 근거가 없으면 비어 있다 */
    public static Optional<Integer> reminderHour(ReportContent c) {
        return topBand(c).map(b -> BAND_HOUR.get(b.key()));
    }

    /** 달성률이 가장 낮았던 요일 (50% 이하, 할 일이 2개 이상인 날만) */
    public static Optional<String> weakDay(ReportContent c) {
        if (c == null || c.dayRates() == null) return Optional.empty();
        return c.dayRates().stream()
                .filter(d -> d.total() >= MIN_DAY_TASKS && d.rate() <= 50)
                .min(Comparator.comparingInt(DayRate::rate))
                .map(DayRate::day);
    }

    public static String dayName(DayOfWeek day) {
        return DAY_NAMES[day.getValue() - 1];
    }

    /** 내 시간대에 보내는 체크인 알림 — 오늘이 약한 요일인지, 잘 되는 요일인지에 따라 말이 달라진다 */
    public static Message prescription(ReportContent c, DayOfWeek today, int left) {
        String day = dayName(today);
        String slot = topBand(c).map(b -> b.label() + "(" + b.range() + ")").orElse("지금");
        List<String> focus = c.prescription() == null || c.prescription().focusDays() == null
                ? List.of() : c.prescription().focusDays();

        if (weakDay(c).filter(day::equals).isPresent()) {
            return new Message(
                    "리포트가 짚은 " + day + "요일이에요",
                    String.format("지난주 가장 흔들린 요일이에요. 오늘은 %d개 중 하나만 끝내도 충분해요. %s에 체크인해 볼까요?", left, slot));
        }
        if (focus.contains(day)) {
            return new Message(
                    "잘 되는 " + day + "요일이에요 🔥",
                    String.format("리포트에서 달성률이 높았던 요일이에요. %s, 남은 %d개를 이어서 끝내 봐요.", slot, left));
        }
        String mission = firstMission(c);
        return new Message(
                "내 시간대, " + slot + "이에요",
                mission == null
                        ? String.format("리포트가 찾은 가장 잘 되는 시간이에요. 남은 체크인 %d개를 지금 해 볼까요?", left)
                        : String.format("남은 체크인 %d개. 이번 주 미션 '%s'도 기억해요.", left, mission));
    }

    /** 월요일 주간 리포트 도착 알림 — AI 가 쓴 한 줄 요약을 그대로 보여준다 */
    public static Message weeklyArrived(PersonalReport r) {
        String persona = r.getPersonaName();
        String title = persona == null || persona.isBlank()
                ? "지난주 리포트가 도착했어요 📊"
                : "지난주 나는 '" + persona + "' 📊";
        String headline = r.getHeadline();
        String body = headline == null || headline.isBlank()
                ? String.format("달성률 %d%%. 잘 된 요일과 이번 주 처방을 확인해 보세요.", r.getCompletionRate())
                : String.format("%s (달성률 %d%%)", headline, r.getCompletionRate());
        return new Message(title, body);
    }

    /** 완주 리포트 도착 알림 */
    public static Message raceArrived(PersonalReport r) {
        String headline = r.getHeadline();
        return new Message(
                "완주 리포트가 도착했어요 🏁",
                headline == null || headline.isBlank()
                        ? String.format("%s — 달성률 %d%%", r.getTitle(), r.getCompletionRate())
                        : headline);
    }

    /**
     * 목요일 중간 점검 — 지난주 리포트와 이번 주 지금까지를 비교한다.
     * done/total 은 이번 주 월요일부터 오늘까지의 할 일.
     */
    public static Message midweek(PersonalReport last, int done, int total, int daysLeft) {
        int rate = total == 0 ? 0 : (int) Math.round(done * 100.0 / total);
        int prev = last.getCompletionRate();
        String trend;
        if (rate >= prev + 5) trend = String.format("지난주(%d%%)보다 좋아요", prev);
        else if (rate <= prev - 5) trend = String.format("지난주(%d%%)보다 조금 낮아요", prev);
        else trend = String.format("지난주(%d%%)와 비슷해요", prev);

        String mission = firstMission(last.getContent());
        String tail = mission == null
                ? String.format("남은 %d일이면 충분해요.", daysLeft)
                : String.format("남은 %d일, 미션 '%s'로 마무리해요.", daysLeft, mission);
        return new Message(
                "이번 주 중간 점검 · " + rate + "%",
                String.format("할 일 %d개 중 %d개 완료, %s. %s", total, done, trend, tail));
    }

    private static String firstMission(ReportContent c) {
        if (c == null || c.missions() == null || c.missions().isEmpty()) return null;
        String m = c.missions().get(0);
        return m == null || m.isBlank() ? null : m;
    }
}
