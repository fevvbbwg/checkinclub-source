package com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckInComment;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class CheckInCommentResponse {

    private Long commentId;
    private Long checkInId;
    private Long userId;
    private String nickname;
    private String profileImageUrl;
    private String content;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private boolean mine;

    public static CheckInCommentResponse from(CheckInComment comment, Long currentUserId) {
        return CheckInCommentResponse.builder()
                .commentId(comment.getId())
                .checkInId(comment.getCheckIn().getId())
                .userId(comment.getUser().getId())
                .nickname(comment.getUser().getNickname())
                .profileImageUrl(comment.getUser().getProfileImageUrl())
                .content(comment.getContent())
                .createdAt(comment.getCreatedAt())
                .updatedAt(comment.getUpdatedAt())
                .mine(comment.getUser().getId().equals(currentUserId))
                .build();
    }
}
