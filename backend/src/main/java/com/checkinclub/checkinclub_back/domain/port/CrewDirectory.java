package com.checkinclub.checkinclub_back.domain.port;

import java.util.List;
import java.util.Optional;

/**
 * personal 이 크루를 들여다보는 창구.
 *
 * 크루는 social 의 것이지만 개인 목표 · 체크인 · 프로필이 크루를 참조해야 할 때가 있다.
 * personal 이 social 을 직접 import 하면 두 패키지가 서로를 참조해 순환이 생기므로,
 * 필요한 질문만 여기에 선언하고 구현은 social 에 둔다. 의존이 안쪽을 향한다.
 *
 * 구현: domain/social/crew/service/CrewDirectoryService
 *
 * 읽기 전용이다. 크루를 만들거나 바꾸는 일은 social 안에서만 한다.
 */
public interface CrewDirectory {

    /** 크루 요약. 없으면 빈 Optional */
    Optional<CrewBrief> findCrew(Long crewId);

    /** 레이스가 공식 시작된 상태인가. 크루가 없으면 제약을 걸지 않으므로 true */
    boolean isRaceInProgress(Long crewId);

    /** 크루에 속한 사용자 id 목록 — 알림 보낼 대상을 찾을 때 */
    List<Long> findMemberUserIds(Long crewId);

    /** 이 사용자가 속한 크루들. 최근 가입순 */
    List<CrewMembership> findMembershipsOf(Long userId);

    /** 모집 중 · 시작 대기 · 진행 중인 크루 수 — 관리자 집계용 */
    long countActiveCrews();
}
