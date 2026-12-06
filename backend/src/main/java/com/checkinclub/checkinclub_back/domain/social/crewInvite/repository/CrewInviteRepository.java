package com.checkinclub.checkinclub_back.domain.social.crewInvite.repository;

import com.checkinclub.checkinclub_back.domain.social.crewInvite.entity.CrewInvite;
import com.checkinclub.checkinclub_back.domain.social.crewInvite.enums.InviteStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CrewInviteRepository extends JpaRepository<CrewInvite, Long> {

    Optional<CrewInvite> findByInviteCode(String inviteCode);

    List<CrewInvite> findByCrewIdAndStatus(Long crewId, InviteStatus status);

    void deleteByCrewId(Long crewId);
}
