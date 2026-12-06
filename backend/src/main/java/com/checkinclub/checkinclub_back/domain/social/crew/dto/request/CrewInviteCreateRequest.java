package com.checkinclub.checkinclub_back.domain.social.crew.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CrewInviteCreateRequest {

    @Min(1)
    @Max(30)
    private Integer expiresInDays = 7;
}
