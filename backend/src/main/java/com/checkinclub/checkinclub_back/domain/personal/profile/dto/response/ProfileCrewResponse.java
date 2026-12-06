package com.checkinclub.checkinclub_back.domain.personal.profile.dto.response;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class ProfileCrewResponse {

    private Long crewId;
    private String crewName;
    private String role;
    private Integer currentMembersCount;
    private Integer maxMembers;
    private Long totalTeamDistance;
    private String progress;
}
