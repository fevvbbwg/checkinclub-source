package com.checkinclub.checkinclub_back.global.config;

import com.checkinclub.checkinclub_back.global.security.AuthRateLimitFilter;
import com.checkinclub.checkinclub_back.global.security.JwtAuthenticationFilter;
import com.checkinclub.checkinclub_back.global.security.JwtTokenProvider;
import com.checkinclub.checkinclub_back.global.security.OAuth2SuccessHandler;
import com.checkinclub.checkinclub_back.service.CustomOAuth2UserService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtTokenProvider jwtTokenProvider;
    private final CustomOAuth2UserService customOAuth2UserService;
    private final OAuth2SuccessHandler oauth2SuccessHandler;

    @Value("${cors.allowed-origins:http://localhost:3000,http://localhost:3001,http://localhost:3002,http://127.0.0.1:3002}")
    private List<String> allowedOrigins;

    @Bean
    @Order(2)
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {

        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .exceptionHandling(exception -> exception
                        .authenticationEntryPoint((request, response, authException) -> {
                            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                            response.setContentType("application/json;charset=UTF-8");
                            response.getWriter().write("{\"error\": \"Unauthorized\"}");
                        })
                )
                .sessionManagement(session ->
                        session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(errors -> errors.defaultAuthenticationEntryPointFor(
                        new org.springframework.security.web.authentication.HttpStatusEntryPoint(org.springframework.http.HttpStatus.UNAUTHORIZED),
                        new org.springframework.security.web.util.matcher.AntPathRequestMatcher("/calendar/**")))
                .authorizeHttpRequests(auth -> auth
                        // API 문서: 운영(prod)에서는 springdoc 자체를 끄므로(SWAGGER_ENABLED=false) 이 경로가 존재하지 않는다.
                        .requestMatchers(
                                "/v3/api-docs",
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/swagger-resources/**",
                                "/webjars/**"
                        ).permitAll()
                        // 거부·오류 응답이 /error 로 넘어갈 때 403·400 등이 401로 바뀌지 않게 한다. (응답에 상세 내용은 넣지 않음)
                        .requestMatchers("/error").permitAll()

                        // 관리자: 조회는 읽기 전용 관리자까지, 변경(POST/PUT/PATCH/DELETE)은 ROLE_ADMIN만
                        .requestMatchers(HttpMethod.GET, "/api/admin/**").hasAnyAuthority("ROLE_ADMIN", "ROLE_ADMIN_READ_ONLY")
                        .requestMatchers("/api/admin/**").hasAuthority("ROLE_ADMIN")

                        // 예전 소셜 API(SocialController)는 사용자를 1번으로 고정해 둔 미완성 코드라 쓰기를 막는다.
                        // 관리자 웹이 크루 피드 조회에만 쓰므로 그 조회만 관리자에게 연다.
                        .requestMatchers(HttpMethod.GET, "/api/crew/*/feeds").hasAnyAuthority("ROLE_ADMIN", "ROLE_ADMIN_READ_ONLY")
                        .requestMatchers("/api/crew/**", "/api/feeds", "/api/feeds/**").denyAll()

                        // 로그인 없이 열어 두는 경로는 여기에 있는 것뿐이다. (로그인·가입·계정 찾기·소셜 로그인 콜백)
                        .requestMatchers(HttpMethod.POST,
                                "/api/auth/login", "/api/auth/password-find", "/api/auth/password-verify").permitAll()
                        .requestMatchers("/login/**", "/oauth2/**").permitAll()
                        .requestMatchers("/calendar/oauth/callback").permitAll()
                        .requestMatchers(HttpMethod.POST,
                                "/users/signup", "/users/login", "/users/find-id", "/users/reset-password", "/users/reset-password/code").permitAll()

                        // 이미지는 앱의 <Image>가 토큰 없이 불러오므로 조회만 연다.
                        .requestMatchers(HttpMethod.GET, "/images/**", "/uploads/**").permitAll()

                        // 그 밖의 API(목표·할 일·크루·피드 등)는 모두 로그인 필요. 소유자 확인은 각 서비스에서 한다.
                        .anyRequest().authenticated()
                )
                .oauth2Login(oauth2 -> oauth2
                        .authorizationEndpoint(authorization -> authorization.baseUri("/oauth2/authorization"))
                        .userInfoEndpoint(userInfo -> userInfo.userService(customOAuth2UserService))
                        .successHandler(oauth2SuccessHandler)
                )
                // JwtAuthenticationFilter를 직접 생성하여 중복 필터 등록 방지
                // 로그인·계정 찾기 시도 횟수 제한
                .addFilterBefore(new AuthRateLimitFilter(), UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(new JwtAuthenticationFilter(jwtTokenProvider), UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();

        // 허용 origin 목록은 현재 Spring 프로파일 설정을 사용합니다.
        configuration.setAllowedOriginPatterns(allowedOrigins);
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setExposedHeaders(Arrays.asList("Authorization", "Content-Type"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }
}
