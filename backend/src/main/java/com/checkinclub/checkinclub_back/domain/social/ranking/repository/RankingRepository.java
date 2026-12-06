package com.checkinclub.checkinclub_back.domain.social.ranking.repository;

import com.checkinclub.checkinclub_back.domain.social.ranking.entity.Ranking;
import com.checkinclub.checkinclub_back.domain.social.ranking.enums.RankingType;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface RankingRepository extends JpaRepository<Ranking, Long> {
    List<Ranking> findByCrewIdAndRankingType(Long crewId, RankingType type);

    void deleteByCrewId(Long crewId);
}
