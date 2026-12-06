package com.checkinclub.checkinclub_back.domain.personal.user.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class FindPasswordRequest {

    @NotBlank(message = "아이디는 필수입니다.")
    private String userId;

    @NotBlank(message = "전화번호는 필수입니다.")
    private String phone;

    // 가입 이메일로 받은 인증번호 (POST /users/reset-password/code)
    @NotBlank(message = "인증번호는 필수입니다.")
    private String code;

    @NotBlank(message = "새 비밀번호는 필수입니다.")
    @Size(min = 8, message = "비밀번호는 최소 8자 이상이어야 합니다.")
    private String newPassword;
}
