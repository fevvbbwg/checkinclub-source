package com.checkinclub.checkinclub_back.domain.social.feedReaction.repository;

import com.checkinclub.checkinclub_back.domain.social.feedReaction.entity.FeedReaction;
import com.checkinclub.checkinclub_back.domain.social.feedReaction.enums.ReactionType;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FeedReactionRepository extends JpaRepository<FeedReaction, Long> {
    boolean existsByFeedIdAndUserIdAndReactionType(Long feedId, Long userId, ReactionType type);
    void deleteByFeedIdAndUserIdAndReactionType(Long feedId, Long userId, ReactionType type);
}