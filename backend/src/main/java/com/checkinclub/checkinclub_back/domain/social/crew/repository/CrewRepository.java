package com.checkinclub.checkinclub_back.domain.social.crew.repository;

import com.checkinclub.checkinclub_back.domain.social.crew.entity.Crew;
import com.checkinclub.checkinclub_back.domain.social.crew.enums.CrewStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CrewRepository extends JpaRepository<Crew, Long> {

    List<Crew> findByCreatorIdOrderByCreatedAtDesc(Long creatorId);

    List<Crew> findByStatus(CrewStatus status);

    long countByStatus(CrewStatus status);

    List<Crew> findAllByOrderByCreatedAtDesc();

    List<Crew> findByTrackThemeOrderByCreatedAtDesc(String trackTheme);

    // 🚀 관리자(Admin) 크루 검색 및 페이징 조회용 메서드 추가
    Page<Crew> findByNameContaining(String name, Pageable pageable);
}
