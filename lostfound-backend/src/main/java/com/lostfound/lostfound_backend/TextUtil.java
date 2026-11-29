package com.lostfound.lostfound_backend;

import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

public final class TextUtil {

    private TextUtil() {}

    private static final Set<String> STOP_WORDS = Set.of(
            "a", "an", "the", "of", "and", "or", "in", "on", "at", "with",
            "my", "is", "for", "to", "it", "this", "that", "lost", "found");

    public static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    public static boolean same(String x, String y) {
        return !blank(x) && !blank(y) && x.trim().equalsIgnoreCase(y.trim());
    }

    public static String normalize(String s) {
        return s == null ? "" : s.toLowerCase()
                .replaceAll("[^\\p{L}\\p{N}]+", " ").trim().replaceAll("\\s+", " ");
    }

    public static Set<String> tokens(String text) {
        if (text == null) {
            return Set.of();
        }
        return Arrays.stream(text.toLowerCase().split("[^\\p{L}\\p{N}]+"))
                .filter(t -> t.length() > 1 && !STOP_WORDS.contains(t))
                .collect(Collectors.toSet());
    }

    // Shared words / size of the smaller set (0 to 1)
    public static double overlap(Set<String> x, Set<String> y) {
        if (x.isEmpty() || y.isEmpty()) {
            return 0;
        }
        long shared = x.stream().filter(y::contains).count();
        return (double) shared / Math.min(x.size(), y.size());
    }
}