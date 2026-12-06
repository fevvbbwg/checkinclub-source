package com.checkinclub.checkinclub_back.domain.personal.action.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.CheckInHistoryResponse;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class ActionDetailResponse {
    private Long actionId;
    private Long goalId;
    private String goalTitle;
    private String title;
    private String description;
    private String verificationGuide;
    private String kind;
    private String verificationMethod;
    private String recurrenceRule;
    private Integer difficultyLevel;
    private String status;
    private Integer sequenceOrder;
    private String milestoneName;
    private String rationale;
    private Integer currentStreak;
    private Integer successfulCheckins;
    private Integer totalCheckins;
    private BigDecimal completionRate;
    private LocalDateTime nextCheckinDue;
    private Boolean isDoneToday;
    private Long todayTaskId; // 오늘 체크인할 할 일 — 없으면 null (오늘 할 일이 없거나 이미 끝냄)
    private List<CheckInHistoryResponse> checkInHistory;
}
