# Landing page

A static page about the project, built apart from the desktop app so its video never ends up
in the installer (the app packages `frontend/dist`; the page builds to `frontend/dist-landing`).

```bash
cd frontend
npm run dev:landing      # http://localhost:5173/landing.html
npm run build:landing    # frontend/dist-landing/ (index.html + assets), host it anywhere static
npm run preview:landing
```

| Path | What lives there |
| --- | --- |
| `frontend/landing.html`, `vite.landing.config.ts` | The entry and its own Vite config (`publicDir: landing-public`, relative `base`) |
| `frontend/landing-public/` | Served as-is: `video/`, `img/` (logo and the two screenshots, copied from `docs/assets`) |
| `frontend/src/landing/` | The page: one component per section, CSS Modules on top of `styles/tokens.css`, copy in `content.ts` |
| `scroll.ts`, `platform.ts` | Pure helpers (scroll progress, OS detection), tested in `scroll.test.ts` |

It does not load `index.css`: that file makes the body a fixed-height, centred box meant for the
app window, which would stop the page from scrolling. Theme (light, dark, system) is the app's own
`shared/theme`, so the footer switch and the stored choice are the same.

## Publishing (GitHub Pages)

`.github/workflows/pages.yml` builds the page and deploys it with the official Pages actions
whenever `frontend/` changes on `main` (or when run by hand from the Actions tab). The site lives
at `https://ginomoricheti.github.io/GrowthTimer/`, a sub-path, which is why the build uses a
relative `base` and the page never links to `/something`. Keep it that way.

One-time setup: **Settings > Pages > Build and deployment > Source: GitHub Actions**.

## The clock: a video that follows the scroll

`Journey` is a tall track (one viewport of scroll per beat of copy) holding a sticky stage.
`ScrubVideo` sets `video.currentTime = progress × duration` with a little easing, and never
queues a seek while the previous one is still running. The file is fetched as a Blob first,
because some static hosts ignore byte-range requests, which pins every seek to frame 0.
With `prefers-reduced-motion` the poster is shown instead and the video is never loaded.

The committed footage is the stock clip
[Slowly approaching a clock on a black background](https://mixkit.co/free-stock-video/slowly-approaching-a-clock-on-a-black-background-28897/)
from Mixkit (Stock Video Free License: free to use and modify, no attribution required, but
Mixkit's clips may not be offered as stock; the footer credits it anyway). It is a time-lapse: the
hands spin while the camera drifts in, which is what scrubbing wants (scroll down and the day goes
by, scroll up and it rewinds). Mixkit's public file is 720p, so it is upscaled; for a sharper result
download the HD version from that page by hand and re-run the commands below on it. Any other clip
works if it follows the same specs, and the files can be replaced without touching the code:

| File | Used on | Spec |
| --- | --- | --- |
| `video/clock.mp4` | desktop and tablets | 1920x1080, 24 fps, H.264 `yuv420p`, no audio, about 4 MB |
| `video/clock-m.mp4` | portrait phones (width up to 800 px) | **square**, 800x800, same codec, about 2 MB |
| `video/clock-poster.jpg`, `clock-poster-m.jpg` | first paint, reduced motion | frame 0 of each file |

**Encoding.** Scrubbing seeks to arbitrary frames, so keyframes must be dense: GOP of 2 with fixed
keyframes. Do not add film grain: it changes every frame and multiplies the file size. These are
the commands used (`SRC` is the downloaded clip). The desktop one moves the subject 200 px to the
right, to leave the left of the frame free for the copy, and pads with black, which is the colour
of the footage's background and of the stage (`--stage`):

```bash
ffmpeg -i SRC -an -r 24 \
  -vf "scale=1920:1080:flags=lanczos,unsharp=5:5:0.8:5:5:0.0,pad=iw+200:ih:200:0:color=black,crop=1920:1080:0:0" \
  -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -g 2 -keyint_min 2 -sc_threshold 0 -movflags +faststart \
  landing-public/video/clock.mp4

# Phones: a square crop around the clock (326,72 is where it sits in this clip's 1280x720 frame).
ffmpeg -i SRC -an -r 24 \
  -vf "crop=600:600:326:72,scale=800:800:flags=lanczos,unsharp=5:5:0.8:5:5:0.0" \
  -c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p -g 2 -keyint_min 2 -sc_threshold 0 -movflags +faststart \
  landing-public/video/clock-m.mp4

ffmpeg -i landing-public/video/clock.mp4 -frames:v 1 -vf scale=1280:-2 -q:v 3 landing-public/video/clock-poster.jpg
ffmpeg -i landing-public/video/clock-m.mp4 -frames:v 1 -vf scale=640:-2 -q:v 3 landing-public/video/clock-poster-m.jpg
```

**Size.** The whole clip is downloaded before it plays, so keep the desktop file under about
15 MB and the mobile one under about 6 MB.

**What the page expects from the footage:**

- A background that is pure black, or the stage colour `--stage` in `Journey.module.css`, so the
  edges of the frame disappear into the page. If you change the footage, change that colour, the
  scrim gradients and `theme-color` in `landing.html` to match.
- The subject in the right-centre and the left third of the frame clear, because the copy sits
  there on desktop, with room for the section rail on the right edge. A portrait phone shows the
  square file above the copy instead.
- Motion that reads the same forwards and backwards (scrolling up plays it in reverse). The page
  adds a slow push-in on top (`--p` in `ScrubVideo.module.css`).

The beats of copy (`BEATS` in `content.ts`) split the clip in equal slices.
