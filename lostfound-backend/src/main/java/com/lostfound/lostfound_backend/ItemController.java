package com.lostfound.lostfound_backend;

import java.time.LocalDateTime;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ItemController {

    private final ItemRepository repo;
    private final UserRepository users;
    private final ItemSecretRepository secrets;

    private static String trim(String s) {
        return s == null ? "" : s.trim();
    }

    @PostMapping("/items")
    @Transactional
    public ResponseEntity<?> create(@RequestBody ItemRequest req, Authentication auth) {
        AppUser me = users.findByEmail(auth.getName()).orElse(null);
        if (me == null) {
            return ResponseEntity.status(401).body("User not found");
        }

        String type = trim(req.type()).toUpperCase();
        if (!type.equals("LOST") && !type.equals("FOUND")) {
            return ResponseEntity.badRequest().body("Type must be LOST or FOUND");
        }

        if (trim(req.title()).isEmpty()
                || trim(req.category()).isEmpty()
                || trim(req.color()).isEmpty()
                || trim(req.brand()).isEmpty()
                || trim(req.location()).isEmpty()
                || trim(req.description()).isEmpty()) {
            return ResponseEntity.badRequest().body("Please fill in all fields");
        }
        if (!trim(req.imageUrl()).startsWith("/uploads/")) {
            return ResponseEntity.badRequest().body("Please add a photo of the item");
        }

        boolean found = type.equals("FOUND");
        String question = trim(req.verificationQuestion());
        String answer = trim(req.verificationAnswer());
        if (found && (question.isEmpty() || answer.isEmpty())) {
            return ResponseEntity.badRequest().body(
                    "Add a hidden question and its answer so the real owner can be verified");
        }
        if (question.length() > 300 || answer.length() > 300) {
            return ResponseEntity.badRequest().body("Question and answer must be under 300 characters");
        }

        Item item = new Item();
        item.setType(type);
        item.setTitle(trim(req.title()));
        item.setCategory(trim(req.category()));
        item.setColor(trim(req.color()));
        item.setBrand(trim(req.brand()));
        item.setLocation(trim(req.location()));
        item.setDescription(trim(req.description()));
        item.setImageUrl(trim(req.imageUrl()));
        item.setEventTime(req.eventTime() != null ? req.eventTime() : LocalDateTime.now());
        item.setStatus("OPEN");
        item.setReporterId(me.getId());
        Item saved = repo.save(item);

        if (found) {
            secrets.save(new ItemSecret(saved.getId(), question, answer));
        }
        return ResponseEntity.ok(saved);
    }

    @GetMapping("/items")
    public List<Item> list(@RequestParam(required = false) String type) {
        List<Item> all = (type == null) ? repo.findAll() : repo.findByType(type.toUpperCase());
        return all.stream().map(ItemMasker::publicView).toList();
    }

    @GetMapping("/my/items")
    public ResponseEntity<?> mine(Authentication auth) {
        var me = users.findByEmail(auth.getName());
        if (me.isEmpty()) {
            return ResponseEntity.status(401).body("User not found");
        }
        return ResponseEntity.ok(repo.findByReporterIdOrderByIdDesc(me.get().getId()));
    }
}