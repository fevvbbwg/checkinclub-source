package com.checkinclub.checkinclub_back.domain.social.feed.dto.request;

import com.checkinclub.checkinclub_back.domain.social.feed.enums.FeedType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@AllArgsConstructor
@NoArgsConstructor // Jackson을 위해 필요
public class FeedCreateRequest {
    private String content;
    private Long crewId;
    private Long goalId;
    private FeedType feedType;
}