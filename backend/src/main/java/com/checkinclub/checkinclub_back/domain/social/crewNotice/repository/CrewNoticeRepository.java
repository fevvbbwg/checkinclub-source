package com.checkinclub.checkinclub_back.domain.social.crewNotice.repository;

import com.checkinclub.checkinclub_back.domain.social.crewNotice.entity.CrewNotice;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CrewNoticeRepository extends JpaRepository<CrewNotice, Long> {
    List<CrewNotice> findByCrewIdOrderByIsPinnedDescCreatedAtDesc(Long crewId);
    void deleteByCrewId(Long crewId);
}
