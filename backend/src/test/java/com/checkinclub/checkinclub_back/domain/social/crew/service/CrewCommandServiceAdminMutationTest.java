package com.checkinclub.checkinclub_back.domain.social.crew.service;

import com.checkinclub.checkinclub_back.domain.personal.activityLog.service.ActivityLogService;
import com.checkinclub.checkinclub_back.domain.personal.goal.service.GoalService;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.repository.CrewMemberRepository;
import com.checkinclub.checkinclub_back.domain.social.crew.entity.Crew;
import com.checkinclub.checkinclub_back.domain.social.crew.enums.CrewType;
import com.checkinclub.checkinclub_back.domain.social.crew.repository.CrewRepository;
import com.checkinclub.checkinclub_back.domain.social.crewInvite.repository.CrewInviteRepository;
import com.checkinclub.checkinclub_back.domain.social.crewNotice.repository.CrewNoticeRepository;
import com.checkinclub.checkinclub_back.domain.social.feed.repository.FeedRepository;
import com.checkinclub.checkinclub_back.domain.social.ranking.repository.RankingRepository;
import com.checkinclub.checkinclub_back.infra.image.UnsplashImageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CrewCommandServiceAdminMutationTest {
    @Mock CrewRepository crews;
    @Mock CrewMemberRepository members;
    @Mock CrewInviteRepository invites;
    @Mock FeedRepository feeds;
    @Mock RankingRepository rankings;
    @Mock UserRepository users;
    @Mock ActivityLogService activities;
    @Mock GoalService goals;
    @Mock UnsplashImageService images;
    @Mock CrewNoticeRepository notices;
    @Mock NotificationCommandService notifications;
    @InjectMocks CrewCommandService service;

    @Test void removesCrewDependenciesBeforeDeletingTheCrew() {
        User owner = User.builder().id(9L).username("test-owner").email("owner@example.local")
                .nickname("Test Owner").role("ROLE_USER").status("ACTIVE").build();
        Crew crew = Crew.builder().id(82L).creator(owner).crewType(CrewType.SQUAD).name("test-crew").build();
        when(crews.findById(82L)).thenReturn(Optional.of(crew));

        service.deleteCrewByAdmin(82L);

        InOrder order = inOrder(feeds, rankings, notices, invites, members, crews);
        order.verify(feeds).detachCrewByCrewId(82L);
        order.verify(rankings).deleteByCrewId(82L);
        order.verify(notices).deleteByCrewId(82L);
        order.verify(invites).deleteByCrewId(82L);
        order.verify(members).deleteByWorkspaceId(82L);
        order.verify(crews).delete(crew);
    }
}
