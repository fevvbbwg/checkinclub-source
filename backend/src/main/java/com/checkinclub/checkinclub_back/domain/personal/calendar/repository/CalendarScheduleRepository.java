package com.checkinclub.checkinclub_back.domain.personal.calendar.repository;

import com.checkinclub.checkinclub_back.domain.personal.calendar.entity.CalendarSchedule;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Pageable;
import java.time.Instant;
import java.util.*;

public interface CalendarScheduleRepository extends JpaRepository<CalendarSchedule, Long> {
    List<CalendarSchedule> findByActionGoalIdOrderByStartsAtAsc(Long goalId);
    List<CalendarSchedule> findByActionId(Long actionId);
    @Query("select s from CalendarSchedule s where s.calendarId is not null and s.desiredPresent = true "
            + "and s.status = com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarScheduleStatus.SYNCED "
            + "and s.startsAt >= :start and s.startsAt < :end")
    List<CalendarSchedule> findSyncedStartingBetween(@Param("start") Instant start, @Param("end") Instant end);
    @Query("select s from CalendarSchedule s where s.action.user.id = :userId and s.desiredPresent = true "
            + "and s.status <> com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarScheduleStatus.CANCELLED "
            + "and s.action.status = com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus.ACTIVE "
            + "and s.startsAt >= :start and s.startsAt < :end order by s.startsAt asc")
    List<CalendarSchedule> findActiveForUserBetween(@Param("userId") Long userId,
            @Param("start") Instant start, @Param("end") Instant end);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from CalendarSchedule s where s.id = :id")
    Optional<CalendarSchedule> findForUpdate(@Param("id") Long id);
    @Query("select s.id from CalendarSchedule s where "
            + "(s.status in (com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarScheduleStatus.PENDING, "
            + "com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarScheduleStatus.FAILED) "
            + "and s.attemptCount < 8 and (s.nextAttemptAt is null or s.nextAttemptAt <= :now)) "
            + "or (s.status = com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarScheduleStatus.PROCESSING "
            + "and s.leaseUntil <= :now) order by s.desiredPresent asc, s.id asc")
    List<Long> findReadyIds(@Param("now") Instant now, Pageable pageable);
    @Query("select s from CalendarSchedule s where s.action.user.id = :userId "
            + "and s.action.status = com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus.ACTIVE "
            + "and s.desiredPresent = true and s.startsAt < :end and s.endsAt > :start")
    List<CalendarSchedule> findOverlappingActive(@Param("userId") Long userId,
            @Param("start") Instant start, @Param("end") Instant end);
}
