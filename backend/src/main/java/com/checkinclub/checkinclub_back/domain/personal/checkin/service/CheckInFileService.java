package com.checkinclub.checkinclub_back.domain.personal.checkin.service;

import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.FileUploadResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
@Slf4j
public class CheckInFileService {

    @Value("${file.upload-dir}")
    private String uploadDir;

    @Value("${file.access-url-prefix}")
    private String accessUrlPrefix;

    @Transactional
    public FileUploadResponse uploadCheckInImage(MultipartFile file) {
        validateImage(file);

        try {
            Path uploadPath = Paths.get(uploadDir).toAbsolutePath().normalize();
            Files.createDirectories(uploadPath);

            String originalFilename = StringUtils.cleanPath(file.getOriginalFilename());
            String extension = extractExtension(originalFilename);
            if (!java.util.Set.of("jpg", "jpeg", "png", "webp", "gif").contains(extension)) {
                throw new IllegalArgumentException("지원하지 않는 이미지 형식입니다.");
            }
            String storedFilename = UUID.randomUUID() + "." + extension;

            Path targetPath = uploadPath.resolve(storedFilename);
            file.transferTo(targetPath.toFile());

            String imageUrl = (accessUrlPrefix.endsWith("/")
                    ? accessUrlPrefix : accessUrlPrefix + "/") + storedFilename;

            log.info("체크인 이미지 업로드 완료: {}", imageUrl);

            return FileUploadResponse.builder()
                    .imageUrl(imageUrl)
                    .originalFilename(originalFilename)
                    .storedFilename(storedFilename)
                    .size(file.getSize())
                    .build();

        } catch (IOException e) {
            log.error("체크인 이미지 업로드 실패", e);
            throw new RuntimeException("이미지 업로드에 실패했어요.");
        }
    }

    private void validateImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new RuntimeException("업로드할 이미지가 없어요.");
        }

        String contentType = file.getContentType();
        if (contentType == null || !contentType.startsWith("image/")) {
            throw new RuntimeException("이미지 파일만 업로드할 수 있어요.");
        }

        long maxSize = 10 * 1024 * 1024; // 10MB
        if (file.getSize() > maxSize) {
            throw new RuntimeException("이미지 크기는 10MB 이하만 가능해요.");
        }
    }

    private String extractExtension(String filename) {
        if (filename == null || !filename.contains(".")) {
            return "";
        }
        return filename.substring(filename.lastIndexOf('.') + 1).toLowerCase();
    }
}