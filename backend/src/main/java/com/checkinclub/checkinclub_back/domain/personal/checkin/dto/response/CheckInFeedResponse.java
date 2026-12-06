package com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Map;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CheckInFeedResponse {

    private Long checkInId;
    private Long userId;
    private String nickname;
    private String profileImageUrl;
    private Long taskId;
    private Long actionId;
    private Long goalId;
    private Long crewId;

    private String goalTitle;
    private String actionTitle;
    private String actionKind;

    private LocalDate checkinDate;
    private LocalDateTime checkinTime;

    private String note;
    private String proofImageUrl;
    private String aiFeedback;
    // 피드백을 만든 AI 호출 기록. 근거를 볼 때 쓴다
    private Long eventId;
    private String status;
    private BigDecimal valueReported;
    private Long distanceEarned;



    private Map<String, Integer> reactionCounts;
    private List<String> myReactions;

    private int likeCount;
    @JsonProperty("isLikedByMe")
    private boolean isLikedByMe;
    private int commentCount;

    public static CheckInFeedResponse from(CheckIn checkIn) {

        return from(checkIn, Collections.emptyMap(), Collections.emptyList(), 0, false, 0);
    }

    public static CheckInFeedResponse from(
            CheckIn checkIn,
            Map<String, Integer> reactionCounts,
            List<String> myReactions,
            int likeCount,
            boolean isLikedByMe,
            int commentCount
    ) {
        return CheckInFeedResponse.builder()
                .checkInId(checkIn.getId())
                .userId(checkIn.getUser() != null ? checkIn.getUser().getId() : null)
                .nickname(checkIn.getUser() != null ? checkIn.getUser().getNickname() : null)
                .profileImageUrl(checkIn.getUser() != null ? checkIn.getUser().getProfileImageUrl() : null)
                .taskId(checkIn.getTask() != null ? checkIn.getTask().getId() : null)
                .actionId(checkIn.getAction() != null ? checkIn.getAction().getId() : null)
                .goalId(
                        checkIn.getAction() != null && checkIn.getAction().getGoal() != null
                                ? checkIn.getAction().getGoal().getId()
                                : null
                )
                .crewId(checkIn.getAction() != null && checkIn.getAction().getGoal() != null
                        ? checkIn.getAction().getGoal().getCrewId()
                        : null)
                .goalTitle(
                        checkIn.getAction() != null && checkIn.getAction().getGoal() != null
                                ? checkIn.getAction().getGoal().getTitle()
                                : null
                )
                .actionTitle(checkIn.getAction() != null ? checkIn.getAction().getTitle() : null)
                .actionKind(
                        checkIn.getAction() != null && checkIn.getAction().getKind() != null
                                ? checkIn.getAction().getKind().name()
                                : null
                )
                .checkinDate(checkIn.getCheckinDate())
                .checkinTime(checkIn.getCreatedAt() != null
                        ? checkIn.getCreatedAt()
                        : checkIn.getCheckinDate().atStartOfDay())
                .note(checkIn.getNote())
                .proofImageUrl(checkIn.getProofImageUrl())
                .aiFeedback(checkIn.getAiFeedback())
                .status(checkIn.getStatus() != null ? checkIn.getStatus().name() : null)
                .valueReported(checkIn.getValueReported())
                .distanceEarned(checkIn.getDistanceEarned())
                .reactionCounts(reactionCounts)
                .myReactions(myReactions)
                .likeCount(likeCount)
                .isLikedByMe(isLikedByMe)
                .commentCount(commentCount)
                .build();
    }
}
