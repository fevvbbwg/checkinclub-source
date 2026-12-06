package com.checkinclub.checkinclub_back.domain.personal.user.repository;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByUsername(String username);
    Optional<User> findByEmail(String email);
    Optional<User> findByNicknameAndPhone(String nickname, String phone);
    Optional<User> findByUsernameAndPhone(String username, String phone);
    boolean existsByUsername(String username);
    boolean existsByEmail(String email);
    List<User> findAllByStatusAndPushTokenIsNotNull(String status);
    long countByStatusAndPushTokenIsNotNull(String status);
    List<User> findAllByStatusAndPushTokenStartingWith(String status, String tokenPrefix);
    long countByStatusAndPushTokenStartingWith(String status, String tokenPrefix);

    long countByRoleNot(String role);
    long countByRole(String role);

    // AI 개입 대상 조회 쿼리
    List<User> findByConsecutiveFailuresGreaterThanEqual(int failures);

    // 🚀 관리자(Admin) 회원 검색 및 페이징 조회용 메서드 추가
    Page<User> findByUsernameContainingOrNicknameContainingOrEmailContaining(String username, String nickname, String email, Pageable pageable);
}
