package com.checkinclub.checkinclub_back.domain.personal.userContext.repository;

import com.checkinclub.checkinclub_back.domain.personal.userContext.entity.UserContext;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserContextRepository extends JpaRepository<UserContext, Long> {

    Optional<UserContext> findByUserId(Long userId);

    boolean existsByUserId(Long userId);
}