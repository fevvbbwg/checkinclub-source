package com.checkinclub.checkinclub_back.domain.personal.checkin.repository;

import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckInComment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface CheckInCommentRepository extends JpaRepository<CheckInComment, Long> {

    List<CheckInComment> findByCheckInIdOrderByCreatedAtAsc(Long checkInId);

    @Query("select c.checkIn.id, count(c) from CheckInComment c where c.checkIn.id in :checkInIds group by c.checkIn.id")
    List<Object[]> countByCheckInIds(@Param("checkInIds") Collection<Long> checkInIds);

    long countByCheckInId(Long checkInId);
}
