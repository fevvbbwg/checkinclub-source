package com.checkinclub.checkinclub_back.domain.personal.checkin.repository;

import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckInReaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CheckInReactionRepository extends JpaRepository<CheckInReaction, Long> {

    Optional<CheckInReaction> findByCheckInIdAndUserIdAndEmoji(Long checkInId, Long userId, String emoji);

    long countByCheckInIdAndEmoji(Long checkInId, String emoji);

    List<CheckInReaction> findByCheckInIdAndUserId(Long checkInId, Long userId);

    @Query("SELECT r.emoji, COUNT(r) FROM CheckInReaction r WHERE r.checkIn.id = :checkInId GROUP BY r.emoji")
    List<Object[]> countByCheckInIdGroupByEmoji(@Param("checkInId") Long checkInId);

    @Query("SELECT r.checkIn.id, r.emoji, COUNT(r) FROM CheckInReaction r WHERE r.checkIn.id IN :checkInIds GROUP BY r.checkIn.id, r.emoji")
    List<Object[]> countByCheckInIdsGroupByEmoji(@Param("checkInIds") List<Long> checkInIds);

    List<CheckInReaction> findByCheckInIdInAndUserId(List<Long> checkInIds, Long userId);
}
