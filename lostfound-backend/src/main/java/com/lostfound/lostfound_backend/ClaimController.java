package com.lostfound.lostfound_backend;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ClaimController {

    private final ClaimRepository claims;
    private final ItemRepository items;
    private final UserRepository users;
    private final ItemSecretRepository secrets;

    public record ClaimRequest(@NotNull Long itemId,
            @Size(max = 50) String category,
            @Size(max = 30) String color,
            @Size(max = 50) String brand,
            @Size(max = 1000) String message,
            @Size(max = 300) String answer) {
    }

    public record QuestionView(String question) {
    }

    // What the claimer sees about their own claim (no score, no real answer)
    public record ClaimView(Long id, Long itemId, String itemTitle, String itemType,
            String claimerName, String claimerEmail,
            String message, String status) {
    }

    // Admin only
    public record AdminClaimView(Long id, Long itemId, String itemTitle,
            String claimerName, String claimerEmail, String status,
            Integer matchScore, String verdict,
            String claimerCategory, String claimerColor,
            String claimerBrand, String claimerDescription,
            String itemCategory, String itemColor,
            String itemBrand, String itemDescription,
            String question, String expectedAnswer,
            String givenAnswer, boolean answerMatches,
            List<String> riskFlags) {
    }

    private static String clean(String s) {
        return s == null ? "" : s.trim();
    }

    private static boolean answersMatch(String expected, String given) {
        String e = TextUtil.normalize(expected);
        return !e.isEmpty() && e.equals(TextUtil.normalize(given));
    }

    // Compares what the claimer wrote with the real details of the found item
    // (0-100).
    // Only fields the finder actually filled in are counted.
    private int computeScore(Item item, Claim c) {
        int earned = 0;
        int possible = 0;

        if (!TextUtil.blank(item.getCategory())) {
            possible += 20;
            if (TextUtil.same(c.getCategory(), item.getCategory()))
                earned += 20;
        }
        if (!TextUtil.blank(item.getColor())) {
            possible += 25;
            if (TextUtil.same(c.getColor(), item.getColor()))
                earned += 25;
        }
        if (!TextUtil.blank(item.getBrand())) {
            possible += 25;
            if (TextUtil.same(c.getBrand(), item.getBrand()))
                earned += 25;
        }

        possible += 30;
        double sim = TextUtil.overlap(
                TextUtil.tokens(c.getMessage()),
                TextUtil.tokens(item.getTitle() + " " + item.getDescription()));
        earned += (int) Math.round(sim * 30);

        return (int) Math.round(earned * 100.0 / possible);
    }

    private String verdict(Integer score, boolean hasQuestion, boolean answerOk) {
        if (score == null) {
            return "PARTIAL";
        }
        if (hasQuestion) {
            if (answerOk && score >= 60)
                return "STRONG";
            if (!answerOk && score < 60)
                return "WEAK";
            return "PARTIAL";
        }
        if (score >= 75)
            return "STRONG";
        if (score < 40)
            return "WEAK";
        return "PARTIAL";
    }

    private ClaimView view(Claim c) {
        Item item = items.findById(c.getItemId()).orElse(null);
        AppUser u = users.findById(c.getClaimerId()).orElse(null);
        return new ClaimView(
                c.getId(), c.getItemId(),
                item != null ? item.getTitle() : "(deleted)",
                item != null ? item.getType() : null,
                u != null ? u.getName() : "(unknown)",
                u != null ? u.getEmail() : null,
                c.getMessage(), c.getStatus());
    }

    private static String span(long minutes) {
        return minutes < 60 ? minutes + " min" : (minutes / 60) + " h";
    }

    private AdminClaimView adminView(Claim c) {
        Item item = items.findById(c.getItemId()).orElse(null);
        AppUser u = users.findById(c.getClaimerId()).orElse(null);
        ItemSecret secret = secrets.findById(c.getItemId()).orElse(null);
        boolean answerOk = secret != null && answersMatch(secret.getAnswer(), c.getAnswer());

        List<String> flags = new ArrayList<>();
        if (u != null && u.getCreatedAt() != null && c.getCreatedAt() != null) {
            long mins = ChronoUnit.MINUTES.between(u.getCreatedAt(), c.getCreatedAt());
            if (mins < 24 * 60) {
                flags.add("New account: created " + span(Math.max(mins, 0)) + " before this claim");
            }
        }
        if (item != null && item.getCreatedAt() != null && c.getCreatedAt() != null) {
            long mins = ChronoUnit.MINUTES.between(item.getCreatedAt(), c.getCreatedAt());
            if (mins < 30) {
                flags.add("Claimed " + Math.max(mins, 0) + " min after the item was reported");
            }
        }

        return new AdminClaimView(
                c.getId(), c.getItemId(),
                item != null ? item.getTitle() : "(deleted)",
                u != null ? u.getName() : "(unknown)",
                u != null ? u.getEmail() : null,
                c.getStatus(),
                c.getMatchScore(),
                verdict(c.getMatchScore(), secret != null, answerOk),
                c.getCategory(), c.getColor(), c.getBrand(), c.getMessage(),
                item != null ? item.getCategory() : null,
                item != null ? item.getColor() : null,
                item != null ? item.getBrand() : null,
                item != null ? item.getDescription() : null,
                secret != null ? secret.getQuestion() : null,
                secret != null ? secret.getAnswer() : null,
                c.getAnswer(),
                answerOk,
                flags);
    }

    // Only the question is shown to a claimer, never the answer
    @GetMapping("/claims/items/{itemId}/question")
    public ResponseEntity<?> question(@PathVariable Long itemId) {
        Item item = items.findById(itemId).orElse(null);
        if (item == null) {
            return ResponseEntity.status(404).body("Item not found");
        }
        if (!"FOUND".equals(item.getType()) || !"OPEN".equals(item.getStatus())) {
            return ResponseEntity.status(409).body("This item cannot be claimed");
        }
        String q = secrets.findById(itemId).map(ItemSecret::getQuestion).orElse(null);
        return ResponseEntity.ok(new QuestionView(q));
    }

    @PostMapping("/claims")
    public ResponseEntity<?> create(@Valid @RequestBody ClaimRequest req, Authentication auth) {
        AppUser me = users.findByEmail(auth.getName()).orElse(null);
        if (me == null) {
            return ResponseEntity.status(401).body("User not found");
        }
        Item item = items.findById(req.itemId()).orElse(null);
        if (item == null) {
            return ResponseEntity.status(404).body("Item not found");
        }
        if (!"FOUND".equals(item.getType())) {
            return ResponseEntity.badRequest().body("Only found items can be claimed");
        }
        if (!"OPEN".equals(item.getStatus())) {
            return ResponseEntity.status(409).body("This item is no longer open for claims");
        }
        if (me.getId().equals(item.getReporterId())) {
            return ResponseEntity.badRequest().body("You cannot claim your own report");
        }
        if (claims.existsByItemIdAndClaimerIdAndStatus(item.getId(), me.getId(), "PENDING")) {
            return ResponseEntity.status(409).body("You already have a pending claim on this item");
        }

        String category = clean(req.category());
        String color = clean(req.color());
        String brand = clean(req.brand());
        String message = clean(req.message());
        String answer = clean(req.answer());

        if (category.isEmpty()) {
            return ResponseEntity.badRequest().body("Please enter the category of your item");
        }
        if (color.isEmpty()) {
            return ResponseEntity.badRequest().body("Please enter the color of your item");
        }
        if (brand.isEmpty()) {
            return ResponseEntity.badRequest().body(
                    "Please enter the brand of your item (write No brand if it has none)");
        }
        if (message.isEmpty()) {
            return ResponseEntity.badRequest().body(
                    "Please describe your item (marks, stickers, contents...)");
        }
        ItemSecret secret = secrets.findById(item.getId()).orElse(null);
        if (secret != null && answer.isEmpty()) {
            return ResponseEntity.badRequest().body("Please answer the verification question");
        }

        Claim c = new Claim();
        c.setItemId(item.getId());
        c.setClaimerId(me.getId());
        c.setCategory(category);
        c.setColor(color);
        c.setBrand(brand);
        c.setMessage(message);
        c.setAnswer(answer.isEmpty() ? null : answer);
        c.setMatchScore(computeScore(item, c));
        return ResponseEntity.ok(view(claims.save(c)));
    }

    @GetMapping("/claims/mine")
    public ResponseEntity<?> mine(Authentication auth) {
        AppUser me = users.findByEmail(auth.getName()).orElse(null);
        if (me == null) {
            return ResponseEntity.status(401).body("User not found");
        }
        List<ClaimView> list = claims.findByClaimerIdOrderByIdDesc(me.getId())
                .stream().map(this::view).toList();
        return ResponseEntity.ok(list);
    }

    // ---------- Admin ----------

    @GetMapping("/admin/claims")
    public List<AdminClaimView> adminList(@RequestParam(defaultValue = "PENDING") String status) {
        return claims.findByStatusOrderByIdDesc(status.toUpperCase())
                .stream().map(this::adminView).toList();
    }

    @PatchMapping("/admin/claims/{id}/approve")
    @Transactional
    public ResponseEntity<?> approve(@PathVariable Long id, Authentication auth) {
        Claim c = claims.findById(id).orElse(null);
        if (c == null) {
            return ResponseEntity.status(404).body("Claim not found");
        }
        if (!"PENDING".equals(c.getStatus())) {
            return ResponseEntity.status(409).body("Claim is already " + c.getStatus());
        }
        AppUser admin = users.findByEmail(auth.getName()).orElse(null);
        if (admin != null && admin.getId().equals(c.getClaimerId())) {
            return ResponseEntity.badRequest().body("You cannot approve your own claim");
        }
        Item item = items.findById(c.getItemId()).orElse(null);
        if (item == null) {
            return ResponseEntity.status(404).body("Item not found");
        }
        c.setStatus("APPROVED");
        claims.save(c);
        item.setStatus("CLAIMED");
        items.save(item);
        for (Claim other : claims.findByItemIdAndStatus(item.getId(), "PENDING")) {
            other.setStatus("REJECTED");
            claims.save(other);
        }
        return ResponseEntity.ok(adminView(c));
    }

    @PatchMapping("/admin/claims/{id}/reject")
    public ResponseEntity<?> reject(@PathVariable Long id) {
        Claim c = claims.findById(id).orElse(null);
        if (c == null) {
            return ResponseEntity.status(404).body("Claim not found");
        }
        if (!"PENDING".equals(c.getStatus())) {
            return ResponseEntity.status(409).body("Claim is already " + c.getStatus());
        }
        c.setStatus("REJECTED");
        return ResponseEntity.ok(adminView(claims.save(c)));
    }

    @PatchMapping("/admin/items/{id}/returned")
    public ResponseEntity<?> returned(@PathVariable Long id) {
        Item item = items.findById(id).orElse(null);
        if (item == null) {
            return ResponseEntity.status(404).body("Item not found");
        }
        if (!"CLAIMED".equals(item.getStatus())) {
            return ResponseEntity.status(409).body("Only claimed items can be marked returned");
        }
        item.setStatus("RETURNED");
        return ResponseEntity.ok(items.save(item));
    }
}