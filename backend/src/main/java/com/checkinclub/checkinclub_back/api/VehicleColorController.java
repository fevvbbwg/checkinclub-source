package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.vehicle.VehicleColorService;
import com.checkinclub.checkinclub_back.domain.personal.vehicle.VehicleColorService.VehicleStyle;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/users/vehicle-color")
public class VehicleColorController {

    private final VehicleColorService vehicleColorService;

    /** color 를 비우거나 DEFAULT 로 보내면 레벨의 기본 색으로 돌아간다 */
    public record ColorRequest(String color) {}

    @GetMapping
    public ResponseEntity<ApiResponse<VehicleStyle>> get() {
        return ResponseEntity.ok(ApiResponse.success(vehicleColorService.get(SecurityUtil.getCurrentUserId()), "차량 색이에요."));
    }

    @PutMapping
    public ResponseEntity<ApiResponse<VehicleStyle>> set(@RequestBody ColorRequest request) {
        VehicleStyle style = vehicleColorService.set(SecurityUtil.getCurrentUserId(), request.color());
        return ResponseEntity.ok(ApiResponse.success(style, "차량 색을 바꿨어요."));
    }
}
