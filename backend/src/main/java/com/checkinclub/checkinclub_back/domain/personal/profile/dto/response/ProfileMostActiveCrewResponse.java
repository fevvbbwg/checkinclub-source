package com.checkinclub.checkinclub_back.domain.personal.profile.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class ProfileMostActiveCrewResponse {

    private Long crewId;
    private String crewName;
    private String recentCheckins;
    private List<ProfileStatItemResponse> stats;
}
