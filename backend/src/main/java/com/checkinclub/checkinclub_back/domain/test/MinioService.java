package com.checkinclub.checkinclub_back.domain.test;

import com.checkinclub.checkinclub_back.domain.personal.checkin.service.CheckInFileService;
import io.minio.BucketExistsArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.SetBucketPolicyArgs;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class MinioService {

    private final MinioClient minioClient;
    private final CheckInFileService localFiles;

    @Value("${minio.bucket}")
    private String bucketName;

    @Value("${minio.public-endpoint:${minio.endpoint}}")
    private String publicEndpoint;

    @Value("${file.storage:minio}")
    private String storage;

    @PostConstruct
    public void init() {
        if ("local".equalsIgnoreCase(storage)) return;
        try {
            boolean exists = minioClient.bucketExists(
                    BucketExistsArgs.builder().bucket(bucketName).build());
            if (!exists) {
                minioClient.makeBucket(MakeBucketArgs.builder().bucket(bucketName).build());
                log.info("MinIO 버킷 생성: {}", bucketName);
            }
            String policy = "{\"Version\":\"2012-10-17\",\"Statement\":[{"
                    + "\"Effect\":\"Allow\",\"Principal\":\"*\","
                    + "\"Action\":[\"s3:GetObject\"],"
                    + "\"Resource\":[\"arn:aws:s3:::" + bucketName + "/*\"]}]}";
            minioClient.setBucketPolicy(
                    SetBucketPolicyArgs.builder().bucket(bucketName).config(policy).build());
            log.info("MinIO 버킷 공개(read) 정책 적용 완료: {}", bucketName);
        } catch (Exception e) {
            log.warn("MinIO 버킷 초기화 실패(무시하고 계속): {}", e.getMessage());
        }
    }

    /** 허용하는 이미지 확장자와 저장할 Content-Type */
    public static final java.util.Map<String, String> IMAGE_TYPES = java.util.Map.of(
            "jpg", "image/jpeg",
            "jpeg", "image/jpeg",
            "png", "image/png",
            "webp", "image/webp",
            "gif", "image/gif",
            "heic", "image/heic"
    );

    private static String imageExtension(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "업로드할 파일이 없습니다.");
        }
        String original = file.getOriginalFilename();
        String ext = original != null && original.contains(".")
                ? original.substring(original.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT)
                : "";
        String contentType = file.getContentType();
        if (!IMAGE_TYPES.containsKey(ext) || contentType == null || !contentType.startsWith("image/")
                || contentType.contains("svg")) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "이미지 파일(jpg, png, webp, gif, heic)만 올릴 수 있습니다.");
        }
        return ext;
    }

    /** 이미지 프록시(/images/**)에서 쓰는 다운로드. 파일 이름은 호출하는 쪽에서 검증한다. */
    public java.io.InputStream download(String objectName) throws Exception {
        return minioClient.getObject(io.minio.GetObjectArgs.builder().bucket(bucketName).object(objectName).build());
    }

    public String bucketName() {
        return bucketName;
    }

    public String uploadFile(MultipartFile file) {
        if ("local".equalsIgnoreCase(storage)) {
            return localFiles.uploadCheckInImage(file).getImageUrl();
        }
        // 이미지 파일만 받는다. (HTML·SVG 같은 파일을 올려 브라우저에서 실행되는 것을 막음)
        String ext = imageExtension(file);
        try {
            String fileName = UUID.randomUUID() + "." + ext;

            minioClient.putObject(
                    PutObjectArgs.builder()
                            .bucket(bucketName)
                            .object(fileName)
                            .stream(file.getInputStream(), file.getSize(), -1)
                            .contentType(IMAGE_TYPES.get(ext))
                            .build()
            );

            String base = publicEndpoint.endsWith("/")
                    ? publicEndpoint.substring(0, publicEndpoint.length() - 1)
                    : publicEndpoint;
            return base + "/" + bucketName + "/" + fileName;
        } catch (Exception e) {
            log.error("MinIO 업로드 실패 [{}]: {}", e.getClass().getSimpleName(), e.getMessage(), e);
            throw new RuntimeException("파일 업로드 실패: " + e.getMessage(), e);
        }
    }
}
