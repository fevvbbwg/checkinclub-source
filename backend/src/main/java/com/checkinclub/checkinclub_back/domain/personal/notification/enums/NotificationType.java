package com.checkinclub.checkinclub_back.domain.personal.notification.enums;

public enum NotificationType {
    AI_INTERVENTION,
    AI_REPORT,
    CHECKIN_CREATED,
    CHECKIN_STATUS,
    CHECKIN_REMINDER, // 예약 체크인 알림 (모닝 · 처방 시간대 · 정오 · 피트인). 하루 상한을 이 종류로 센다
    CREW_ACTIVITY,
    COMMENT,
    REACTION,
    GOAL_CREATED,
    CREW_CREATED,
    COURSE_DESIGNED,
    SYSTEM,
    CALENDAR_RECONNECT
}
