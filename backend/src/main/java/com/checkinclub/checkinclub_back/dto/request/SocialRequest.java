package com.checkinclub.checkinclub_back.dto.request;

public record SocialRequest(
        String content,
        Long parentCommentId,
        String reactionType,
        String stickerCode
) {}