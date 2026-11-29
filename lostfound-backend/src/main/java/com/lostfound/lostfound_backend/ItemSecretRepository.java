package com.lostfound.lostfound_backend;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ItemSecretRepository extends JpaRepository<ItemSecret, Long> {
}