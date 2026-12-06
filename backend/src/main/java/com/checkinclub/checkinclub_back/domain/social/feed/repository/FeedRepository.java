package com.checkinclub.checkinclub_back.domain.social.feed.repository;

import com.checkinclub.checkinclub_back.domain.social.feed.entity.Feed;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface FeedRepository extends JpaRepository<Feed, Long> {
    Page<Feed> findByCrewId(Long crewId, Pageable pageable);
    List<Feed> findByUserId(Long userId);

    @Modifying(clearAutomatically = true)
    @Query("update Feed f set f.crew = null where f.crew.id = :crewId")
    void detachCrewByCrewId(@Param("crewId") Long crewId);
}
