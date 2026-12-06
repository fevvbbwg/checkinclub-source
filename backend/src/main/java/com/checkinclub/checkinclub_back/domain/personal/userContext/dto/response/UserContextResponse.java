package com.checkinclub.checkinclub_back.domain.personal.userContext.dto.response;


import com.checkinclub.checkinclub_back.domain.personal.userContext.entity.UserContext;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class UserContextResponse {

    private Long contextId;
    private String lifestyle;
    private String availableTime;
    private String hardTime;
    private String experienceLevel;
    private String pastAttempt;
    private String motivation;
    private String extraNote;
    private Integer version;

    public static UserContextResponse from(UserContext ctx) {
        return UserContextResponse.builder()
                .contextId(ctx.getId())
                .lifestyle(ctx.getLifestyle())
                .availableTime(ctx.getAvailableTime())
                .hardTime(ctx.getHardTime())
                .experienceLevel(ctx.getExperienceLevel())
                .pastAttempt(ctx.getPastAttempt())
                .motivation(ctx.getMotivation())
                .extraNote(ctx.getExtraNote())
                .version(ctx.getVersion())
                .build();
    }
}