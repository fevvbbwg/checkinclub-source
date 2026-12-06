package com.checkinclub.checkinclub_back.domain.personal.calendar.repository;

import com.checkinclub.checkinclub_back.domain.personal.calendar.entity.CalendarConnection;
import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarConnectionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface CalendarConnectionRepository extends JpaRepository<CalendarConnection, Long> {

    Optional<CalendarConnection> findByUserId(Long userId);

    @Query("select c.latestSummary from CalendarConnection c where c.user.id = :userId")
    List<Object> findSummaryByUserId(@Param("userId") Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from CalendarConnection c join fetch c.user where c.user.id = :userId")
    Optional<CalendarConnection> findForUpdate(@Param("userId") Long userId);

    @Query("select c.user.id from CalendarConnection c where c.status in :statuses")
    List<Long> findUserIdsByStatusIn(@Param("statuses") Collection<CalendarConnectionStatus> statuses);
}
