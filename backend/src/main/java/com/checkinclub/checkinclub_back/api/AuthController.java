package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.adminconsole.entity.AdminConsoleRecord;
import com.checkinclub.checkinclub_back.domain.adminconsole.repository.AdminConsoleRecordRepository;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminRecordRealtimeService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.dto.request.PasswordFindRequest;
import com.checkinclub.checkinclub_back.dto.request.PasswordVerifyRequest;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.request.LoginRequest;
import com.checkinclub.checkinclub_back.service.MailService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.JwtTokenProvider;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder; // 추가된 임포트
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.Map;

@Tag(name = "Auth", description = "인증 관련 API")
@RestController
@RequestMapping("/api/auth")
@Slf4j
@RequiredArgsConstructor
public class AuthController {

    private final MailService mailService;
    private final UserRepository userRepository;
    private final JwtTokenProvider jwtTokenProvider;
    private final PasswordEncoder passwordEncoder; // 1. 정석 검증을 위해 주입
    private final AdminConsoleRecordRepository adminRecordRepository;
    private final AdminRecordRealtimeService realtime;

    @Operation(summary = "로그인 및 토큰 발급")
    @PostMapping("/login")
    @Transactional
    public ResponseEntity<ApiResponse<?>> login(@RequestBody LoginRequest request) {
        if (request == null || request.getUsername() == null || request.getUsername().isBlank()
                || request.getPassword() == null || request.getPassword().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "아이디와 비밀번호를 입력해주세요.");
        }

        // 관리자 로그인은 자격 증명, 계정 상태, 관리자 역할을 서버에서 모두 확인합니다.
        User user = userRepository.findByUsername(request.getUsername().trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "아이디 또는 비밀번호를 확인해주세요."));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "아이디 또는 비밀번호를 확인해주세요.");
        }
        if (!"ACTIVE".equalsIgnoreCase(user.getStatus())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "비활성화된 계정은 로그인할 수 없습니다.");
        }
        if (!java.util.Set.of("ROLE_ADMIN", "ROLE_ADMIN_READ_ONLY").contains(user.getRole())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "관리자 권한이 있는 계정으로 로그인해 주세요.");
        }

        // 관리자 검증을 모두 통과한 경우에만 JWT를 발급합니다.
        String accessToken = jwtTokenProvider.createToken(
                user.getUsername(),
                user.getId(),
                user.getRole()
        );
        if (java.util.Set.of("ROLE_ADMIN", "ROLE_ADMIN_READ_ONLY").contains(user.getRole())) {
            AdminConsoleRecord session = new AdminConsoleRecord();
            session.setRecordType("ADMIN_SESSION");
            session.setTitle("관리자 로그인");
            session.setContent(user.getEmail());
            session.setStatus("TOKEN_ISSUED");
            session.setActorName(user.getUsername());
            AdminConsoleRecord saved = adminRecordRepository.save(session);
            realtime.publishAfterCommit("ADMIN_SESSION", saved.getId());
        }

        Map<String, String> response = new HashMap<>();
        response.put("accessToken", accessToken);

        return ResponseEntity.ok(ApiResponse.success(response, "로그인에 성공했습니다."));
    }

    @Operation(summary = "비밀번호 찾기 메일 발송")
    @PostMapping("/password-find")
    public ResponseEntity<String> sendCode(@RequestBody PasswordFindRequest request) {
        // 가입된 이메일에만 실제로 보내되, 응답은 같게 해서 가입 여부가 드러나지 않게 한다.
        String email = request == null ? null : request.getEmail();
        if (email != null && !email.isBlank() && userRepository.findByEmail(email.trim()).isPresent()) {
            try {
                mailService.sendVerificationEmail(email.trim(), mailService.generateCode());
            } catch (Exception e) {
                log.error("비밀번호 찾기 메일 발송 실패", e);
                return ResponseEntity.status(500).body("메일 발송에 실패했어요. 잠시 후 다시 시도해 주세요.");
            }
        }
        return ResponseEntity.ok("가입된 이메일이라면 인증 메일이 발송됩니다.");
    }

    @Operation(summary = "인증 코드 검증")
    @PostMapping("/password-verify")
    public ResponseEntity<String> verifyCode(@RequestBody PasswordVerifyRequest request) {
        String email = request == null || request.getEmail() == null ? null : request.getEmail().trim();
        if (request != null && mailService.verifyCode(email, request.getCode())) {
            return ResponseEntity.ok("인증에 성공했습니다.");
        } else {
            return ResponseEntity.badRequest().body("인증 코드가 일치하지 않습니다.");
        }
    }
}
