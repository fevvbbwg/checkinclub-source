package com.checkinclub.checkinclub_back.domain.port;

/**
 * 어떤 사용자가 어떤 크루에 어떤 역할로 속해 있는지.
 *
 * role 은 social 의 MemberRole enum 이름 그대로인 문자열이다.
 * enum 을 그대로 쓰면 personal 이 social 을 알게 되고, 직렬화 결과는 어차피 같다.
 */
public record CrewMembership(
        CrewBrief crew,
        String role,
        Integer memberRank
) {
}
