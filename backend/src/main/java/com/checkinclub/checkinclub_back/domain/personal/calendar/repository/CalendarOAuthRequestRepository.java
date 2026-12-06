package com.checkinclub.checkinclub_back.domain.personal.calendar.repository;

import com.checkinclub.checkinclub_back.domain.personal.calendar.entity.CalendarOAuthRequest;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface CalendarOAuthRequestRepository extends JpaRepository<CalendarOAuthRequest, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from CalendarOAuthRequest r where r.nonce = :nonce")
    Optional<CalendarOAuthRequest> findForUpdate(@Param("nonce") String nonce);
}
