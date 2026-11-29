package com.lostfound.lostfound_backend;

import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class MatchService {

    private static final int MIN_SCORE = 40;
    private static final int MAX_RESULTS = 5;
    private static final Set<String> STOP_WORDS = Set.of(
            "a", "an", "the", "of", "and", "or", "in", "on", "at", "with",
            "my", "is", "for", "to", "it", "this", "that", "lost", "found");

    private final ItemRepository items;

    public record Match(Item item, int score, List<String> reasons) {}

    public List<Match> findMatches(Item source) {
        if (!"OPEN".equals(source.getStatus())) {
            return List.of();
        }
        String wanted = "LOST".equals(source.getType()) ? "FOUND" : "LOST";

        return items.findByType(wanted).stream()
                .filter(c -> "OPEN".equals(c.getStatus()))
                .filter(c -> !sameOwner(source, c))
                .map(c -> score(source, c))
                .filter(m -> m.score() >= MIN_SCORE)
                .sorted(Comparator.comparingInt(Match::score).reversed())
                .limit(MAX_RESULTS)
                .toList();
    }

    private Match score(Item a, Item b) {
        int score = 0;
        List<String> reasons = new ArrayList<>();

        if (same(a.getCategory(), b.getCategory())) {
            score += 20;
            reasons.add("Same category");
        }
        if (same(a.getColor(), b.getColor())) {
            score += 15;
            reasons.add("Same color");
        }
        if (same(a.getBrand(), b.getBrand())) {
            score += 15;
            reasons.add("Same brand");
        }

        if (same(a.getLocation(), b.getLocation())) {
            score += 10;
            reasons.add("Same location");
        } else if (overlap(tokens(a.getLocation()), tokens(b.getLocation())) > 0) {
            score += 5;
            reasons.add("Nearby location");
        }

        double similarity = overlap(
                tokens(a.getTitle() + " " + a.getDescription()),
                tokens(b.getTitle() + " " + b.getDescription()));
        int textPoints = (int) Math.round(similarity * 30);
        if (textPoints >= 9) {
            reasons.add("Similar description");
        }
        score += textPoints;

        if (a.getEventTime() != null && b.getEventTime() != null) {
            long days = Math.abs(ChronoUnit.DAYS.between(a.getEventTime(), b.getEventTime()));
            if (days <= 1) {
                score += 10;
                reasons.add("Reported around the same time");
            } else if (days <= 3) {
                score += 7;
                reasons.add("Reported around the same time");
            } else if (days <= 7) {
                score += 4;
            }
        }

        return new Match(ItemMasker.publicView(b), Math.min(score, 100), reasons);
    }

    private boolean sameOwner(Item a, Item b) {
        return a.getReporterId() != null
                && b.getReporterId() != null
                && a.getReporterId().equals(b.getReporterId());
    }

    private boolean same(String x, String y) {
        return x != null && y != null
                && !x.isBlank() && !y.isBlank()
                && x.trim().equalsIgnoreCase(y.trim());
    }

    private Set<String> tokens(String text) {
        if (text == null) {
            return Set.of();
        }
        return Arrays.stream(text.toLowerCase().split("[^\\p{L}\\p{N}]+"))
                .filter(t -> t.length() > 1 && !STOP_WORDS.contains(t))
                .collect(Collectors.toSet());
    }

    // Overlap coefficient: shared words / size of the smaller set (0 to 1)
    private double overlap(Set<String> x, Set<String> y) {
        if (x.isEmpty() || y.isEmpty()) {
            return 0;
        }
        long shared = x.stream().filter(y::contains).count();
        return (double) shared / Math.min(x.size(), y.size());
    }
}