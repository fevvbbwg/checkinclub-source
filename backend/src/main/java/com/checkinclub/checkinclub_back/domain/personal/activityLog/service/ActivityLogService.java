package com.checkinclub.checkinclub_back.domain.personal.activityLog.service;

import com.checkinclub.checkinclub_back.domain.personal.activityLog.entity.UserActivityLog;
import com.checkinclub.checkinclub_back.domain.personal.activityLog.enums.ActivityType;
import com.checkinclub.checkinclub_back.domain.personal.activityLog.repository.UserActivityLogRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class ActivityLogService {

    private final UserActivityLogRepository activityLogRepository;
    private final UserRepository userRepository;

    /**
     * 사용자의 특정 활동과 연관 데이터를 로깅합니다.
     * 
     * @param user         활동 주체 User
     * @param type         활동 타입 Enum
     * @param activityData 활동 데이터 (JSONB 형태로 저장될 Map)
     * @return 저장된 ActivityLog 엔티티
     */
    @Transactional
    public UserActivityLog logActivity(User user, ActivityType type, Map<String, Object> activityData) {
        if (user == null || type == null) {
            log.warn("[ActivityLogService] 유저 또는 활동 타입이 누락되어 로깅을 스킵합니다.");
            return null;
        }

        UserActivityLog logEntry = UserActivityLog.builder()
                .user(user)
                .activityType(type)
                .activityData(activityData != null ? activityData : Map.of())
                .build();

        log.info("[ActivityLogService] 활동 로그 저장: User={}, Type={}", user.getId(), type);
        return activityLogRepository.save(logEntry);
    }

    /**
     * 앱 접속을 하루 1회만 기록합니다. (리텐션 지표용)
     * 로깅 실패가 홈 화면 응답을 막지 않도록 예외는 삼킵니다.
     */
    public void logDailyAppOpen(Long userId) {
        try {
            boolean alreadyLogged = activityLogRepository.existsByUserIdAndActivityTypeAndCreatedAtGreaterThanEqual(
                    userId, ActivityType.APP_OPEN, LocalDate.now().atStartOfDay());
            if (alreadyLogged) {
                return;
            }
            activityLogRepository.save(UserActivityLog.builder()
                    .user(userRepository.getReferenceById(userId))
                    .activityType(ActivityType.APP_OPEN)
                    .build());
        } catch (Exception e) {
            log.warn("[ActivityLogService] APP_OPEN 로깅 실패: User={}, {}", userId, e.getMessage());
        }
    }
}
