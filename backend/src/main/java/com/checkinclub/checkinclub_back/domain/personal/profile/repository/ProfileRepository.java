package com.checkinclub.checkinclub_back.domain.personal.profile.repository;

import com.checkinclub.checkinclub_back.domain.personal.profile.entity.Profile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ProfileRepository extends JpaRepository<Profile, Long> {
    // 사용자의 memberId로 프로필을 조회
    Optional<Profile> findByMemberId(Long memberId);
}