package com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class ReactionResult {
    private Long checkInId;
    private String emoji;
    private boolean reacted;
    private long totalCount;
}
