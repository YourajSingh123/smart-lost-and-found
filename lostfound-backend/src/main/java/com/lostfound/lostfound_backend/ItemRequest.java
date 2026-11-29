package com.lostfound.lostfound_backend;

import java.time.LocalDateTime;

public record ItemRequest(
        String type,
        String title,
        String category,
        String color,
        String brand,
        String location,
        String description,
        String imageUrl,
        LocalDateTime eventTime,
        String verificationQuestion,
        String verificationAnswer) {
}