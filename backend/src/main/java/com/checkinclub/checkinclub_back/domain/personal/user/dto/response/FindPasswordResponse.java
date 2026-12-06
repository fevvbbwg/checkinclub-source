package com.checkinclub.checkinclub_back.domain.personal.user.dto.response;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class FindPasswordResponse {

    private boolean resetCompleted;
}
