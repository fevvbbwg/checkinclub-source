package com.checkinclub.checkinclub_back.domain.personal.checkin.dto;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TodayTaskDto {

    private Long taskId;
    private Long actionId;
    private Long goalId;

    private String title;
    private String description;
    private String actionKind;
    private String verificationMethod;
    private String status;

    private String goalTitle;
    private String nextCheckinDue;

    private Integer sequenceOrder;
    private String milestoneName;
    private String rationale;

    public static TodayTaskDto from(DailyCheckinTask task) {
        String nextDue = null;
        Integer seqOrder = null;
        String milestone = null;
        String rationaleVal = null;

        if (task.getAction() != null) {
            if (task.getAction().getNextCheckinDue() != null) {
                nextDue = task.getAction().getNextCheckinDue().toString();
            }
            seqOrder = task.getAction().getSequenceOrder();
            milestone = task.getAction().getMilestoneName();
            rationaleVal = task.getAction().getRationale();
        }

        return TodayTaskDto.builder()
                .taskId(task.getId())
                .actionId(task.getAction() != null ? task.getAction().getId() : null)
                .goalId(task.getGoal() != null ? task.getGoal().getId() : null)
                .goalTitle(task.getGoal() != null ? task.getGoal().getTitle() : null)
                .title(task.getTitle())
                .description(task.getDescription())
                .actionKind(task.getActionKind() != null ? task.getActionKind().name() : null)
                .verificationMethod(task.getVerificationMethod() != null ? task.getVerificationMethod() : null)
                .status(task.getStatus() != null ? task.getStatus().name() : null)
                .nextCheckinDue(nextDue)
                .sequenceOrder(seqOrder)
                .milestoneName(milestone)
                .rationale(rationaleVal)
                .build();
    }
}
