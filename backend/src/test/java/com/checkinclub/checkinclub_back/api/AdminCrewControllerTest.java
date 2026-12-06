package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminActionAuditService;
import com.checkinclub.checkinclub_back.domain.social.crew.service.CrewCommandService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class AdminCrewControllerTest {
    @Mock CrewCommandService crews;
    @Mock AdminActionAuditService audit;
    @InjectMocks AdminCrewController controller;

    @Test void deletesCrewAndRecordsAdminAction() {
        var response = controller.deleteCrewByAdmin(82L);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        verify(crews).deleteCrewByAdmin(82L);
        verify(audit).record("크루 삭제", "CREW", 82L);
    }
}
