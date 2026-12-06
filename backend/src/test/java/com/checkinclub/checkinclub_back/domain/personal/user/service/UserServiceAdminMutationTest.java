package com.checkinclub.checkinclub_back.domain.personal.user.service;

import com.checkinclub.checkinclub_back.domain.adminconsole.entity.AdminConsoleRecord;
import com.checkinclub.checkinclub_back.domain.adminconsole.repository.AdminConsoleRecordRepository;
import com.checkinclub.checkinclub_back.domain.personal.profile.repository.ProfileRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.global.security.JwtTokenProvider;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceAdminMutationTest {
    @Mock UserRepository users;
    @Mock PasswordEncoder passwordEncoder;
    @Mock JwtTokenProvider jwtTokenProvider;
    @Mock AuthenticationManager authenticationManager;
    @Mock ProfileRepository profiles;
    @Mock AdminConsoleRecordRepository records;
    @InjectMocks UserService service;

    @BeforeEach void setAdmin() {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("codex-test-admin", "", List.of()));
    }
    @AfterEach void clearSecurityContext() { SecurityContextHolder.clearContext(); }

    private User member(String role) {
        return User.builder().id(45L).username("test-member").email("test@example.local").nickname("Test Member")
                .role(role).status("ACTIVE").exp(10).pt(20).build();
    }

    @Test void appliesRewardDeltaAndWritesAdjustmentAndAuditRecords() {
        User member = member("ROLE_USER");
        when(users.findById(45L)).thenReturn(Optional.of(member));
        service.adjustAdminUserRewards(45L, 5, 3, "verification");
        assertEquals(15, member.getExp());
        assertEquals(23, member.getPt());
        ArgumentCaptor<AdminConsoleRecord> saved = ArgumentCaptor.forClass(AdminConsoleRecord.class);
        verify(records, times(2)).save(saved.capture());
        assertEquals("POINT_ADJUSTMENT", saved.getAllValues().get(0).getRecordType());
        assertEquals("COMPLETED", saved.getAllValues().get(0).getStatus());
        assertEquals("ADMIN_AUDIT", saved.getAllValues().get(1).getRecordType());
    }

    @Test void rejectsNegativeRewardBalanceWithoutChangingMember() {
        User member = member("ROLE_USER");
        when(users.findById(45L)).thenReturn(Optional.of(member));
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.adjustAdminUserRewards(45L, -11, 0, "verification"));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        assertEquals(10, member.getExp());
        assertEquals(20, member.getPt());
        verifyNoInteractions(records);
    }

    @Test void deletesTestMemberAndFlushesConstraints() {
        User member = member("ROLE_USER");
        when(users.findById(45L)).thenReturn(Optional.of(member));
        service.deleteUserByAdmin(45L);
        verify(users).delete(member);
        verify(users).flush();
    }

    @Test void protectsAdminAccountFromMemberDeletion() {
        User admin = member("ROLE_ADMIN");
        when(users.findById(45L)).thenReturn(Optional.of(admin));
        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.deleteUserByAdmin(45L));
        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        verify(users, never()).delete(any(User.class));
    }

    @Test void protectsReadOnlyAdminAccountFromMemberDeletion() {
        User admin = member("ROLE_ADMIN_READ_ONLY");
        when(users.findById(45L)).thenReturn(Optional.of(admin));
        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.deleteUserByAdmin(45L));
        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        verify(users, never()).delete(any(User.class));
    }

    @Test void preventsSuspendingReadOnlyAdminAccountAsAMember() {
        User admin = member("ROLE_ADMIN_READ_ONLY");
        when(users.findById(45L)).thenReturn(Optional.of(admin));
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.updateAdminUserStatus(45L, "SUSPENDED", "policy violation"));
        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        assertEquals("ACTIVE", admin.getStatus());
    }

    @Test void changesAdminRoleAndRequiresAnotherFullAdminToRemain() {
        User admin = member("ROLE_ADMIN");
        when(users.findById(45L)).thenReturn(Optional.of(admin));
        when(users.countByRole("ROLE_ADMIN")).thenReturn(2L);
        var updated = service.updateAdminRole(45L, "ROLE_ADMIN_READ_ONLY", "least privilege");
        assertEquals("ROLE_ADMIN_READ_ONLY", updated.getRole());
        assertEquals("ROLE_ADMIN_READ_ONLY", admin.getRole());
    }

    @Test void refusesDemotingTheLastFullAdmin() {
        User admin = member("ROLE_ADMIN");
        when(users.findById(45L)).thenReturn(Optional.of(admin));
        when(users.countByRole("ROLE_ADMIN")).thenReturn(1L);
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.updateAdminRole(45L, "ROLE_ADMIN_READ_ONLY", "least privilege"));
        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        assertEquals("ROLE_ADMIN", admin.getRole());
    }

    @Test void reportsConflictWhenMemberIsReferencedByOtherData() {
        User member = member("ROLE_USER");
        when(users.findById(45L)).thenReturn(Optional.of(member));
        doThrow(new DataIntegrityViolationException("referenced")).when(users).flush();
        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.deleteUserByAdmin(45L));
        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
    }
}
