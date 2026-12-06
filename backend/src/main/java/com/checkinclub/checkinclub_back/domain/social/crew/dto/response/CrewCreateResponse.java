package com.checkinclub.checkinclub_back.domain.social.crew.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class CrewCreateResponse {

    private Long crewId;
    private String name;
    private String inviteCode;
    private LocalDateTime inviteExpiresAt;
}
