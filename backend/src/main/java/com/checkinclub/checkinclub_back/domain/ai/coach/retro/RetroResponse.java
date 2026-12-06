package com.checkinclub.checkinclub_back.domain.ai.coach.retro;

import java.time.LocalDate;
import java.util.List;

/** 주간 회고. 고를 거리는 이번 주 기록에서 뽑고, 이미 했으면 done 과 반영 내용을 같이 준다 */
public record RetroResponse(
        LocalDate periodStart,
        LocalDate periodEnd,
        String title,
        int checkinCount,
        int completed,
        int total,
        List<String> bestOptions,
        List<String> hardOptions,
        List<String> reasons,
        List<ChangeOption> changes,
        boolean done,
        Result result
) {
    public record ChangeOption(String key, String label, String preview) {}

    /** lines: 다음 주에 반영할 내용. key 는 KEEP / REDUCE / MOVE */
    public record Result(Long memoryId, String statement, List<Line> lines, boolean situationAdded) {}

    public record Line(String key, String label, String text) {}
}
