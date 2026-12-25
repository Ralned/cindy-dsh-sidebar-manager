Open **DSH Plugins** from Cindy's left navigation or global sidebar to browse the public `dsh` plugin catalog, manage local `dsh` engine (`acp`) plugins, and open `dsh web` inside Cindy's right-sidebar browser tab.

- **Market**: Search, filter by category, sort by downloads, stars, or recency, and install plugins into `acp` with one click. Includes one-click setup for missing `pnpm` and `dsh-market`.
- **Installed**: View plugins installed in the `acp` profile, add packages by npm/GitHub/local spec, or remove existing plugins.
- **Web UI preview**: Click **Web UI** in the header to start `dsh web` on `127.0.0.1` and open it via Cindy's built-in sidebar preview so web UI plugins (such as `dsh-context`, `dsh-better-sidebar`, and `dsh-market`) work natively.
- **Settings**: Environment status, `dsh-market` lifecycle controls, `dsh web` port & optional `sync to web profile` toggle, path/source preferences, and global / `acp` `cordis.patch.yml` editing with `.bak` backups.

**Notes**
- Requires `dsh` installed locally (paths, port, and engine profile name can be customized in Settings).
- Preview is restricted to `127.0.0.1` / `localhost`. Catalog reads use `cdn.jsdelivr.net` and `dshmarket.com`.
- Changes apply to newly started `dsh` sessions. Does not read private account directories owned by other Cindy plugins (such as `workbuddy-dsh`).
