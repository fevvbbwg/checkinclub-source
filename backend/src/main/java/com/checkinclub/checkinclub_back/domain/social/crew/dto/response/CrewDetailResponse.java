package com.checkinclub.checkinclub_back.domain.social.crew.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Getter;

import java.util.List;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Getter
@Builder
public class CrewDetailResponse {

    private Long crewId;
    private String name;
    private String description;
    private String status;
    private String coverImageUrl;
    private String crewType;
    private String trackTheme;
    private Boolean isPublic;
    private Integer maxMembers;
    private Integer currentMembersCount;
    private LocalDate startDate;
    private LocalDate endDate;
    private LocalDateTime createdAt;
    private List<MemberBrief> members;

    @Getter
    @Builder
    public static class MemberBrief {
        private Long id;
        private String name;
        private int progress;
        @JsonProperty("isMe")
        private boolean isMe;
    }
}
