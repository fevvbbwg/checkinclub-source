package com.checkinclub.checkinclub_back.service;

import com.checkinclub.checkinclub_back.domain.personal.profile.repository.ProfileRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.personal.profile.dto.request.ProfileUpdateDto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ProfileService {

    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;

    @Transactional
    public void updateProfile(Long memberId, ProfileUpdateDto updateDto) {
        User user = userRepository.findById(memberId)
                .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없습니다."));

        if (updateDto.getNickname() != null) user.setNickname(updateDto.getNickname());
        if (updateDto.getProfileImageUrl() != null) user.setProfileImageUrl(updateDto.getProfileImageUrl());
        if (updateDto.getVehicleName() != null) user.setVehicleName(updateDto.getVehicleName());

        if (updateDto.getUserHandle() != null || updateDto.getVehicleName() != null) {
            profileRepository.findByMemberId(memberId).ifPresent(profile -> {
                if (updateDto.getUserHandle() != null) profile.setUserHandle(updateDto.getUserHandle());
                if (updateDto.getVehicleName() != null) profile.setVehicleName(updateDto.getVehicleName());
            });
        }
    }
}
