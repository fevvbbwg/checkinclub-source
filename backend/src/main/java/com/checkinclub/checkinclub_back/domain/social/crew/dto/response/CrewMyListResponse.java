package com.checkinclub.checkinclub_back.domain.social.crew.dto.response;

import com.checkinclub.checkinclub_back.domain.social.CrewMember.enums.MemberRole;
import com.checkinclub.checkinclub_back.domain.social.crew.enums.CrewStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;

@Getter
@AllArgsConstructor
@Builder
public class CrewMyListResponse {
    private Long crewId;
    private String crewName;
    private String description;
    private String crewGoal;
    private String trackTheme;
    private String progress;
    private int currentMembersCount;
    private int maxMembers;
    private MemberRole role;
    private Boolean isLeader;
    private String coverImageUrl;
    private CrewStatus status;
    private LocalDate startDate;
    private LocalDate recruitEndDate;
}
