package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.search.SearchResponse;
import com.checkinclub.checkinclub_back.domain.personal.search.SearchService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class SearchController {

    private final SearchService searchService;

    // 내 목표 · 할 일 · 체크인 · 리포트와 크루를 한 번에 찾는다
    @GetMapping("/search")
    public ResponseEntity<ApiResponse<SearchResponse>> search(@RequestParam(defaultValue = "") String q) {
        return ResponseEntity.ok(ApiResponse.success(searchService.search(SecurityUtil.getCurrentUserId(), q), "검색 결과예요."));
    }
}
