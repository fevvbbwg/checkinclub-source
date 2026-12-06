package com.checkinclub.checkinclub_back.domain.personal.action.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class ActionCreateRequest {
    @NotNull(message = "목표 ID는 필수입니다")
    private Long goalId;

    @NotNull(message = "사용자 ID는 필수입니다")
    private Long userId;

    @NotBlank(message = "액션 제목은 필수입니다")
    private String title;

    private String description;
    private String recurrenceRule;
    private LocalDateTime nextCheckinDue;
    private String verificationMethod;
    private String verificationGuide;
    private Integer difficultyLevel;
}
