package com.checkinclub.checkinclub_back.domain.personal.goal.controller;

import com.checkinclub.checkinclub_back.domain.personal.goal.dto.response.AdminGoalResponse;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin/goals")
@RequiredArgsConstructor
public class AdminGoalController {

    private final GoalRepository goalRepository;

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<List<AdminGoalResponse>> getAllGoals() {
        List<AdminGoalResponse> goals = goalRepository.findAll().stream()
                .map(AdminGoalResponse::from)
                .collect(Collectors.toList());
        return ResponseEntity.ok(goals);
    }
}