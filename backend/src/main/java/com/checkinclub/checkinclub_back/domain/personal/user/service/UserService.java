package com.checkinclub.checkinclub_back.domain.personal.user.service;

import com.checkinclub.checkinclub_back.domain.adminconsole.entity.AdminConsoleRecord;
import com.checkinclub.checkinclub_back.domain.adminconsole.repository.AdminConsoleRecordRepository;
import com.checkinclub.checkinclub_back.domain.personal.profile.entity.Profile;
import com.checkinclub.checkinclub_back.domain.personal.profile.repository.ProfileRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.request.FindIdRequest;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.request.FindPasswordRequest;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.request.LoginRequest;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.request.PasswordResetCodeRequest;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.request.SignupRequest;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.response.AdminUserResponse;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.response.FindIdResponse;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.response.FindPasswordResponse;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.response.UserResponse;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.global.security.CustomUserDetails;
import com.checkinclub.checkinclub_back.global.security.JwtTokenProvider;
import com.checkinclub.checkinclub_back.service.MailService;
import com.checkinclub.checkinclub_back.domain.vehicle.VehicleLevel;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final MailService mailService;
    private final JwtTokenProvider jwtTokenProvider;
    private final AuthenticationManager authenticationManager;
    private final ProfileRepository profileRepository; // ⭐ 프로필 자동 생성을 위해 추가
    private final AdminConsoleRecordRepository adminRecordRepository;

    @Transactional
    public UserResponse createUser(SignupRequest signupRequest) {
        if (userRepository.existsByUsername(signupRequest.getUsername())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 사용 중인 아이디입니다.");
        }
        if (userRepository.existsByEmail(signupRequest.getEmail())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 사용 중인 이메일입니다.");
        }

        try {
            log.info("회원가입 시도: username={}, email={}", signupRequest.getUsername(), signupRequest.getEmail());

            // 1. 유저 정보 저장
            User user = User.builder()
                    .username(signupRequest.getUsername())
                    .passwordHash(passwordEncoder.encode(signupRequest.getPassword()))
                    .email(signupRequest.getEmail())
                    .role("ROLE_USER")
                    .status("ACTIVE")
                    .vehicleLevel(1)
                    .nickname(signupRequest.getNickname())
                    .energy(100)
                    .vehicleName("starter cart")
                    .totalDistance(0L)
                    .currentStreak(0)
                    .longestStreak(0)
                    .consecutiveFailures(0)
                    .recoveryMode(false)
                    .aiAnalysisScore(BigDecimal.valueOf(1.00))
                    .morningBriefingTime(LocalTime.of(9, 0))
                    .phone(normalizePhone(signupRequest.getPhone()))
                    .build();

            User saved = userRepository.save(user);

            // 2. ⭐ [자동화] 회원가입 성공 시 프로필 데이터 자동 생성
            Profile profile = Profile.builder()
                    .memberId(saved.getId())
                    .userHandle("@" + saved.getNickname())
                    .vehicleLevel(1)
                    .vehicleName("starter cart")
                    .currentXp(0)
                    .maxXp(100)
                    .currentStreak(1)
                    .completedCheckinsCount(0)
                    .totalDistance(0.0)
                    .build();

            profileRepository.save(profile);

            log.info("회원가입 및 프로필 생성 성공: userId={}", saved.getId());

            return new UserResponse(null, "Bearer", saved.getUsername(), saved.getEmail());

        } catch (Exception e) {
            log.error("회원가입 중 서버 오류 발생", e);
            throw new RuntimeException("회원가입 처리 중 오류가 발생했습니다.");
        }
    }

    // 🏆 [에러 해결 1] UserController에서 찾는 login 메서드
    @Transactional
    public UserResponse login(LoginRequest loginRequest) {
        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            loginRequest.getUsername(),
                            loginRequest.getPassword())
            );

            CustomUserDetails principal = (CustomUserDetails) authentication.getPrincipal();
            User user = userRepository.findByUsername(principal.getUsername())
                    .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없습니다."));

            String token = jwtTokenProvider.createToken(user.getUsername(), user.getId(), user.getRole());
            if ("ROLE_ADMIN".equals(user.getRole())) {
                AdminConsoleRecord session = new AdminConsoleRecord();
                session.setRecordType("ADMIN_SESSION");
                session.setTitle("관리자 로그인");
                session.setContent(user.getEmail());
                session.setStatus("TOKEN_ISSUED");
                session.setActorName(user.getUsername());
                adminRecordRepository.save(session);
            }

            return new UserResponse(token, "Bearer", user.getUsername(), user.getEmail());

        } catch (BadCredentialsException e) {
            throw new ResponseStatusException(org.springframework.http.HttpStatus.UNAUTHORIZED, "아이디 또는 비밀번호가 올바르지 않습니다.", e);
        }
    }

    // 🏆 [에러 해결 2] UserController에서 찾는 findId 메서드
    @Transactional(readOnly = true)
    public FindIdResponse findId(FindIdRequest request) {
        User user = userRepository.findByNicknameAndPhone(request.getUserName(), normalizePhone(request.getPhone()))
                .orElseThrow(() -> new RuntimeException("일치하는 회원 정보를 찾을 수 없습니다."));

        return new FindIdResponse(maskUsername(user.getUsername()));
    }

    // 비밀번호 재설정 인증번호 발송. 회원 정보가 맞을 때만 보내고, 결과는 호출한 쪽에 알리지 않는다.
    @Transactional(readOnly = true)
    public void sendPasswordResetCode(PasswordResetCodeRequest request) {
        userRepository.findByUsernameAndPhone(request.getUserId(), normalizePhone(request.getPhone()))
                .filter(user -> user.getEmail() != null && !user.getEmail().isBlank())
                .ifPresent(user -> {
                    try {
                        mailService.sendVerificationEmail(user.getEmail(), mailService.generateCode());
                    } catch (Exception e) {
                        log.error("비밀번호 재설정 메일 발송 실패: userId={}", user.getId(), e);
                        throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "메일 발송에 실패했어요. 잠시 후 다시 시도해 주세요.");
                    }
                });
    }

    // 🏆 [에러 해결 3] UserController에서 찾는 resetPassword 메서드
    @Transactional
    public FindPasswordResponse resetPassword(FindPasswordRequest request) {
        // 아이디·전화번호만으로는 바꿀 수 없다. 가입 이메일로 받은 인증번호가 맞아야 한다.
        User user = userRepository.findByUsernameAndPhone(request.getUserId(), normalizePhone(request.getPhone()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "정보 또는 인증번호가 올바르지 않습니다."));
        if (user.getEmail() == null || !mailService.verifyCode(user.getEmail(), request.getCode())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "정보 또는 인증번호가 올바르지 않습니다.");
        }

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));

        return new FindPasswordResponse(true);
    }

    @Transactional
    public void updatePushToken(Long userId, String pushToken) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없습니다."));
        user.updatePushToken(pushToken);
    }

    // 🚀 --- 관리자(Admin) 전용 서비스 메서드 ---

    @Transactional(readOnly = true)
    public Page<AdminUserResponse> getAdminUserList(String search, Pageable pageable) {
        Page<User> users;
        if (search != null && !search.isBlank()) {
            users = userRepository.findByUsernameContainingOrNicknameContainingOrEmailContaining(search, search, search, pageable);
        } else {
            users = userRepository.findAll(pageable);
        }
        return users.map(AdminUserResponse::from);
    }

    @Transactional(readOnly = true)
    public AdminUserResponse getAdminUserDetail(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "존재하지 않는 사용자입니다."));
        return AdminUserResponse.from(user);
    }

    @Transactional
    public void deleteUserByAdmin(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "존재하지 않는 사용자입니다."));
        if (List.of("ROLE_ADMIN", "ROLE_ADMIN_READ_ONLY").contains(user.getRole())) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "관리자 계정은 회원 삭제 화면에서 삭제할 수 없습니다.");
        userRepository.delete(user);
        try {
            userRepository.flush();
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이 회원의 데이터가 다른 기록에서 참조 중이라 삭제할 수 없습니다. 관련 기록을 먼저 확인하세요.");
        }
    }


    @Transactional
    public AdminUserResponse createAdminUser(String username, String email, String nickname, String password) {
        return createAdminUser(username, email, nickname, password, "ROLE_ADMIN");
    }

    @Transactional
    public AdminUserResponse createAdminUser(String username, String email, String nickname, String password, String role) {
        String normalizedRole = role == null ? "ROLE_ADMIN" : role.trim().toUpperCase();
        if (!List.of("ROLE_ADMIN", "ROLE_ADMIN_READ_ONLY").contains(normalizedRole)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "지원하지 않는 관리자 역할입니다.");
        if (username == null || username.isBlank() || email == null || email.isBlank() || nickname == null || nickname.isBlank() || password == null || password.length() < 10) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "아이디, 이메일, 이름과 10자 이상 비밀번호를 입력하세요.");
        if (userRepository.existsByUsername(username.trim()) || userRepository.existsByEmail(email.trim())) throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 등록된 아이디 또는 이메일입니다.");
        User saved = userRepository.save(User.builder().username(username.trim()).email(email.trim()).nickname(nickname.trim()).passwordHash(passwordEncoder.encode(password)).role(normalizedRole).status("ACTIVE").build());
        return AdminUserResponse.from(saved);
    }

    @Transactional
    public AdminUserResponse adjustAdminUserRewards(Long userId, Integer expDelta, Integer ptDelta, String reason) {
        User user = userRepository.findById(userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "존재하지 않는 사용자입니다."));
        int nextExp = Math.addExact(user.getExp() == null ? 0 : user.getExp(), expDelta == null ? 0 : expDelta);
        int nextPt = Math.addExact(user.getPt() == null ? 0 : user.getPt(), ptDelta == null ? 0 : ptDelta);
        if (nextExp < 0 || nextPt < 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "보정 후 잔액은 0보다 작을 수 없습니다.");
        if (reason == null || reason.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "보정 사유를 입력하세요.");
        user.setExp(nextExp); user.setPt(nextPt);
        // 레벨은 EXP 표로만 정한다. 보정으로 단계가 바뀌면 함께 맞춘다
        VehicleLevel level = VehicleLevel.getLevelByExp(nextExp);
        if (user.getVehicleLevel() == null || user.getVehicleLevel() != level.getLevel()) {
            user.updateVehicleInfo(level.getLevel(), level.getVehicleName());
        }
        String actor = currentAdminName();
        String detail = "EXP " + (expDelta == null ? 0 : expDelta) + ", PT " + (ptDelta == null ? 0 : ptDelta) + " · " + reason.trim();
        AdminConsoleRecord adjustment = new AdminConsoleRecord(); adjustment.setRecordType("POINT_ADJUSTMENT"); adjustment.setTitle(user.getNickname() + " 보상 조정"); adjustment.setContent(detail); adjustment.setStatus("COMPLETED"); adjustment.setActorName(actor); adjustment.setRelatedId(userId); adminRecordRepository.save(adjustment);
        AdminConsoleRecord audit = new AdminConsoleRecord(); audit.setRecordType("ADMIN_AUDIT"); audit.setTitle("보상 조정 · " + user.getUsername()); audit.setContent(detail); audit.setStatus("RECORDED"); audit.setActorName(actor); audit.setRelatedId(userId); adminRecordRepository.save(audit);
        return AdminUserResponse.from(user);
    }
    @Transactional
    public AdminUserResponse updateAdminUserStatus(Long userId, String status, String reason) {
        User user = userRepository.findById(userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "존재하지 않는 사용자입니다."));
        String normalized = status == null ? "" : status.trim().toUpperCase();
        if (!List.of("ACTIVE", "SUSPENDED").contains(normalized)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "지원하지 않는 상태입니다.");
        if (reason == null || reason.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "회원 상태 변경 사유를 입력하세요.");
        if (List.of("ROLE_ADMIN", "ROLE_ADMIN_READ_ONLY").contains(user.getRole()) && "SUSPENDED".equals(normalized)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "관리자 계정은 이 화면에서 정지할 수 없습니다.");
        user.setStatus(normalized);
        return AdminUserResponse.from(user);
    }

    @Transactional
    public AdminUserResponse updateAdminRole(Long userId, String role, String reason) {
        User user = userRepository.findById(userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "관리자 계정을 찾을 수 없습니다."));
        String normalizedRole = role == null ? "" : role.trim().toUpperCase();
        if (!List.of("ROLE_ADMIN", "ROLE_ADMIN_READ_ONLY").contains(user.getRole())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "관리자 계정의 역할만 변경할 수 있습니다.");
        if (!List.of("ROLE_ADMIN", "ROLE_ADMIN_READ_ONLY").contains(normalizedRole)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "지원하지 않는 관리자 역할입니다.");
        if (reason == null || reason.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "관리자 역할 변경 사유를 입력하세요.");
        var authentication = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getName().equals(user.getUsername())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "현재 로그인한 관리자 자신의 역할은 변경할 수 없습니다.");
        if ("ROLE_ADMIN".equals(user.getRole()) && "ROLE_ADMIN_READ_ONLY".equals(normalizedRole) && userRepository.countByRole("ROLE_ADMIN") <= 1) throw new ResponseStatusException(HttpStatus.CONFLICT, "운영 관리자 계정이 최소 한 개는 유지되어야 합니다.");
        user.setRole(normalizedRole);
        return AdminUserResponse.from(user);
    }

    private String currentAdminName() {
        var authentication = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        return authentication == null ? "unknown" : authentication.getName();
    }
    private String normalizePhone(String phone) {
        return phone == null ? null : phone.replaceAll("[^0-9]", "");
    }

    // 아이디 찾기 결과는 일부만 보여 준다. 예: checkin123 → che****23
    private static String maskUsername(String username) {
        if (username == null || username.length() <= 2) {
            return "**";
        }
        int head = Math.min(3, username.length() / 3);
        int tail = username.length() > 6 ? 2 : 0;
        return username.substring(0, head) + "*".repeat(username.length() - head - tail)
                + username.substring(username.length() - tail);
    }
}
