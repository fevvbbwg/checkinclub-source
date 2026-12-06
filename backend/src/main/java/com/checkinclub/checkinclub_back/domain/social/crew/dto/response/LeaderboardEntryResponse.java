package com.checkinclub.checkinclub_back.domain.social.crew.dto.response;

import com.checkinclub.checkinclub_back.domain.social.CrewMember.entity.CrewMember;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class LeaderboardEntryResponse {

    private Long userId;
    private String nickname;
    private String profileImageUrl;
    private int completionRate;
    private int rank;

    public static LeaderboardEntryResponse from(CrewMember member, int rank) {
        int rate = member.getMemberCompletionRate() != null
                ? member.getMemberCompletionRate().intValue()
                : 0;
        return LeaderboardEntryResponse.builder()
                .userId(member.getUser().getId())
                .nickname(member.getUser().getNickname())
                .profileImageUrl(member.getUser().getProfileImageUrl())
                .completionRate(rate)
                .rank(rank)
                .build();
    }
}
