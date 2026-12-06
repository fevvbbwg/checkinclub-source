package com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DailyCheckinTaskResponse {

    private Long taskId;
    private Long actionId;
    private Long goalId;
    private String title;
    private String description;
    private String actionKind;
    private String verificationMethod;
    private ActionTaskStatusType status;

    public static DailyCheckinTaskResponse from(DailyCheckinTask task) {
        return DailyCheckinTaskResponse.builder()
                .taskId(task.getId())
                .actionId(task.getAction().getId())
                .goalId(task.getGoal().getId())
                .title(task.getTitle())
                .description(task.getDescription())
                .actionKind(task.getActionKind().name())
                .verificationMethod(task.getVerificationMethod())
                .status(task.getStatus())
                .build();
    }
}