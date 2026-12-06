package com.checkinclub.checkinclub_back.dto.request;

import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class PasswordVerifyRequest {
    private String email;
    private String code;
}