package com.checkinclub.checkinclub_back.domain.personal.search;

import java.util.List;

/** 통합 검색. 갈래마다 최근 것부터 몇 개만 준다. sub 는 화면에 그대로 쓰는 한 줄 설명 */
public record SearchResponse(
        String q,
        List<Item> goals,
        List<Item> tasks,
        List<Item> checkins,
        List<Item> reports,
        List<Item> crews
) {
    /** id 는 그 갈래의 id. goalId 는 할 일 · 체크인이 속한 목표 */
    public record Item(Long id, Long goalId, String title, String sub) {}

    public static SearchResponse empty(String q) {
        return new SearchResponse(q, List.of(), List.of(), List.of(), List.of(), List.of());
    }
}
