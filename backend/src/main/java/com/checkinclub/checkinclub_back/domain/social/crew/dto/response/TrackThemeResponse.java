package com.checkinclub.checkinclub_back.domain.social.crew.dto.response;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class TrackThemeResponse {
    private String key;
    private String label;
    private String emoji;
}
