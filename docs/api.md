# ViewDock REST API

Create an API key in the admin UI, then call the JSON API with a bearer token. The full schema is in [`openapi/openapi.yaml`](https://github.com/Skila1/ViewDock/blob/main/openapi/openapi.yaml).

## Authentication

1. Open **Admin → API keys** while signed in as an administrator.
2. Create a key with a descriptive name, for example `monitoring`, and the narrowest scope that works: `admin` for full access, or `logs.read` if you only need logs, error reports and the audit trail. For debugging access, `logs.read` with `streams.inspect` is enough; revoke the key afterwards.
3. Copy the `vd_…` secret. It is shown once.
4. Call the API:

```http
Authorization: Bearer vd_YOUR_SECRET
```

Cookie CSRF is not required when a `vd_` key is used.

## Useful routes

| Method | Path | Scope |
|--------|------|--------|
| GET | `/api/v1/system` | none |
| GET | `/healthz` | none |
| GET | `/api/v1/admin/logs?level=error&category=playback&limit=100` | `admin` or `logs.read` |
| GET | `/api/v1/admin/logs/stats` | `admin` or `logs.read` |
| DELETE | `/api/v1/admin/logs?before=2026-10-01T00:00:00Z` or `?all=true` | `settings.manage` |
| GET | `/api/v1/admin/audit?action=api_key.&limit=100` | `admin` or `logs.read` |
| GET | `/api/v1/admin/api-keys` | `admin` |
| GET | `/api/v1/admin/watch-parties` | `admin` or `users.manage` |
| POST | `/api/v1/admin/watch-parties/{id}/members/{member}/kick` | `admin` or `users.manage` |
| DELETE | `/api/v1/admin/watch-parties/{id}` | `admin` or `users.manage` |
| GET | `/api/v1/admin/streams` | `admin` or `streams.inspect` |
| GET | `/api/v1/admin/stats` | `admin` or `streams.inspect` |
| GET | `/readyz` | none |
| PUT | `/api/v1/progress/{kind}/{id}` | signed-in user |
| GET, POST | `/api/v1/guests` | `users.manage`, or household owner (party-only guests) |
| DELETE | `/api/v1/guests/{id}` | issuer or `users.manage` |
| GET, PUT | `/api/v1/admin/config` | `settings.manage` |
| GET | `/api/v1/admin/config/history` | `settings.manage` |
| POST | `/api/v1/admin/config/rollback` | `settings.manage` |
| GET, POST | `/api/v1/admin/nodes` | `admin` |
| DELETE | `/api/v1/admin/nodes/{id}` | `admin` |
| PATCH | `/api/v1/admin/nodes/{id}/drain` | `admin` |
| POST | `/api/v1/admin/nodes/{id}/probe` | `admin` |
| POST | `/api/v1/admin/nodes/{id}/credential` | `admin` |
| GET, POST | `/api/v1/admin/media-sources` | `admin` |
| PATCH, DELETE | `/api/v1/admin/media-sources/{id}` | `admin` |
| POST | `/api/v1/admin/media-sources/test` | `admin` |
| GET | `/api/v1/admin/media-sources/{id}/libraries` | `admin` |
| POST | `/api/v1/admin/media-sources/{id}/sync` | `admin` |
| GET | `/api/v1/admin/media-sources/{id}/events` | `admin` |
| GET | `/api/v1/admin/media-sources/{id}/activity` | `admin` |
| GET, POST | `/api/v1/admin/media-sources/copies/{kind}/{id}` | `admin` |
| GET | `/api/v1/admin/media-sources/download/{kind}/{id}` | `admin` |
| GET | `/api/v1/media-sources/stream/{grant}/Videos/{item}/...` | stream grant from a playback session |
| GET | `/api/v1/desktop` | none (signed-in callers also start packaging) |
| GET | `/api/v1/desktop/windows/{file}` | signed-in user |
| GET | `/api/v1/admin/resilience` | `admin` |
| GET | `/api/v1/admin/resilience/sessions` | `admin` |
| GET | `/api/v1/admin/resilience/reliability` | `admin` |
| GET | `/api/v1/admin/resilience/reliability/rank?candidates=a,b&region=eu&device_class=tv` | `admin` |
| PUT, DELETE | `/api/v1/admin/resilience/reliability/overrides` | `admin` |
| POST | `/api/v1/playback/sessions/{id}/telemetry` | session owner or stream token |
| GET | `/api/v1/playback/sessions/{id}/preview?t=seconds` | session owner or stream token |
| GET, POST | `/api/v1/admin/backups` | `admin` |
| POST | `/api/v1/admin/backups/destination/check` | `admin` |
| GET | `/api/v1/admin/backups/{id}/download` | `admin` |
| POST | `/api/v1/admin/backups/{id}/validate` | `admin` |
| DELETE | `/api/v1/admin/backups/{id}` | `admin` |
| GET | `/api/v1/offline/policy` | signed-in user |
| GET | `/api/v1/offline/speedtest` | signed-in user |
| GET | `/api/v1/content-restriction` | signed-in user |
| PUT, DELETE | `/api/v1/movies/{id}/rating`, `/api/v1/series/{id}/rating` | `libraries.manage` |
| POST | `/api/v1/library-moves/preview`, `/api/v1/library-moves` | `libraries.manage` |
| GET | `/api/v1/library-moves/{id}` | `libraries.manage` |
| GET, POST | `/api/v1/admin/households` | `users.manage` |
| GET, PATCH, DELETE | `/api/v1/admin/households/{id}` | `users.manage` |
| POST | `/api/v1/admin/households/{id}/invites` | `users.manage` |
| PATCH, DELETE | `/api/v1/admin/households/{id}/members/{userID}` | `users.manage` |
| POST | `/api/v1/admin/households/{id}/members/{userID}/move` | `users.manage` |

### Diagnostics and resilience

`GET /api/v1/admin/resilience` returns one section per component (`control`, `database`, `storage`, `coordinator`, `nodes`, `progress`, `flight_recorder`, `failovers`, `reliability`), each with `status` (`ok`, `degraded`, `down`, `unconfigured`), `error`, `checked_at`, `stale` and `data`. Sections are cached for a few seconds and time limited, so the dashboard adds no load during an outage.

`GET /api/v1/playback/sessions/{id}/preview?t=` returns a JPEG of the title at `t` seconds for the seek bar, 180 pixels high, on a ten second grid (`t` is rounded down). A session offers it, as `urls.preview`, only when it plays a file on this server, including the local copy of a media server title; frames are cut from that file the first time they are asked for, HDR mapped to SDR, kept in `cache/previews` and removed after a month without use.

`POST /api/v1/playback/sessions/{id}/telemetry` takes `{"events":[{"type","at","data"}],"correlation_id"}` with at most 50 events and 32 KiB. Accepted types: `source_selected`, `first_frame`, `startup_failed`, `stall`, `stall_end`, `buffer`, `bitrate_change`, `quality_change`, `failover`, `codec_error`, `error`, `drift_correction`, `reconnect`, `recovered`, `seek`. `data` keeps up to 16 scalar values; nested values, sensitive looking keys and URL query strings are dropped. Responses: `202 {"accepted","rejected","dropped"}`, `400`, `413`, `429` with `Retry-After` when the per-session budget (`diagnostics.telemetry_events_per_minute`) is exhausted, `410` when the session is gone. Sessions placed on a worker accept telemetry through the relay. The `X-Request-Id` of each request is recorded, and a playback session created on a worker keeps the controller's request ID.

Reliability overrides take `{"source","mode":"prefer|avoid|exclude","note"}`; node scores use sources named `node:<id>`.

### Content ratings and offline policy

`PUT /api/v1/movies/{id}/rating` takes `{"content_rating":"PG-13"}` or `{"content_rating":"Custom","rating_age":12}`; `DELETE` returns the title to TMDB lookup. `PATCH /api/v1/users/{id}` accepts `content_age_limit` (0 to 21). Titles above a viewer's limit are omitted from lists and return `404` on direct access, playback and watch party creation.

`GET /api/v1/offline/policy` returns `{enabled, max_items, expiry_days, max_item_bytes, default_allowed, libraries, issued_at}` for the caller. Session downloads (`/playback/sessions/{id}/download`) send a strong `ETag` and honour `Range` with `If-Range`, so an interrupted download resumes only when the file is unchanged.

### Media nodes

`POST /api/v1/admin/nodes` creates a node, or updates it when `id` is given. Fields: `name`, `scheme` (`http` or `https`), `host`, `port`, `role` (`media-worker`, `transcode-worker`, `storage-worker`), `region`, `capabilities`, `priority`, `weight`, `capacity`, `enabled`, `draining`. `status`, `latency_ms` and `health` are set only by the health monitor and ignored on input. Invalid or disallowed addresses return `400 invalid_endpoint`.

`POST /api/v1/admin/nodes/{id}/credential` issues a new worker secret, replacing any previous one, and returns `{"id", "secret", "env": "VD_NODE_SECRET"}` once. The secret is stored encrypted and never listed. Node list entries report `has_credential`, `failures`, `last_failure_at` and `last_error`. Every node change is written to the audit log.

### Media sources (Jellyfin)

`POST /api/v1/admin/media-sources` takes `{"name","url","username","password","libraries":[],"enabled"}`, signs in to test the account, and starts the first sync. `libraries` lists Jellyfin library ids to import; empty imports every movie and TV library the account can see. `PATCH` accepts the same fields; changing the URL, username or password signs in again first. `POST .../test` takes `{"url","username","password"}` or `{"id"}` and returns `{"server_name","version","libraries":[{"id","name","collection_type"}]}`. Sources report `status` (`pending`, `syncing`, `ok`, `error`), `last_error`, `last_sync_at`, `item_count` and `syncing`. Passwords and access tokens are stored encrypted, need a server master key (`503 no_master_key` otherwise), and are never returned. Enabled sources resync every 30 minutes; a source in error retries every 15 minutes.

Sources sign in with an account (`"auth_mode":"password"`, the default) or a Jellyfin API key (`"auth_mode":"api_key"` with `api_key` and `remote_user_id`, the Jellyfin user whose libraries and access ViewDock browses with). With an API key, `POST .../test` also returns `users` (`[{"id","name","is_admin"}]`) so a user can be picked; both modes return the signed-in `account`. API keys are never logged out, because that would revoke them. Sources return `auth_mode`, `remote_user_id` and `remote_user_name`, never the key.

`policy` (`{"images","stream","transcode","activity_log","max_streams"}`) limits what ViewDock itself asks the source for. Catalogue reads are always allowed. `images` controls poster downloads, `stream` playback, `transcode` Jellyfin HLS (without it only files browsers can play directly are offered), `activity_log` reading Jellyfin's activity log, and `max_streams` caps concurrent streams (0 means no cap). A viewer's new playback replaces their own stream when keeping it would pass that limit, and a stream the player has not read for 20 seconds no longer counts. Another viewer's active stream still counts. Requests the policy forbids are refused inside ViewDock before anything is sent. Changing the policy or credentials, or disabling the source, ends its active streams. `GET .../events` returns the latest entries of ViewDock's own usage log for the source (`[{"kind","ok","detail","created_at"}]`: sign-ins, syncs, streams, settings changes and refused requests), kept for 30 days. `GET .../activity` returns Jellyfin activity entries for the ViewDock user only (`[{"date","type","name","severity"}]`, without overviews or IP addresses); it returns `409 activity_disabled` when the policy forbids it and `502 activity_denied` when the credential is not a Jellyfin administrator.

Each source owns a read-only library that every signed-in user can read and nobody can download from; it is not listed under `/api/v1/libraries`, and `PATCH` or `DELETE /api/v1/libraries/{id}` on it returns `404`. Movie and series lists show a title once when a local library and a source both have it (same TMDB id, or same title and year), preferring the local copy. `POST /api/v1/playback/sessions` accepts `source` (`local` or a `sources[].id` from a previous session); when the item has other copies the session returns `sources` and the chosen `source`. Remote sessions stream through `/api/v1/media-sources/stream/{grant}/...`, a proxy limited to GET requests for the granted item. It adds the Jellyfin token on the server, and the grant ends with the session. What ViewDock asks Jellyfin for depends on the device. The player reports in `client.codecs` which video codecs it decodes (`h264`, `hevc`, `av1`), each with `max_height`, `hardware` and `ten_bit`, measured with MediaCapabilities; 2160 is reported only with a hardware decoder. When the device decodes the source video (codec, bit depth, dynamic range and size; Dolby Vision without an HDR10, HLG or SDR base layer does not qualify), Jellyfin sends the original video and only converts the audio: MP4 files with H.264 and AAC or MP3 are streamed as they are with range requests, other H.264 sources through HLS in MPEG-TS segments, and HEVC and AV1 through HLS in fragmented MP4 segments. Otherwise Jellyfin re-encodes to H.264, at most 1080p and 20 Mbps for `auto`. Remote sessions return `remote_video` (`{"codec","copy"}`): the codec the player receives and whether it is the original video. A player that cannot decode the original after all asks again with only H.264. Remote sessions return `qualities`: `auto` is described above, and `1080`, `720` and `480` are offered below the source height when the policy allows transcoding; passing one as `quality` makes Jellyfin transcode to that size. `503 source_unavailable` means playback could not start, and the message says why: the Jellyfin server could not be reached, it refused the request, streaming or transcoding is turned off, or the stream limit is already in use.

When a session is placed on a worker, its `urls` point at `/mesh/{node}/...` on the same origin, the session carries `stoken` and `node` (`id`, `name`, `region`), and `urls.session` is the session's control path. Relayed requests are authorized only by `stoken`; cookies and authorization headers are not forwarded. A relayed request for a node that is down returns `410 NODE_UNAVAILABLE`. `POST /api/v1/playback/sessions` returns `503 no_worker_available` when no worker can take the session.

### Runtime configuration

`GET /api/v1/admin/config` returns `version` and `settings`. Each setting has `key`, `label`, `category`, `kind` (`string`, `url`, `int`, `bool`, `secret`, `enum`), `value`, `default`, `source` (`database`, `environment` or `default`) and `restart`. Secret values are never returned; secrets report only `set`.

`PUT /api/v1/admin/config` takes `{"version": N, "values": {"key": "value"}, "note": "..."}`. A `null` value removes the stored override so the environment or default applies again. The write is rejected with `409 version_conflict` if `version` is not the current version, and with `400 invalid_setting` (including `key`) if a value fails validation; nothing is saved in either case. Changes apply to running services immediately and to other processes sharing the database within about 5 seconds.

`GET /api/v1/admin/config/history` lists changes by version with the actor and note; secret values are masked. `POST /api/v1/admin/config/rollback` takes `{"target_version": N, "version": current}` and restores the values in effect at `target_version` as a new version.

Secrets are encrypted at rest with AES-256-GCM (see `VD_MASTER_KEY` in [environment.md](environment.md)). Saving a secret without a master key returns `503 no_master_key`.

Movie and series listings include `genres` (from TMDB or Jellyfin), `anime` (an Anime genre, or a library or Jellyfin library named anime) and `added_at`. `GET /api/v1/browse/signals` returns `{"views","watched","finished","liked","disliked","not_interested","watchlist","recommended"}` for the signed-in user, keyed `movie:<id>` or `series:<id>` and limited to titles the user can see: `views` counts distinct viewers per title, `watched` lists titles the user has started, `finished` titles watched to the end (a series when every episode is), `liked`, `disliked` and `not_interested` the user's reactions, `watchlist` My List, and `recommended` ranks up to 30 titles the user has neither watched, disliked nor marked not interested by their genres' weight (watched 1, liked 3, disliked -3), then by views. Jellyfin titles are included in `GET /api/v1/search`.

### Profile lists and preferences

Everything here belongs to the signed-in user (profile); guests get `403`.

- `PUT /api/v1/titles/{kind}/{id}/watched` with `{"watched":bool}` marks a movie, an episode or every episode of a series (`kind` `movie`, `episode` or `series`) as finished, or removes its progress.
- `PUT /api/v1/titles/{kind}/{id}/reaction` with `{"reaction":"like"|"dislike"|"not_interested"|""}` (movies and series). Not interested hides a title from recommendations without counting against its genres.
- `PUT /api/v1/titles/{kind}/{id}/continue` with `{"dismissed":bool}` hides a movie or episode from Continue Watching without marking it watched; playing it again shows it again.
- `PUT /api/v1/titles/{kind}/{id}/tracks` with `{"audio_index","subtitle_index"}` remembers the tracks picked for a movie, or for a whole series when given an episode (`subtitle_index` -1 is off). New sessions use them when the player does not choose; otherwise the preferred languages pick the tracks.
- `GET /api/v1/me/watchlist`, `PUT` and `DELETE /api/v1/me/watchlist/{kind}/{id}`: My List.
- `GET` and `POST /api/v1/me/playlists` (`{"name"}`), `PATCH` and `DELETE /api/v1/me/playlists/{id}`, `POST /api/v1/me/playlists/{id}/items` (`{"kind","id"}`) and `DELETE /api/v1/me/playlists/{id}/items/{kind}/{itemID}`: playlists owned by the profile, separate from the server's collections.
- `GET /api/v1/me/history?before=` lists watch history newest first, 100 at a time, with `title`, `watched_at`, `position_ms`, `duration_ms` and `completed`; `DELETE /api/v1/me/history/{id}` removes one entry and `DELETE /api/v1/me/history` clears it.

`GET` and `PUT /api/v1/me/preferences` also carry `playback_rate`, `quality` (`auto`, `1080`, `720`, `480`), `upnext_seconds` (0 to 60, 0 waits for a click), `source_pref` (`""` for the local file first, `remote` for a media server first) and `home_rows` (home row ids in order, empty for the default). `PUT` merges the fields sent. Continue Watching keeps one entry per show, and a title counts as finished at `playback.complete_percent` (default 92) or with `playback.complete_remaining_seconds` (default 180) left, for titles over ten times that long.

`POST /api/v1/movies/{id}/refresh` and `/api/v1/series/{id}/refresh` (`libraries.manage`) fetch a title's metadata again: from its media server when it came from one, otherwise from TMDB. `POST /api/v1/playback/sessions/{id}/keepalive` keeps a session that is not playing from expiring without recording progress. Session progress (`PUT .../progress`) may carry `stats` (`paused`, `buffer_ahead_ms`, `cache_ahead_ms`, `cache_behind_ms`, `cache_bytes`, `cache_hit_rate`, `throughput_bps`, `dropped_frames`), shown with the session under `GET /api/v1/admin/streams` alongside `username`, `item_title`, `source`, `video_codec`, `video_copy`, `bitrate_bps` and `position_ms`.

`GET /api/v1/playback/continue` returns up to 20 in-progress items with their `title` and `poster_url`. Items whose title no longer exists, or that the user cannot see (library access or household rating limits), are left out.

`PUT /api/v1/progress/{kind}/{id}` takes `position_ms`, `duration_ms` and optional `force`. It returns `409 progress_conflict` when the server holds newer progress that differs by more than 30 seconds, unless `force` is true.

`POST /api/v1/guests` takes `expires_in_hours` (1 to the `guests.max_hours` setting, default 720), `max_sessions` (0 to 10, default 2), `party_only`, `library_ids`, and optional `username` and `display_name`. The generated password is returned once. Guests have no role; party-only guests can stream only titles of a watch party they joined.

### Watch parties

`POST /api/v1/watch-together/rooms` (`item_kind`, `item_id`) returns `room_id` and `invite_code`. `GET /api/v1/watch-together/invites/{code}` returns `needs_auth`, `needs_share` and, for a signed-in user or share guest, `room_id`, `item_kind` and `item_id`. `POST /api/v1/watch-together/join` takes `invite_code` (or `code`). `POST /api/v1/watch-together/rooms/{id}/ticket` returns a single-use `ticket`, the caller's `member_id` and `ws_url`, a same-origin WebSocket path valid for two minutes.

The coordinator keeps an authoritative timeline anchored to the server clock. Every `state` message carries `position_ms` as of `server_ms`; clients estimate their clock offset with `{"type":"ping","t0":<client ms>}` (answered by `pong` with `t0` and `server_ms`) and project the timeline from that. Clients report `{"type":"position","position_ms","playing","buffering","at_server_ms"}` about once a second. The coordinator answers the sender only with `{"type":"sync","action","rate","target_ms","server_ms","drift_ms"}`:

- drift within 250 ms: `ok` (rate 1);
- above 250 ms and up to the hard threshold (`sync.hard_drift_ms`, default 1000): `rate`, a playback speed between 0.95 and 1.05, held until drift falls below 120 ms so it does not oscillate;
- beyond the hard threshold: `seek` to `target_ms`, at most once every 3 seconds per member.

Buffering, paused, disconnected, unready and silent (no report for 3 s) members are neither corrected nor counted. When at least three counted members are present and two thirds of them agree with each other but are more than 250 ms off the timeline in the same direction for 3 seconds, the timeline moves to their median and a `state` with `reason: "majority"` is broadcast; the rest are then corrected individually. Host `play`, `pause` and `seek` messages (also allowed for everyone when the host sends `{"type":"settings","shared_control":true}`) take effect immediately and suspend majority alignment for 5 seconds. Other members' control messages are answered with the unchanged state. `presence` messages every 2 seconds list members with `drift_ms`, `buffering`, `eligible` and `connected`, plus `sync` counters (`reports`, `rate_corrections`, `seeks`, `realigns`). Chat messages are trimmed to 500 characters and the last 100 are kept. Rooms, queues, members and the last timeline are stored in the database and restored after a restart; rooms empty for two hours are deleted.

The host picks who sees the party panel with `{"type":"settings","panel":"everyone"|"host"|"hidden"}`; `state` messages carry `panel`. Anyone the panel is shown to can close it for themselves, and the host can always reopen it from the player controls.

`{"type":"volume","volume_pct":150}` sets the party volume, a change from -500 to 500 percent in steps of 50 (other values are rounded and clamped) that every member's player applies: +100 doubles the loudness, -100 halves it. The host may always send it, and everyone may while shared control is on; `state` messages carry `volume_pct`, and a change is broadcast with `reason: "volume"`.

A party keeps a queue of titles. The host adds one with `POST /api/v1/watch-together/rooms/{id}/queue` (`{"item_kind","item_id"}`; a title already queued is not added twice, at most 50), removes or moves one with `POST .../queue/edit` (`{"item_kind","item_id","remove":true}` or `{..., "to": 0}`), and switches the whole party to any title with `POST .../title` (`{"item_kind","item_id"}`; it starts from the beginning, and leaves the queue if it was queued). `POST .../next` with `{"from_item_kind","from_item_id"}` moves the party on to the first queued title, or with nothing queued to the `item_kind`/`item_id` given (the next episode; `409 party_queue_empty` without one). The host may always skip, and everyone may while shared control is on; a request naming a title the party already left returns the current state unchanged, so players that reach the end together skip once. `state` messages carry `title` and `queue`, and changes are broadcast with `reason` `title`, `next` or `queue`. The server pings each party socket every 15 seconds and the browser's answer keeps the member in the party, so viewers who leave the player to browse stay members until they leave. A share-link guest stays in the party when it moves to another title but can only play the shared title.

`GET /api/v1/admin/watch-parties` (`admin` or `users.manage`) lists every room, including Discord Activity rooms (`discord_channel_id`), with `title`, `panel`, `shared_control`, the number of `banned` members and each member's `id`, `kind`, `display_name`, `host`, `owner`, `connected`, `ready`, `buffering`, `drift_ms` and `last_seen`. `POST .../{id}/members/{member}/kick` with `{"ban":false}` removes a member (they may rejoin); with `{"ban":true}` they cannot rejoin that room. `DELETE .../{id}` ends the room for everyone. Removed clients receive `{"type":"kicked","code":"removed_by_admin"}` or `"party_ended"` and stop reconnecting. All three actions are audited. `GET /api/v1/admin/logs?actor={user id}` narrows the operational log to one user's client logs.

### Discord Activity

These routes serve the web app inside the [Discord Activity](discord.md#discord-activity). `GET /api/v1/auth/discord/activity` needs no sign-in and returns `{"enabled": false}` or `{"enabled": true, "client_id", "scopes"}`. `POST /api/v1/auth/discord/activity` takes `{"code"}` from the Embedded App SDK `authorize` command, signs in with the same rules as Discord sign-in and returns `{"access_token", "user"}`; it is limited to 10 requests a minute and returns `503 disabled` when the Activity is off, `401 token_exchange` when Discord rejects the code and `403 not_linked` or `403 denied` when the account may not sign in.

`POST /api/v1/discord/activity/room` (signed-in user) takes `instance_id` and, to start a party, `item_kind` (`movie` or `episode`) and `item_id`. ViewDock asks Discord for the Activity instance and answers only when the caller's linked Discord account is in it. It returns `{"room": {"room_id", "invite_code", "title", "created"}}` for the channel's party, or `{"room": null, "can_create"}` when there is none yet. Both also carry `host` (`{"name", "you"}`, or null): the first caller in the channel hosts, an administrator who calls later takes over (and, when a party is running, becomes its owner and host), and only the host gets `can_create` and may start the party. Errors include `404 instance_not_found`, `403 not_in_activity`, `403 not_linked`, `403 party_only`, `403 not_host` and `503` when the Activity, parties or the shared bot are unavailable.

Requests carrying `X-ViewDock-Embed: discord-activity` receive session and CSRF cookies with `SameSite=None; Secure; Partitioned`. The header changes cookie attributes only. While the Activity is on, pages send `Content-Security-Policy: frame-ancestors` allowing Discord instead of `X-Frame-Options: DENY`.

### Outages

While the database is unreachable, API routes answer `503` with code `database_unavailable` and a `Retry-After` header rather than signing users out or reporting setup as incomplete. `/healthz` stays `200`; `/readyz` returns `503` and includes `database_health` (`available`, `since`, `trips`). Sign-in returns `429 session_limit` when a temporary account is at its session limit.

Example:

```bash
curl -s -H "Authorization: Bearer vd_YOUR_SECRET" \
  "https://viewdock.example.com/api/v1/admin/logs?category=playback&limit=50"
```

Operational logs are kept until an administrator deletes them, under **Admin → Logs** or with `DELETE /api/v1/admin/logs`: `?before=<RFC 3339 time>` deletes the entries written before that time, `?all=true` deletes every entry, and the response is `{"deleted": n}`. Each delete is recorded in the audit log as `logs.prune`. `GET /api/v1/admin/logs/stats` returns `rows`, `bytes` (the text stored), `oldest`, `newest` and `retention_days`. Setting `logs.retention_days` above 0 deletes older entries automatically instead. Tokens, `stoken` query values, media source stream grants, and secrets are redacted before storage.

### Error reports and audit trail

When the player fails to start or stops during playback, it shows the error with a **Details** dropdown and a copy button, and sends the same report to `POST /api/v1/error-reports`. Reports are stored as operational logs with level `error` and category `client_error`; the log entry `id` is the report ID the viewer sees. The body is `{"message", "code", "stage", "context", "trace"}`: `context` keeps at most 24 scalar values and `trace` is capped at 24 KiB. The endpoint is rate limited per client.

`GET /api/v1/admin/audit` lists administrative and security actions newest first, with `action` (a prefix such as `backup.`), `actor`, `q`, `limit` (up to 200) and `before` (the `next` value of the previous page). **Admin → Audit** shows server and player errors together with the audit trail.

```bash
curl -s -H "Authorization: Bearer vd_YOUR_SECRET" \
  "https://viewdock.example.com/api/v1/admin/logs?level=error&category=client_error&limit=50"
```

## Libraries and moving titles

`POST /api/v1/libraries` takes `{"name","path","content_type"}` with `content_type` `movies`, `tv` or `mixed`. ViewDock creates the folder itself: an empty `path` becomes `<VD_MEDIA_DIR>/<name>`, a relative `path` (`kids/movies`) is placed inside `VD_MEDIA_DIR`, and an absolute `path` must be inside `VD_MEDIA_DIR` or a `VD_LIBRARY_ROOTS` entry, also after following links. Missing folders and parents are created with mode `0755` and owned by `PUID:PGID`, then checked for write access; `400` explains a path that is outside the media folder, contains `..`, is used by another library, or cannot be written. `PATCH` validates a new `path` the same way (files are not moved) and refuses a `content_type` that the library's titles would violate.

Titles move with `POST /api/v1/library-moves` and `{"destination_library_id", "items":[{"kind":"movie"|"series","id"}]}`, or `{"source_library_id","destination_library_id","all":true}` for every title of a library. A show always moves with all its seasons and episodes. `POST /api/v1/library-moves/preview` takes the same body, changes nothing, and returns `{"destination","eligible":[...],"ineligible":[...],"eligible_bytes"}`; each ineligible title has a `reason` (`incompatible`, `duplicate`, `same_library`, `missing_files`, `remote`, `no_files`, `unsafe_path`) and a readable `message`. Compatibility comes from each title's own kind: movies go to Movies or Mixed libraries, shows to TV or Mixed libraries. Starting a move returns `202` with a job; `GET /api/v1/library-moves/{id}` reports `status` (`running`, `done`, `failed`, `interrupted`), counts and each title's outcome (`moved`, `skipped`, `failed`, `rolled_back`). `409 move_busy` means another move, or a scan of one of the libraries, is running.
