package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.adminconsole.entity.AdminConsoleRecord;
import com.checkinclub.checkinclub_back.domain.adminconsole.repository.AdminConsoleRecordRepository;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminConsoleRecordService;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminRecordRealtimeService;
import com.checkinclub.checkinclub_back.domain.personal.user.service.UserService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.ArgumentCaptor;

@ExtendWith(MockitoExtension.class)
class AdminConsoleRecordControllerTest {
    @Mock
    private AdminConsoleRecordService service;
    @Mock
    private AdminConsoleRecordRepository records;
    @Mock
    private UserService users;
    @Mock
    private AdminRecordRealtimeService realtime;

    @InjectMocks
    private AdminConsoleRecordController controller;

    @Test
    void listCapsRequestedPageSizeAndSortsByNewestFirst() {
        when(service.list(eq("REPORT"), isNull(), isNull(), any(Pageable.class)))
                .thenReturn(Page.empty());

        var response = controller.list("REPORT", null, null, 2, 500);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        ArgumentCaptor<Pageable> pageableCaptor = ArgumentCaptor.forClass(Pageable.class);
        verify(service).list(eq("REPORT"), isNull(), isNull(), pageableCaptor.capture());
        Pageable pageable = pageableCaptor.getValue();
        assertEquals(2, pageable.getPageNumber());
        assertEquals(100, pageable.getPageSize());
        Sort.Order createdAtOrder = pageable.getSort().getOrderFor("createdAt");
        assertNotNull(createdAtOrder);
        assertEquals(Sort.Direction.DESC, createdAtOrder.getDirection());
    }

    @Test
    void listClampsPageSizeToAtLeastOne() {
        when(service.list(eq("REPORT"), isNull(), isNull(), any(Pageable.class)))
                .thenReturn(Page.empty());

        controller.list("REPORT", null, null, 0, 0);

        ArgumentCaptor<Pageable> pageableCaptor = ArgumentCaptor.forClass(Pageable.class);
        verify(service).list(eq("REPORT"), isNull(), isNull(), pageableCaptor.capture());
        assertEquals(1, pageableCaptor.getValue().getPageSize());
    }

    @Test
    void fulfillsOnlyMemberSubmittedDeletionRequests() {
        AdminConsoleRecord request = new AdminConsoleRecord();
        request.setId(25L);
        request.setRecordType("USER_DATA_REQUEST");
        request.setTitle("DELETE 요청 · requested-user");
        request.setStatus("OPEN");
        request.setRelatedId(81L);
        when(records.findById(25L)).thenReturn(Optional.of(request));

        var response = controller.fulfillDeletionRequest(25L, new AdminConsoleRecordController.ActionReason("요청 확인 완료"));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("COMPLETED", request.getStatus());
        verify(users).deleteUserByAdmin(81L);
    }

    @Test
    void refusesDeletionWithoutMatchingMemberRequest() {
        AdminConsoleRecord request = new AdminConsoleRecord();
        request.setId(26L);
        request.setRecordType("USER_DATA_REQUEST");
        request.setTitle("EXPORT 요청 · requested-user");
        request.setRelatedId(81L);
        when(records.findById(26L)).thenReturn(Optional.of(request));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> controller.fulfillDeletionRequest(26L, new AdminConsoleRecordController.ActionReason("요청 확인 완료")));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        verify(users, never()).deleteUserByAdmin(any());
    }

    @Test
    void keepsRequestOpenWhenAccountDeletionFails() {
        AdminConsoleRecord request = new AdminConsoleRecord();
        request.setId(27L);
        request.setRecordType("USER_DATA_REQUEST");
        request.setTitle("DELETE 요청 · requested-user");
        request.setStatus("OPEN");
        request.setRelatedId(82L);
        when(records.findById(27L)).thenReturn(Optional.of(request));
        org.mockito.Mockito.doThrow(new ResponseStatusException(HttpStatus.CONFLICT, "참조 중인 데이터가 있습니다."))
                .when(users).deleteUserByAdmin(82L);

        assertThrows(ResponseStatusException.class, () -> controller.fulfillDeletionRequest(27L, new AdminConsoleRecordController.ActionReason("요청 확인 완료")));

        assertEquals("OPEN", request.getStatus());
    }
}
