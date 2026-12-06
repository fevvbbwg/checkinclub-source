package com.checkinclub.checkinclub_back.dto.response;

public record FeedResponse(
        Long feedId,
        String feedType,
        String username,
        String raceMessage,
        int likesCount,
        int commentsCount,
        boolean isPinned
) {}