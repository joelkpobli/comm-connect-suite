# Windows engine
- weechat_voice.py sends the default microphone to the translation and plays the result only into VB-CABLE's "CABLE Input"; it refuses to start without that device, because any other output would leak the untranslated microphone or play the voice on speakers.
- A voice-mode call that loses its voice is stopped (run_voice sets the call's stop event): the voice rate is never charged without the voice.
- Desktop account linking lives in desktop/engine/weechat_account.py: password sign-in with the public anon key only, refresh token stored in %APPDATA%/Weechat, balances read via owner-scoped RPCs; never ship secret keys in the desktop app.
- Windows app auto-updates at startup via weechat_updater: compares the build number baked in at CI with version.txt published next to Weechat-Setup.exe, then runs the installer silently; users never reinstall manually.
- Windows Google sign-in uses Supabase PKCE with a loopback redirect on 127.0.0.1:53682 (desktop/engine/weechat_account.py); the app gets its own session instead of reusing the browser's refresh token, which would trigger reuse revocation.
- The Windows app passes every authenticated call through weechat_account.fresh (via WeechatApp.live), which renews the hour-long access token before expiry; an app left open must never show an expired-session error at call start.
- The Windows app carries Swap Live video through weechat_vidu.py: a local Edge/Chrome app window runs the provider's web RTC client and returns avatar frames over a loopback WebSocket to the virtual camera. Debit starts only from on_live (first avatar frame in Weechat Camera), each session owns its meter stop, and the microphone is never published.

- Incoming captions capture the default Windows output through WASAPI loopback with explicit consent; route WhatsApp and Windows to the same headset, never CABLE Input, and show text only in the transient draggable overlay, not logs.
- Imported voice samples are validated locally and uploaded directly to the provider by weechat_account; the server returns only the caller's ready voice ID, and unavailable custom voice stops the call rather than silently substituting another voice.
- Keep the Swap Live settings scrollable and the start/stop button outside the scroll area, so added voice settings cannot hide the call control on short screens.
- Portrait and landscape sizes come from weechat_cloud.output_size for both preview and sender; build_camera pins and compiles Unity Capture with advertised vertical formats, so do not ship portrait Python with the old landscape-only DLL. A recipient application's cropping still requires real Windows testing.
- Portrait uses Unity slot 1 (Weechat Camera Portrait), fixed 9:16 caps, no fallback; preserve slot 0 and upstream GUID/memory mapping for pyvirtualcam name resolution.
- Keep status/decor controls outside the avatar image in both formats; installer verifies bundled DLL hashes and both registered names before launching, and CI installs the package before release so a successful build alone cannot hide a stale camera.
- Studio Diffusion keeps its start button, free sound-preview button, balance and sound selector pinned to the bottom of the tab, so added settings cannot hide them in a small window.
- The big preview shows only the chosen avatar; the real webcam has its own frame (cam_box) fed by the local capture before a call and, during a call, by the live window's private monitor frames (0x01-prefixed, weechat_vidu on_local). new_session stops the local capture first because the live link needs the webcam; monitor frames never reach Weechat Camera, never start billing and never keep a call alive.

- Desktop navigation selects one scenario at a time; refuse scenario changes while a worker is running, preserving the mode fixed on the paid server session.
- Desktop catalogue comes from weechat_library reading the web JSON and legacy local media; CI bundles that data with its licence credits, so desktop and web do not diverge.
- Background images may fill unoccupied camera borders only; do not advertise person/background segmentation until a validated live pipeline exists.
- Transformation photo/video selections are separate from live avatar and loop video selections; only a completed transformation populates the loop video.

- Avatars come only from library-avatars.json (normalised webcam photos), bundled by CI for offline use; reviewed masks in decor-assets are auxiliary still-preview assets, not replacement catalogue portraits. weechat_decor verifies the decoded source fingerprint before using a mask, preserving original references and imported photos.

- Loop-video audio may feed both the selected call output and the default PC output; deduplicate the same destination and report missing named devices instead of silently rerouting, so monitoring does not double or unexpectedly leak audio.
- Loop-video preview uses weechat_studio.play with vcam_on=False and only PC audio, never allowed() or start_meter; keep it separate from licensed, metered broadcasting so preview cannot charge or transmit.
- Keep camera licence status next to the main preview with purchase access; the activation control never opens a provider call, and every actual broadcast still checks allowed(), so UI status cannot grant entitlement.

- Live broadcasting to social platforms (replay and direct pages) runs in weechat_stream.py through one local ffmpeg encode fanned out with the tee muxer; it never touches Weechat Camera, points or Studio hours. Stream keys stay in %APPDATA%/Weechat/diffusion.json and are scrubbed from every log line.
- A live broadcast starts only after allowed() and a get_stream_pass check for that page's right (replay or live), re-checked every ten minutes; the server clock decides, so the app never compares dates itself.
- Server side of those rights: stream_passes end dates (replay, live) are extended only by the service-role RPC grant_stream_pass with a unique reference (camera activation: cameraStreamGrant, once per account); time-based, never points, since broadcasting has no provider cost.
- Swap Live, loop and direct start in filled frame; preview shape follows the selected portrait/landscape format and settings stay fixed during a session, so local previews do not misrepresent the sender.

- The webcam is sent to the avatar service with weechat_vidu.SEND_PROFILE (lighter than the link's 720p default, framerate kept under congestion) because the service renders 540p and a heavy upload delays movements on modest connections; validate any change with a real call. The live window reports link figures only (no media), and diagnose() turns them into the one log line naming what limits fluidity.
- The real-webcam frame (cam_box) is 16:9 and always filled through weechat_cloud.cover after trim_bars, so neither the frame nor a webcam's own pillarbox shows black bars.

- The live window prepares every picture (avatar and private webcam monitor) in a worker fed by MediaStreamTrackProcessor, never with timers or a canvas encoder in the page: once the window is covered or reduced the page's own encoder waits a full second per picture, which showed as an avatar at 1 picture/s. tests/test_live_window.py runs the real window against a simulated service.
- Avatar pictures go from the live window to Python as raw I420/NV12 pixels (weechat_cloud.decode_picture), JPEG only for unusual layouts: per-picture compression cost frame rate and detail on modest PCs.
- Avatar pictures are shown newest-only (weechat_vidu feed + single painter thread; maxBufferSize 1 in the window): a late picture is dropped, never queued, because any queue becomes a growing delay between the user's gesture and the avatar.
- The call opens the webcam checked in Weechat, passed by its Windows name (weechat_stream.camera_name) and otherwise the built-in one; the live window has no camera selector and remembers no choice, so a phone that Windows offers as a camera is never picked.
- Avatar pictures are shown as received by default because steadying softens hair and skin grain; weechat_cloud.steady stays an opt-in under "Mouvements" (near-still areas only, skipped after a gap), never whole-frame blending, which left a ghost hand over the face.
- The gold "AVANT DE DÉMARRER" box (CALL_TIPS) opens the Swap Live settings; keep its four tips in step with src/lib/weechat/swap-tips so the app and the site give the same advice before points are spent.

- Fullscreen is a local avatar-only view rendered by the existing refresh loop into one target; opening/closing it never opens, meters or changes a call, and cover cropping affects only that display.

- Swap Live décor is one button below the preview (scene_btn) and the outfit is an optional garment picture (cloud_session `outfit`), both read once when the call opens and refused while a call runs; the server sends the outfit as the second reference image, so no extra provider cost and no change of rate.
- Swap Live resolution is fixed before each call and passed from the Windows choice to S3 and CAMERA_SIZES; preserve received pixels in the worker and report source/output sizes, since upscaling alone cannot create detail. Keep the light webcam SEND_PROFILE independent to avoid reintroducing gesture delay.
- Swap Live library backgrounds remain the second S3 reference (scene=library); outfit and background are mutually exclusive because S3 accepts two references. Reviewed precomputed masks compose only the free pre-call still, labelled as distinct from animated output; unprepared avatars keep a private reference fallback. Never send this preview or private webcam to Weechat Camera, or alter a running call's frames.
