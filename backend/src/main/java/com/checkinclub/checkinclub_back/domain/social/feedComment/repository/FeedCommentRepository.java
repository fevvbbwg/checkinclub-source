package com.checkinclub.checkinclub_back.domain.social.feedComment.repository;

import com.checkinclub.checkinclub_back.domain.social.feedComment.entity.FeedComment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface FeedCommentRepository extends JpaRepository<FeedComment, Long> {
    List<FeedComment> findByFeedIdAndParentCommentIsNull(Long feedId);
}