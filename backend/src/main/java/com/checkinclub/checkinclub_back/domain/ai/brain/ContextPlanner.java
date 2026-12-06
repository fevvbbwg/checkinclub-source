package com.checkinclub.checkinclub_back.domain.ai.brain;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * 목적별로 어떤 맥락을 쓰는지 정한다.
 * ALWAYS 는 항상, RELEVANT 는 질문과 관련 있을 때 우선, 표에 없으면 쓰지 않는다.
 */
public class ContextPlanner {

    public enum Usage { ALWAYS, RELEVANT }

    private static final Map<BrainPurpose, Map<ContextTopic, Usage>> PLAN = new EnumMap<>(BrainPurpose.class);

    static {
        Map<ContextTopic, Usage> chat = new EnumMap<>(ContextTopic.class);
        chat.put(ContextTopic.TODAY_TASKS, Usage.ALWAYS);
        chat.put(ContextTopic.USER_NOTE, Usage.ALWAYS);
        chat.put(ContextTopic.CONDITION, Usage.ALWAYS);
        chat.put(ContextTopic.SITUATION, Usage.ALWAYS);
        chat.put(ContextTopic.SURVEY, Usage.RELEVANT);
        chat.put(ContextTopic.STREAK, Usage.RELEVANT);
        chat.put(ContextTopic.CALENDAR, Usage.RELEVANT);
        chat.put(ContextTopic.TIME_PATTERN, Usage.RELEVANT);
        chat.put(ContextTopic.WEEKDAY, Usage.RELEVANT);
        chat.put(ContextTopic.MOMENTUM, Usage.RELEVANT);
        chat.put(ContextTopic.TASK_TYPE, Usage.RELEVANT);
        chat.put(ContextTopic.LEARNED, Usage.RELEVANT);
        PLAN.put(BrainPurpose.CHAT, chat);

        Map<ContextTopic, Usage> briefing = new EnumMap<>(ContextTopic.class);
        briefing.put(ContextTopic.CONDITION, Usage.ALWAYS);
        briefing.put(ContextTopic.USER_NOTE, Usage.ALWAYS);
        briefing.put(ContextTopic.SITUATION, Usage.ALWAYS);
        briefing.put(ContextTopic.TODAY_TASKS, Usage.ALWAYS);
        briefing.put(ContextTopic.CALENDAR, Usage.ALWAYS);
        briefing.put(ContextTopic.TIME_PATTERN, Usage.ALWAYS);
        briefing.put(ContextTopic.SURVEY, Usage.RELEVANT);
        briefing.put(ContextTopic.MOMENTUM, Usage.RELEVANT);
        briefing.put(ContextTopic.WEEKDAY, Usage.RELEVANT);
        briefing.put(ContextTopic.TASK_TYPE, Usage.RELEVANT);
        briefing.put(ContextTopic.STREAK, Usage.RELEVANT);
        briefing.put(ContextTopic.LEARNED, Usage.RELEVANT);
        PLAN.put(BrainPurpose.BRIEFING, briefing);

        // 재설계는 오늘이 아니라 앞으로의 코스를 바꾸므로 오늘 할 일 · 컨디션은 쓰지 않는다
        Map<ContextTopic, Usage> redesign = new EnumMap<>(ContextTopic.class);
        redesign.put(ContextTopic.SURVEY, Usage.ALWAYS);
        redesign.put(ContextTopic.SITUATION, Usage.ALWAYS);
        redesign.put(ContextTopic.USER_NOTE, Usage.ALWAYS);
        redesign.put(ContextTopic.TIME_PATTERN, Usage.ALWAYS);
        redesign.put(ContextTopic.TASK_TYPE, Usage.ALWAYS);
        redesign.put(ContextTopic.LEARNED, Usage.ALWAYS);
        redesign.put(ContextTopic.WEEKDAY, Usage.RELEVANT);
        redesign.put(ContextTopic.MOMENTUM, Usage.RELEVANT);
        PLAN.put(BrainPurpose.REDESIGN, redesign);

        // 리포트는 숫자를 직접 계산해 넘기므로, 두뇌는 기록 밖의 사정과 생활 리듬만 보탠다
        Map<ContextTopic, Usage> report = new EnumMap<>(ContextTopic.class);
        report.put(ContextTopic.SURVEY, Usage.ALWAYS);
        report.put(ContextTopic.USER_NOTE, Usage.ALWAYS);
        report.put(ContextTopic.LEARNED, Usage.ALWAYS);
        report.put(ContextTopic.TIME_PATTERN, Usage.ALWAYS);
        report.put(ContextTopic.TASK_TYPE, Usage.RELEVANT);
        report.put(ContextTopic.WEEKDAY, Usage.RELEVANT);
        report.put(ContextTopic.SITUATION, Usage.RELEVANT);
        PLAN.put(BrainPurpose.REPORT, report);

        // 설문과 캘린더는 코스 설계 프롬프트에 이미 들어가므로, 두뇌는 그 밖의 사정과 지난 기록만 보탠다
        Map<ContextTopic, Usage> design = new EnumMap<>(ContextTopic.class);
        design.put(ContextTopic.USER_NOTE, Usage.ALWAYS);
        design.put(ContextTopic.LEARNED, Usage.ALWAYS);
        design.put(ContextTopic.SITUATION, Usage.ALWAYS);
        design.put(ContextTopic.TIME_PATTERN, Usage.ALWAYS);
        design.put(ContextTopic.TASK_TYPE, Usage.RELEVANT);
        design.put(ContextTopic.WEEKDAY, Usage.RELEVANT);
        design.put(ContextTopic.MOMENTUM, Usage.RELEVANT);
        PLAN.put(BrainPurpose.GOAL_DESIGN, design);

        // 전망은 숫자를 규칙으로 계산하므로, 두뇌는 어떤 선택지가 이 사람에게 맞는지 고를 사정만 보탠다
        Map<ContextTopic, Usage> forecast = new EnumMap<>(ContextTopic.class);
        forecast.put(ContextTopic.USER_NOTE, Usage.ALWAYS);
        forecast.put(ContextTopic.LEARNED, Usage.ALWAYS);
        forecast.put(ContextTopic.SITUATION, Usage.ALWAYS);
        forecast.put(ContextTopic.TIME_PATTERN, Usage.RELEVANT);
        forecast.put(ContextTopic.WEEKDAY, Usage.RELEVANT);
        forecast.put(ContextTopic.MOMENTUM, Usage.RELEVANT);
        PLAN.put(BrainPurpose.FORECAST, forecast);

        // 만약 플랜은 언제 막히는지가 중요하므로 생활 리듬과 시간대를 먼저 본다
        Map<ContextTopic, Usage> whatIf = new EnumMap<>(ContextTopic.class);
        whatIf.put(ContextTopic.USER_NOTE, Usage.ALWAYS);
        whatIf.put(ContextTopic.LEARNED, Usage.ALWAYS);
        whatIf.put(ContextTopic.TIME_PATTERN, Usage.ALWAYS);
        whatIf.put(ContextTopic.SITUATION, Usage.ALWAYS);
        whatIf.put(ContextTopic.WEEKDAY, Usage.RELEVANT);
        whatIf.put(ContextTopic.TASK_TYPE, Usage.RELEVANT);
        PLAN.put(BrainPurpose.WHAT_IF, whatIf);

        // 체크인 피드백은 방금 한 일에 대한 말이므로, 알려준 사정과 지금 상태로 다음 한 걸음만 맞춘다
        Map<ContextTopic, Usage> checkin = new EnumMap<>(ContextTopic.class);
        checkin.put(ContextTopic.USER_NOTE, Usage.ALWAYS);
        checkin.put(ContextTopic.SITUATION, Usage.ALWAYS);
        checkin.put(ContextTopic.CONDITION, Usage.ALWAYS);
        checkin.put(ContextTopic.LEARNED, Usage.RELEVANT);
        checkin.put(ContextTopic.MOMENTUM, Usage.RELEVANT);
        checkin.put(ContextTopic.TIME_PATTERN, Usage.RELEVANT);
        PLAN.put(BrainPurpose.CHECKIN_FEEDBACK, checkin);
    }

    // 질문에 이런 말이 있으면 그 주제가 관련 있다고 본다
    private static final Map<ContextTopic, Pattern> KEYWORDS = new EnumMap<>(ContextTopic.class);

    static {
        KEYWORDS.put(ContextTopic.SURVEY, Pattern.compile("나한테|나에게|맞는|추천|계획|어떻게|방법|루틴"));
        KEYWORDS.put(ContextTopic.STREAK, Pattern.compile("연속|스트릭|꾸준|며칠"));
        KEYWORDS.put(ContextTopic.CALENDAR, Pattern.compile("오늘|바빠|바쁜|일정|시간 ?없|여유"));
        KEYWORDS.put(ContextTopic.TIME_PATTERN, Pattern.compile("언제|몇 ?시|아침|오전|점심|오후|저녁|밤|새벽|시간대"));
        KEYWORDS.put(ContextTopic.WEEKDAY, Pattern.compile("요일|주말|평일|월요일|화요일|수요일|목요일|금요일|토요일|일요일"));
        KEYWORDS.put(ContextTopic.MOMENTUM, Pattern.compile("요즘|최근|잘하고|못하|안 ?되|힘들|포기|슬럼프|어때|분석|완수율"));
        KEYWORDS.put(ContextTopic.TASK_TYPE, Pattern.compile("측정|기록|실행|종류"));
        KEYWORDS.put(ContextTopic.LEARNED, Pattern.compile(
                "언제|시간|아침|저녁|밤|주말|평일|출근|퇴근|회사|학교|수업|요즘|바빠|바쁜|계획|추천|어떻게|루틴|습관"));
    }

    public Map<ContextTopic, Usage> plan(BrainPurpose purpose) {
        return PLAN.getOrDefault(purpose, Map.of());
    }

    public boolean mentions(String question, ContextTopic topic) {
        Pattern pattern = KEYWORDS.get(topic);
        return question != null && pattern != null && pattern.matcher(question).find();
    }

    public List<ContextTopic> topicsFor(BrainPurpose purpose) {
        return List.copyOf(plan(purpose).keySet());
    }
}
