package com.checkinclub.checkinclub_back.domain.personal.checkin.dto.request;

import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.CheckInDifficulty;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class DifficultyRequest {
    @NotNull(message = "난이도는 필수입니다.")
    private CheckInDifficulty difficulty;
}
