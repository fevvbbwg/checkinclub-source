package com.checkinclub.checkinclub_back.domain.personal.user.dto.request;

import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class PushTokenRequest {
    private String pushToken;
}
