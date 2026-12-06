package com.checkinclub.checkinclub_back.domain.social.crew.service;

import com.checkinclub.checkinclub_back.domain.port.CrewBrief;
import com.checkinclub.checkinclub_back.domain.port.CrewDirectory;
import com.checkinclub.checkinclub_back.domain.port.CrewMembership;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.entity.CrewMember;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.repository.CrewMemberRepository;
import com.checkinclub.checkinclub_back.domain.social.crew.entity.Crew;
import com.checkinclub.checkinclub_back.domain.social.crew.enums.CrewStatus;
import com.checkinclub.checkinclub_back.domain.social.crew.repository.CrewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * CrewDirectory 구현체. personal 이 크루를 물어볼 때 답하는 쪽.
 *
 * 엔티티를 밖으로 내보내지 않고 전부 읽기 모델로 바꿔서 건넨다.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CrewDirectoryService implements CrewDirectory {

    private final CrewRepository crewRepository;
    private final CrewMemberRepository crewMemberRepository;

    @Override
    public Optional<CrewBrief> findCrew(Long crewId) {
        if (crewId == null) {
            return Optional.empty();
        }
        return crewRepository.findById(crewId).map(CrewDirectoryService::toBrief);
    }

    @Override
    public boolean isRaceInProgress(Long crewId) {
        // 크루에 속하지 않은 개인 목표는 이 제약을 받지 않는다
        if (crewId == null) {
            return true;
        }
        return crewRepository.findById(crewId)
                .map(crew -> crew.getStatus() == CrewStatus.IN_PROGRESS)
                .orElse(true);
    }

    @Override
    public List<Long> findMemberUserIds(Long crewId) {
        if (crewId == null) {
            return List.of();
        }
        return crewMemberRepository.findByWorkspaceIdOrderByJoinedAtAsc(crewId).stream()
                .map(CrewMember::getUser)
                .filter(Objects::nonNull)
                .map(user -> user.getId())
                .filter(Objects::nonNull)
                .toList();
    }

    @Override
    public List<CrewMembership> findMembershipsOf(Long userId) {
        if (userId == null) {
            return List.of();
        }
        return crewMemberRepository.findByUserIdOrderByJoinedAtDesc(userId).stream()
                .filter(member -> member.getWorkspace() != null)
                .map(member -> new CrewMembership(
                        toBrief(member.getWorkspace()),
                        member.getRole() == null ? null : member.getRole().name(),
                        member.getMemberRank()
                ))
                .toList();
    }

    @Override
    public long countActiveCrews() {
        return crewRepository.countByStatus(CrewStatus.RECRUITING)
                + crewRepository.countByStatus(CrewStatus.WAITING_TO_START)
                + crewRepository.countByStatus(CrewStatus.IN_PROGRESS);
    }

    private static CrewBrief toBrief(Crew crew) {
        return new CrewBrief(
                crew.getId(),
                crew.getName(),
                crew.getDescription(),
                crew.getCrewGoal(),
                crew.getCurrentMembersCount(),
                crew.getMaxMembers(),
                crew.getTotalTeamDistance(),
                crew.getAverageCompletionRate(),
                crew.getStartDate(),
                crew.getEndDate()
        );
    }
}
