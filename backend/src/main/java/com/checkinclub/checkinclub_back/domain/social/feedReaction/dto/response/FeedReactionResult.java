package com.checkinclub.checkinclub_back.domain.social.feedReaction.dto.response;

import com.checkinclub.checkinclub_back.domain.social.feedReaction.enums.ReactionType;

public record FeedReactionResult(
        Long feedId,
        ReactionType reactionType,
        boolean active
) {}
