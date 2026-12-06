package com.checkinclub.checkinclub_back.service;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

@Service
@RequiredArgsConstructor
public class CustomOAuth2UserService extends DefaultOAuth2UserService {

    private final UserRepository userRepository;

    @Override
    @Transactional
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oAuth2User = super.loadUser(userRequest);

        String registrationId = userRequest.getClientRegistration().getRegistrationId();
        Map<String, Object> attributes = oAuth2User.getAttributes();

        String email = null;
        String name = "";
        String picture = "";

        if ("google".equals(registrationId)) {
            email = (String) attributes.get("email");
            name = (String) attributes.get("name");
            picture = (String) attributes.get("picture");
        }
        else if ("kakao".equals(registrationId)) {
            Map<String, Object> kakaoAccount = (Map<String, Object>) attributes.get("kakao_account");
            Map<String, Object> kakaoProfile = (Map<String, Object>) kakaoAccount.get("profile");

            email = (String) kakaoAccount.get("email");
            name = (String) kakaoProfile.get("nickname");
            picture = (String) kakaoProfile.get("profile_image_url");

            // [핵심 추가] 이메일이 없는 경우 DB 에러를 방지하기 위한 가공
            if (email == null || email.isEmpty()) {
                // 카카오 고유 ID값을 사용하여 임시 이메일 생성
                email = "kakao_" + attributes.get("id") + "@kakao.com";
            }
        }

        saveOrUpdate(email, name, picture);

        return oAuth2User;
    }

    private void saveOrUpdate(String email, String name, String picture) {
        userRepository.findByEmail(email)
                .map(entity -> {
                    // 기존 사용자가 있으면 정보 업데이트
                    entity.setNickname(name);
                    entity.setProfileImageUrl(picture);
                    return entity; // @Transactional이 있어서 save 호출 안 해도 자동 업데이트(Dirty Checking)
                })
                .orElseGet(() -> {
                    // 신규 사용자 저장
                    User newUser = User.builder()
                            .username(email) // username도 email로 설정
                            .email(email)
                            .nickname(name)
                            .passwordHash("OAUTH_USER")
                            .role("ROLE_USER")
                            .status("ACTIVE")
                            .profileImageUrl(picture)
                            .build();
                    return userRepository.save(newUser);
                });
    }
}
