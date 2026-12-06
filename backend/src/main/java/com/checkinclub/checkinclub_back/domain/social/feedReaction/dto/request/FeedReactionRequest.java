package com.checkinclub.checkinclub_back.domain.social.feedReaction.dto.request;

import com.checkinclub.checkinclub_back.domain.social.feedReaction.enums.ReactionType;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class FeedReactionRequest {

    @NotNull
    private ReactionType reactionType;
}
