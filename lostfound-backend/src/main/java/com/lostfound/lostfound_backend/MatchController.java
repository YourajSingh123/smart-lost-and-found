package com.lostfound.lostfound_backend;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class MatchController {

    private final MatchService matchService;
    private final ItemRepository items;
    private final UserRepository users;

    @GetMapping("/my/items/{id}/matches")
    public ResponseEntity<?> matches(@PathVariable Long id, Authentication auth) {
        AppUser me = users.findByEmail(auth.getName()).orElse(null);
        if (me == null) {
            return ResponseEntity.status(401).body("User not found");
        }
        Item item = items.findById(id).orElse(null);
        if (item == null || !me.getId().equals(item.getReporterId())) {
            return ResponseEntity.status(404).body("Report not found");
        }
        return ResponseEntity.ok(matchService.findMatches(item));
    }
}