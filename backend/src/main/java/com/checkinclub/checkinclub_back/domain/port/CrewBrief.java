package com.checkinclub.checkinclub_back.domain.port;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * personal 이 크루에 대해 알아야 하는 만큼만 담은 읽기 모델.
 *
 * social 의 Crew 엔티티를 그대로 넘기면 personal 이 social 을 다시 알게 되므로,
 * 필요한 값만 복사해 건넨다.
 */
public record CrewBrief(
        Long id,
        String name,
        String description,
        String crewGoal,
        Integer currentMembersCount,
        Integer maxMembers,
        Long totalTeamDistance,
        BigDecimal averageCompletionRate,
        LocalDate startDate,
        LocalDate endDate
) {
}
