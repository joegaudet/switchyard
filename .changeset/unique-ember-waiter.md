---
"@switchyard-ts/ember": patch
---

Give each loaded adapter copy a unique timer waiter name so multiple copies do not collide in the shared test-waiter registry.
