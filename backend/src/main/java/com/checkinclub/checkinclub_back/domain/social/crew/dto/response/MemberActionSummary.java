package com.checkinclub.checkinclub_back.domain.social.crew.dto.response;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class MemberActionSummary {
    private String title;
    private String milestoneName;
    private int sequenceOrder;
    private boolean isCompleted;
    private String kind; // EXECUTION, MEASUREMENT
}
