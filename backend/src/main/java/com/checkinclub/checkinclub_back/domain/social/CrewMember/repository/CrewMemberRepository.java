package com.checkinclub.checkinclub_back.domain.social.CrewMember.repository;

import com.checkinclub.checkinclub_back.domain.social.CrewMember.entity.CrewMember;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.enums.MemberRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CrewMemberRepository extends JpaRepository<CrewMember, Long> {

    boolean existsByWorkspaceIdAndUserId(Long workspaceId, Long userId);

    Optional<CrewMember> findByWorkspaceIdAndUserId(Long workspaceId, Long userId);

    long countByWorkspaceIdAndRole(Long workspaceId, MemberRole role);

    List<CrewMember> findByUserIdOrderByJoinedAtDesc(Long userId);

    List<CrewMember> findByWorkspaceIdOrderByJoinedAtAsc(Long workspaceId);

    void deleteByWorkspaceId(Long workspaceId);
}
