package com.checkinclub.checkinclub_back.domain.social.crew.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CrewJoinByInviteRequest {

    @NotBlank
    private String inviteCode;
}
