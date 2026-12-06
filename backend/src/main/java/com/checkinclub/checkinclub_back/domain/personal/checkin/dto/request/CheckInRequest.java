package com.checkinclub.checkinclub_back.domain.personal.checkin.dto.request;

import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CheckInRequest {
    private Long taskId;
    private BigDecimal valueReported;
    private String note;
    private String proofImageUrl;
}