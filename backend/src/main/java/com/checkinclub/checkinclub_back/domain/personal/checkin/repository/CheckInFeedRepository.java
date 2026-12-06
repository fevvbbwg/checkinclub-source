package com.checkinclub.checkinclub_back.domain.personal.checkin.repository;

import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CheckInFeedRepository extends JpaRepository<CheckIn, Long> {

    long countByUserId(Long userId);

    List<CheckIn> findByUserIdOrderByCheckinDateDescIdDesc(Long userId, Pageable pageable);
}
