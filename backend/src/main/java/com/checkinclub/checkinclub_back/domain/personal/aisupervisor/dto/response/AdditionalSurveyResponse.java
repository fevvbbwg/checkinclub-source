package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.AdditionalSurveyQuestion;
import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class AdditionalSurveyResponse {
    private List<AdditionalSurveyQuestion> questions;
}