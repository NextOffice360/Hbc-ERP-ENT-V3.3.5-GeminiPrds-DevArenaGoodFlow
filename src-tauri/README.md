# Tauri 2.12 desktop wrapper

The desktop app wraps the same `dist/` bundle. Native capabilities exposed to the web layer through `window.HbcNative`
(see `src/services/native.ts`): USB / network ESC/POS printing, cash-drawer kick, serial-port scanner, file dialogs.

```
cargo install tauri-cli --version "^2"
cargo tauri dev        # uses npm run dev on :5174
cargo tauri build      # bundles msi / nsis / deb / appimage / dmg
```

`Cargo.toml` and `src/main.rs` are generated with `cargo tauri init` on the build machine (Rust toolchain required);
they are intentionally not committed here because this preview environment has no Rust toolchain to verify them.
