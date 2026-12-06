package com.checkinclub.checkinclub_back.domain.social.feedComment.dto.response;

import com.checkinclub.checkinclub_back.domain.social.feedComment.entity.FeedComment;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class FeedCommentResponse {

    private Long id;
    private Long feedId;
    private Long userId;
    private String nickname;
    private String content;
    private LocalDateTime createdAt;

    public static FeedCommentResponse from(FeedComment c) {
        return FeedCommentResponse.builder()
                .id(c.getId())
                .feedId(c.getFeed().getId())
                .userId(c.getUser().getId())
                .nickname(c.getUser().getNickname())
                .content(c.getContent())
                .createdAt(c.getCreatedAt())
                .build();
    }
}
