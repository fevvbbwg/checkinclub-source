package com.checkinclub.checkinclub_back.domain.personal.user.dto.response;


import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class UserResponse {

    private String accessToken;
    private String tokenType;
    private String username;
    private String name;
}
