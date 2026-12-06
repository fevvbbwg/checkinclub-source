package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.adminconsole.entity.AdminConsoleRecord;
import com.checkinclub.checkinclub_back.domain.adminconsole.repository.AdminConsoleRecordRepository;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminRecordRealtimeService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.global.security.CustomUserDetails;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserAdminRequestControllerTest {
    @Mock AdminConsoleRecordRepository records;
    @Mock UserRepository users;
    @Mock AdminRecordRealtimeService realtime;
    @InjectMocks UserAdminRequestController controller;

    @AfterEach void clearSecurityContext() { SecurityContextHolder.clearContext(); }

    @Test void savesUserReportAndPublishesReportAndActivityEvents() {
        User reporter = User.builder().id(22L).username("test-user").email("test@example.local")
                .nickname("Test User").role("ROLE_USER").status("ACTIVE").build();
        when(users.findById(22L)).thenReturn(Optional.of(reporter));
        when(records.save(any(AdminConsoleRecord.class))).thenAnswer(call -> {
            AdminConsoleRecord record = call.getArgument(0);
            record.setId(701L);
            return record;
        });
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                new CustomUserDetails(reporter), "", List.of(new SimpleGrantedAuthority("ROLE_USER"))));

        var response = controller.submitReport(new UserAdminRequestController.ReportInput("checkin", 1048L, " test report "));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        ArgumentCaptor<AdminConsoleRecord> saved = ArgumentCaptor.forClass(AdminConsoleRecord.class);
        verify(records).save(saved.capture());
        assertEquals("REPORT", saved.getValue().getRecordType());
        assertEquals("CHECKIN #1048 신고", saved.getValue().getTitle());
        assertEquals("test-user 신고: test report", saved.getValue().getContent());
        assertEquals("OPEN", saved.getValue().getStatus());
        assertEquals(1048L, saved.getValue().getRelatedId());
        verify(realtime).publishAfterCommit("REPORT", 701L);
        verify(realtime).publishAfterCommit("USER_ACTIVITY", null);
    }

    @Test void rejectsReportWithoutReasonBeforePersistingOrPublishing() {
        assertThrows(IllegalArgumentException.class,
                () -> controller.submitReport(new UserAdminRequestController.ReportInput("CREW", 12L, " ")));
        verifyNoInteractions(records, users, realtime);
    }
}
