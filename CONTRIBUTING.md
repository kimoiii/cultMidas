# Building cultMidas

Needs Node.js 20+.

```sh
cd app
npm ci
npm start          # run it
npm run dist       # build app/out/cultMidas-<version>-portable.exe
```

`web/` is the page itself (`web/build.sh` assembles `web/dist`); `app/` is the Electron shell.
To publish a release: **Actions → Release → Run workflow**. It builds the exe on GitHub, tags `v<version>` from `app/package.json`, and attaches the exe and a zip. Pushing a tag like `v1.3.3` does the same.

