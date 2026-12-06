package com.checkinclub.checkinclub_back.domain.social.crew.dto.request;

import com.checkinclub.checkinclub_back.domain.personal.userContext.dto.request.UserContextRequest;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CrewJoinRequest {
    private UserContextRequest survey;
}
