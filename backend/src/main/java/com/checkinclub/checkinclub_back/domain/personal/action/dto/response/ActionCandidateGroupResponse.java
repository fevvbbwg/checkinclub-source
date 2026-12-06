package com.checkinclub.checkinclub_back.domain.personal.action.dto.response;

import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class ActionCandidateGroupResponse {

    private Long candidateGroupId;
    private Integer setIndex;
    private String theme;
    private String description;
    private List<ActionResponse> actions;
    /** 이 후보들을 만든 AI 호출 기록. 기본 후보면 null */
    private Long eventId;
}
