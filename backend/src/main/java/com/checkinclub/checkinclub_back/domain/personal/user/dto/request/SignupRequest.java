package com.checkinclub.checkinclub_back.domain.personal.user.dto.request;


import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SignupRequest {

    @NotBlank(message = "사용자아이디는 필수입니다.")
    private String username;


    @NotBlank(message= "비밀번호는 필수입니다.")
    @Size(min=8 , message="비밀번호는 최소 8자 이상이어야 합니다.")
    private String password;

    @NotBlank(message = "이메일은 필수입니다.")
    private String email;

    @NotBlank(message = "폰  번호는 선택입니다.")
    private String phone;

    @NotBlank(message = "유저이름은  필수입니다.")
    private String nickname;
}
