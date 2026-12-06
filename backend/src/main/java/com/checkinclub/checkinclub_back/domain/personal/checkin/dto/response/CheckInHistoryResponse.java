package com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.CheckInStatus;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class CheckInHistoryResponse {
    private Long checkInId;
    private LocalDate checkinDate;
    private LocalDateTime checkinTime;
    private String note;
    private String proofImageUrl;
    private String aiFeedback;
    private CheckInStatus status;
    private BigDecimal valueReported;
    private Long distanceEarned;

    public static CheckInHistoryResponse from(CheckIn checkIn) {
        return CheckInHistoryResponse.builder()
                .checkInId(checkIn.getId())
                .checkinDate(checkIn.getCheckinDate())
                .checkinTime(
                        checkIn.getCreatedAt() != null
                                ? checkIn.getCreatedAt()
                                : checkIn.getCheckinDate().atStartOfDay()
                )
                .note(checkIn.getNote())
                .proofImageUrl(checkIn.getProofImageUrl())
                .aiFeedback(checkIn.getAiFeedback())
                .status(checkIn.getStatus())
                .valueReported(checkIn.getValueReported())
                .distanceEarned(checkIn.getDistanceEarned())
                .build();
    }
}