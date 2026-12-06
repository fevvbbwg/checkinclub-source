package com.checkinclub.checkinclub_back.domain.personal.activityLog.repository;

import com.checkinclub.checkinclub_back.domain.personal.activityLog.entity.UserActivityLog;
import com.checkinclub.checkinclub_back.domain.personal.activityLog.enums.ActivityType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface UserActivityLogRepository extends JpaRepository<UserActivityLog, Long> {
    
    List<UserActivityLog> findByUserIdOrderByCreatedAtDesc(Long userId);
    
    List<UserActivityLog> findByUserIdAndActivityTypeOrderByCreatedAtDesc(Long userId, ActivityType type);

    boolean existsByUserIdAndActivityTypeAndCreatedAtGreaterThanEqual(Long userId, ActivityType type, LocalDateTime from);
}
