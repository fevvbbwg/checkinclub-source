package com.checkinclub.checkinclub_back.domain.ai.coach.whatif;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static com.checkinclub.checkinclub_back.domain.ai.coach.Josa.eul;
import static com.checkinclub.checkinclub_back.domain.ai.coach.Josa.iga;

/**
 * 만약 플랜 제안. 재설계를 요청할 때 고른 미완주 이유를 세어, 자주 나온 이유마다 미리 정해 둘 행동을 하나씩 권한다.
 * 이 규칙 문장이 기본이고, AI 는 할 일 이름과 근거에 맞춰 다듬기만 한다.
 */
public class WhatIfPlanner {

    static final int SUGGESTIONS_MAX = 3;

    public record ReasonCount(String reason, int count) {}

    public record Suggestion(String reason, int count, String when, String then) {}

    private record Template(String when, String then) {}

    /** 앱의 미완주 이유 목록과 같은 문장. '기타'는 무엇을 정할지 알 수 없어 뺀다 */
    static final Map<String, Template> TEMPLATES = new LinkedHashMap<>();

    static {
        TEMPLATES.put("시간이 부족했어요", new Template("시간이 빠듯한 날이면", "{task}만 하고 체크인해요"));
        TEMPLATES.put("까먹었어요", new Template("점심때까지 체크인을 못 했으면", "점심 먹고 바로 {task:eul} 해요"));
        TEMPLATES.put("너무 피곤했어요", new Template("너무 피곤한 날이면", "{task:eul} 절반만 하고 체크인해요"));
        TEMPLATES.put("난이도가 너무 높았어요", new Template("{task:iga} 버겁게 느껴지면", "첫 단계만 하고 체크인해요"));
        TEMPLATES.put("상황이 맞지 않았어요", new Template("평소와 다른 곳에 있는 날이면", "어디서나 되는 {task:eul} 해요"));
        TEMPLATES.put("저와 맞지 않는 행동인 것 같아요", new Template("{task:iga} 계속 내키지 않으면", "재설계를 요청해 다른 행동으로 바꿔요"));
    }

    /** 이유 기록이 없을 때 먼저 권하는 두 가지 */
    static final List<String> DEFAULT_REASONS = List.of("시간이 부족했어요", "너무 피곤했어요");

    /**
     * @param reasons     자주 나온 순서
     * @param task        가장 가벼운 할 일 이름. 없으면 "가장 가벼운 할 일"
     * @param planned     이미 플랜을 세운 이유
     */
    public List<Suggestion> suggest(List<ReasonCount> reasons, String task, Set<String> planned) {
        List<ReasonCount> pool = new ArrayList<>(reasons.stream().filter(r -> TEMPLATES.containsKey(r.reason())).toList());
        if (pool.isEmpty()) DEFAULT_REASONS.forEach(r -> pool.add(new ReasonCount(r, 0)));
        String quoted = task == null || task.isBlank() ? "가장 가벼운 할 일" : "'" + task + "'";
        return pool.stream()
                .filter(r -> !planned.contains(r.reason()))
                .limit(SUGGESTIONS_MAX)
                .map(r -> {
                    Template t = TEMPLATES.get(r.reason());
                    return new Suggestion(r.reason(), r.count(), fill(t.when(), quoted), fill(t.then(), quoted));
                })
                .toList();
    }

    static String fill(String template, String task) {
        return template.replace("{task:eul}", eul(task)).replace("{task:iga}", iga(task)).replace("{task}", task);
    }
}
