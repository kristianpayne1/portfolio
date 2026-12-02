// Marks posts that were deleted before deleted_entries existed, so their
// pages answer "410 Gone" instead of "404 Not Found". Run on the home lab:
//
//   docker compose exec feed node src/mark-deleted.ts <id> [<id> ...]
//
// Ids that still belong to a post are skipped.

import { findEntry, recordDeletion } from "./db.ts";

const ids = process.argv.slice(2);
if (ids.length === 0) {
    console.error("Usage: node src/mark-deleted.ts <id> [<id> ...]");
    process.exit(1);
}

for (const id of ids) {
    if (findEntry(id)) {
        console.log(`Skipped ${id}: the post still exists`);
        continue;
    }
    recordDeletion(id);
    console.log(`Marked ${id} as deleted`);
}
