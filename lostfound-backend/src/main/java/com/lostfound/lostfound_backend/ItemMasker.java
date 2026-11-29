package com.lostfound.lostfound_backend;

public final class ItemMasker {

    private ItemMasker() {}

    // Public view of a FOUND item: category, color, brand and description are hidden
    // so a false claimer cannot copy them. Always returns a copy, never edits the original.
    public static Item publicView(Item i) {
        if (!"FOUND".equals(i.getType())) {
            return i;
        }
        Item c = new Item();
        c.setId(i.getId());
        c.setType(i.getType());
        c.setTitle(i.getTitle());
        c.setImageUrl(i.getImageUrl());
        c.setLocation(i.getLocation());
        c.setEventTime(i.getEventTime());
        c.setStatus(i.getStatus());
        c.setReporterId(i.getReporterId());
        c.setCategory("");
        c.setColor("");
        c.setBrand("");
        c.setDescription("");
        return c;
    }
}