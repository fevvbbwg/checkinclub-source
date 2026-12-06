package com.checkinclub.checkinclub_back.domain.social.crew.dto.response;

import com.checkinclub.checkinclub_back.domain.social.CrewMember.enums.MemberRole;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class CrewJoinResponse {

    private Long crewId;
    private String crewName;
    private Long memberId;
    private MemberRole role;
}
