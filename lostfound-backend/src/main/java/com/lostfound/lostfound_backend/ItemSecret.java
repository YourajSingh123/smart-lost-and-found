package com.lostfound.lostfound_backend;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "item_secrets")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ItemSecret {
    @Id
    private Long itemId;
    private String question;
    private String answer;
}