package com.checkinclub.checkinclub_back.domain.social.crewNotice.dto.request;

import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class CrewNoticeUpdateRequest {

    @Size(max = 200, message = "제목은 200자 이내로 입력해주세요.")
    private String title;

    private String content;

    private Boolean isPinned;
}
