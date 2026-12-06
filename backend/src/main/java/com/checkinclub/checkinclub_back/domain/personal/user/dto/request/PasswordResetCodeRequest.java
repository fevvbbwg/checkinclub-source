package com.checkinclub.checkinclub_back.domain.personal.user.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

// 비밀번호 재설정 1단계: 아이디·전화번호가 맞으면 가입 이메일로 인증번호를 보낸다.
@Getter
@Setter
@NoArgsConstructor
public class PasswordResetCodeRequest {

    @NotBlank(message = "아이디는 필수입니다.")
    private String userId;

    @NotBlank(message = "전화번호는 필수입니다.")
    private String phone;
}
