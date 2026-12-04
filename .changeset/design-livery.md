---
'@switchyard-ts/cli': minor
'@switchyard-ts/skills': patch
---

`switchyard design build` uses the skillsaw livery of the repo, when there is one: the project name, the logo, the accent colours and the fonts of `livery` in `.skillsaw/config.json`. The page still has no outside requests, so `fontsUrl` has no effect. A livery with a bad colour, a bad font list or a logo outside the repo stops the build with the key that is wrong. With no livery, the page has the Switchyard look.
