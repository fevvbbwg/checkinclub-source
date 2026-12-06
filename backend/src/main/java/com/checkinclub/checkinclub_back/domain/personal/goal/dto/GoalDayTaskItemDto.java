package com.checkinclub.checkinclub_back.domain.personal.goal.dto;

import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GoalDayTaskItemDto {
    private Long taskId;
    private Long actionId;
    private String title;
    private String description;
    private String actionKind;
    private String verificationMethod;
    private String status;          // DailyCheckinTask 상태 (COMPLETED / MISSED / PENDING)

    // 체크인 데이터 (완료된 경우에만 포함)
    private Long checkInId;
    private String checkInNote;
    private Long distanceEarned;
    private BigDecimal valueReported;
    private String checkInStatus;   // CheckIn 검증 상태 (VERIFIED / SUBMITTED 등)
    private boolean hasCheckIn;

    public static GoalDayTaskItemDto from(DailyCheckinTask task) {
        return from(task, null);
    }

    public static GoalDayTaskItemDto from(DailyCheckinTask task, CheckIn checkIn) {
        GoalDayTaskItemDtoBuilder builder = GoalDayTaskItemDto.builder()
                .taskId(task.getId())
                .actionId(task.getAction() != null ? task.getAction().getId() : null)
                .title(task.getTitle())
                .description(task.getDescription())
                .actionKind(task.getActionKind() != null ? task.getActionKind().name() : null)
                .verificationMethod(task.getVerificationMethod() != null ? task.getVerificationMethod() : null)
                .status(task.getStatus() != null ? task.getStatus().name() : null)
                .hasCheckIn(checkIn != null);

        if (checkIn != null) {
            builder.checkInId(checkIn.getId())
                   .checkInNote(checkIn.getNote())
                   .distanceEarned(checkIn.getDistanceEarned())
                   .valueReported(checkIn.getValueReported())
                   .checkInStatus(checkIn.getStatus() != null ? checkIn.getStatus().name() : null);
        }

        return builder.build();
    }
}