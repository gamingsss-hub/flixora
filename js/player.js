
"use strict";

document.addEventListener("DOMContentLoaded", () => {

  const video = document.getElementById("flixoraVideo");
  const shell = document.getElementById("videoShell");
  const stage = document.getElementById("videoStage");

  const title = document.getElementById("videoTitle");
  const subtitle = document.getElementById("videoSubtitle");
  const status = document.getElementById("playerStatus");

  const loading = document.getElementById("videoLoading");
  const placeholder = document.getElementById("videoPlaceholder");
  const errorBox = document.getElementById("videoError");
  const errorMessage = document.getElementById("errorMessage");
  const centerPlay = document.getElementById("centerPlay");

  const playButton = document.getElementById("playButton");
  const bigPlayButton = document.getElementById("bigPlayButton");
  const muteButton = document.getElementById("muteButton");
  const volumeBar = document.getElementById("volumeBar");

  const progressBar = document.getElementById("progressBar");
  const currentTime = document.getElementById("currentTime");
  const duration = document.getElementById("duration");

  const speedSelect = document.getElementById("speedSelect");
  const subtitleButton = document.getElementById("subtitleButton");
  const subtitleFile = document.getElementById("subtitleFile");

  const theaterButton = document.getElementById("theaterButton");
  const fullscreenButton = document.getElementById("fullscreenButton");
  const retryButton = document.getElementById("retryButton");

  const formatLabel = document.getElementById("formatLabel");
  const subtitleLabel = document.getElementById("subtitleLabel");
  const qualityLabel = document.getElementById("qualityLabel");

  document.getElementById("footerYear").textContent =
    new Date().getFullYear();

  let hls = null;
  let currentSource = "";
  let currentSubtitleURL = "";
  let subtitleObjectURL = null;
  let subtitleTrack = null;
  let loadingTimer = null;
  let isSeeking = false;

  const params = new URLSearchParams(location.search);

  const sourceURL = params.get("src");
  const videoTitle = params.get("title");
  const subtitleURL = params.get("subtitle");

  if (videoTitle) {
    title.textContent = videoTitle;
    document.title = videoTitle + " | Flixora";
  }

  function setStatus(message, active = false) {

    status.lastChild.textContent = " " + message;
    status.classList.toggle("active", active);

  }

  function setLoading(value) {

    loading.hidden = !value;

    clearTimeout(loadingTimer);

    if (value) {

      loadingTimer = setTimeout(() => {
        loading.hidden = true;
      }, 20000);

    }

  }

  function showError(message) {

    setLoading(false);

    errorMessage.textContent = message;
    errorBox.hidden = false;
    placeholder.hidden = true;

    setStatus("ERROR");

  }

  function clearError() {

    errorBox.hidden = true;

  }

  function formatTime(seconds) {

    if (!Number.isFinite(seconds) || seconds < 0) {
      return "00:00";
    }

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    const mm = String(minutes).padStart(2, "0");
    const ss = String(secs).padStart(2, "0");

    return hours > 0
      ? hours + ":" + mm + ":" + ss
      : mm + ":" + ss;

  }

  function isAllowedURL(value) {

    try {

      const parsed = new URL(value, location.href);

      return (
        parsed.protocol === "https:" ||
        parsed.protocol === "http:"
      );

    } catch {
      return false;
    }

  }

  function destroyHls() {

    if (hls) {
      hls.destroy();
      hls = null;
    }

  }

  function removeSubtitle() {

    if (subtitleTrack) {
      subtitleTrack.remove();
      subtitleTrack = null;
    }

    if (subtitleObjectURL) {
      URL.revokeObjectURL(subtitleObjectURL);
      subtitleObjectURL = null;
    }

    currentSubtitleURL = "";
    subtitleLabel.textContent = "Not loaded";
    subtitleButton.textContent = "CC";

  }

  function updatePlayButton() {

    const playing = !video.paused;

    playButton.textContent = playing ? "Ⅱ" : "▶";
    playButton.setAttribute(
      "aria-label",
      playing ? "Pause" : "Play"
    );

    centerPlay.classList.toggle("visible", !playing);

    bigPlayButton.textContent = playing ? "Ⅱ" : "▶";

  }

  async function togglePlay() {

    if (!currentSource) {
      showError("No video source has been provided.");
      return;
    }

    try {

      if (video.paused) {
        await video.play();
      } else {
        video.pause();
      }

    } catch (error) {

      console.error("Playback error:", error);

      showError(
        "Playback could not start. Check the video source and browser compatibility."
      );

    }

  }

  function updateProgress() {

    if (!Number.isFinite(video.duration) ||
        video.duration <= 0) {
      return;
    }

    if (!isSeeking) {

      progressBar.value = String(
        (video.currentTime / video.duration) * 1000
      );

    }

    currentTime.textContent = formatTime(video.currentTime);
    duration.textContent = formatTime(video.duration);

  }

  function updateVolume() {

    muteButton.textContent =
      video.muted || video.volume === 0 ? "🔇" : "🔊";

    volumeBar.value = video.muted
      ? "0"
      : String(video.volume);

  }

  function addSubtitleTrack(url, label = "External subtitles") {

    removeSubtitle();

    const track = document.createElement("track");

    track.kind = "subtitles";
    track.label = label;
    track.srclang = "en";
    track.default = true;
    track.src = url;

    video.appendChild(track);

    subtitleTrack = track;

    track.addEventListener("load", () => {

      if (video.textTracks.length) {

        for (const textTrack of video.textTracks) {
          textTrack.mode = "disabled";
        }

        const activeTrack = track.track;

        if (activeTrack) {
          activeTrack.mode = "showing";
        }

      }

    });

    subtitleLabel.textContent = label;
    subtitleButton.textContent = "CC ON";

  }

  function convertSrtToVtt(srt) {

    const normalized = srt
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");

    return "WEBVTT\n\n" + normalized;

  }

  async function loadSubtitleURL(url) {

    if (!isAllowedURL(url)) {
      showError("Invalid subtitle URL.");
      return;
    }

    try {

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("Subtitle HTTP " + response.status);
      }

      const text = await response.text();

      let vtt = text;

      if (!text.trimStart().startsWith("WEBVTT")) {
        vtt = convertSrtToVtt(text);
      }

      const blob = new Blob(
        [vtt],
        { type: "text/vtt" }
      );

      subtitleObjectURL = URL.createObjectURL(blob);
      currentSubtitleURL = subtitleObjectURL;

      addSubtitleTrack(
        subtitleObjectURL,
        "External subtitles"
      );

    } catch (error) {

      console.error("Subtitle loading error:", error);

      subtitleLabel.textContent = "Could not load";

    }

  }

  function loadVideo(url) {

    clearError();
    setLoading(true);

    destroyHls();
    removeSubtitle();

    video.pause();
    video.removeAttribute("src");

    currentSource = "";

    if (!url || !isAllowedURL(url)) {

      setLoading(false);

      placeholder.hidden = false;

      showError(
        "A valid HTTP or HTTPS video URL is required."
      );

      return;

    }

    currentSource = url;

    placeholder.hidden = true;

    const cleanURL = url.split("?")[0].toLowerCase();

    if (cleanURL.endsWith(".m3u8")) {

      formatLabel.textContent = "HLS Streaming";

      if (window.Hls && Hls.isSupported()) {

        hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true
        });

        hls.loadSource(url);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, () => {

          setLoading(false);
          qualityLabel.textContent = "Auto";

          setStatus("READY", true);

        });

        hls.on(Hls.Events.LEVEL_SWITCHED, (event, data) => {

          const level = hls.levels[data.level];

          if (level && level.height) {
            qualityLabel.textContent =
              level.height + "p";
          }

        });

        hls.on(Hls.Events.ERROR, (event, data) => {

          if (data.fatal) {

            console.error("HLS fatal error:", data);

            showError(
              "HLS playback failed. The stream may be unavailable or unsupported."
            );

            destroyHls();

          }

        });

      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {

        video.src = url;

        setStatus("READY", true);

      } else {

        showError(
          "This browser does not support HLS playback."
        );

      }

    } else {

      const isWebM = cleanURL.endsWith(".webm");

      formatLabel.textContent = isWebM
        ? "WebM Video"
        : "MP4 / Browser-supported video";

      video.src = url;

      qualityLabel.textContent = "Source";

      setStatus("READY", true);

    }

    video.load();

    if (subtitleURL) {
      loadSubtitleURL(subtitleURL);
    }

  }

  // Playback events

  video.addEventListener("loadstart", () => {
    setLoading(true);
  });

  video.addEventListener("canplay", () => {

    setLoading(false);
    clearError();

    setStatus("READY", true);

  });

  video.addEventListener("waiting", () => {
    setLoading(true);
  });

  video.addEventListener("playing", () => {

    setLoading(false);
    updatePlayButton();

    setStatus("PLAYING", true);

  });

  video.addEventListener("pause", () => {

    updatePlayButton();

    if (currentSource && !video.ended) {
      setStatus("PAUSED", true);
    }

  });

  video.addEventListener("ended", () => {

    updatePlayButton();
    setStatus("COMPLETED", true);

  });

  video.addEventListener("error", () => {

    if (!currentSource) return;

    showError(
      "The browser could not decode this video. Check the format, codec, URL and server access permissions."
    );

  });

  video.addEventListener("timeupdate", updateProgress);
  video.addEventListener("durationchange", updateProgress);

  // Main controls

  playButton.addEventListener("click", togglePlay);
  bigPlayButton.addEventListener("click", togglePlay);

  stage.addEventListener("click", event => {

    if (
      event.target === video ||
      event.target === stage
    ) {
      togglePlay();
    }

  });

  progressBar.addEventListener("input", () => {

    isSeeking = true;

    if (Number.isFinite(video.duration)) {

      const target =
        (Number(progressBar.value) / 1000) *
        video.duration;

      currentTime.textContent = formatTime(target);

    }

  });

  progressBar.addEventListener("change", () => {

    if (Number.isFinite(video.duration)) {

      video.currentTime =
        (Number(progressBar.value) / 1000) *
        video.duration;

    }

    isSeeking = false;

  });

  muteButton.addEventListener("click", () => {

    video.muted = !video.muted;

    updateVolume();

  });

  volumeBar.addEventListener("input", () => {

    video.volume = Number(volumeBar.value);
    video.muted = video.volume === 0;

    updateVolume();

  });

  speedSelect.addEventListener("change", () => {

    video.playbackRate = Number(speedSelect.value);

  });

  subtitleButton.addEventListener("click", () => {

    if (!subtitleTrack) {
      subtitleFile.click();
      return;
    }

    const tracks = video.textTracks;

    for (const track of tracks) {

      track.mode =
        track.mode === "showing"
          ? "disabled"
          : "showing";

    }

    const active = Array.from(tracks).some(
      track => track.mode === "showing"
    );

    subtitleButton.textContent = active
      ? "CC ON"
      : "CC OFF";

  });

  subtitleFile.addEventListener("change", () => {

    const file = subtitleFile.files[0];

    if (!file) return;

    const extension =
      file.name.split(".").pop().toLowerCase();

    if (!["vtt", "srt"].includes(extension)) {

      subtitleLabel.textContent = "Unsupported file";
      subtitleFile.value = "";

      return;

    }

    const reader = new FileReader();

    reader.onload = () => {

      let content = String(reader.result || "");

      if (extension === "srt") {
        content = convertSrtToVtt(content);
      }

      removeSubtitle();

      const blob = new Blob(
        [content],
        { type: "text/vtt" }
      );

      subtitleObjectURL = URL.createObjectURL(blob);

      addSubtitleTrack(
        subtitleObjectURL,
        file.name
      );

    };

    reader.readAsText(file);

    subtitleFile.value = "";

  });

  theaterButton.addEventListener("click", () => {

    shell.classList.toggle("theater");

  });

  fullscreenButton.addEventListener("click", async () => {

    try {

      if (!document.fullscreenElement) {

        await shell.requestFullscreen();

      } else {

        await document.exitFullscreen();

      }

    } catch (error) {

      console.error("Fullscreen error:", error);

    }

  });

  retryButton.addEventListener("click", () => {

    if (currentSource) {
      loadVideo(currentSource);
    }

  });

  // Keyboard shortcuts

  document.addEventListener("keydown", event => {

    const tag = event.target.tagName;

    if (
      ["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(tag) ||
      event.target.isContentEditable
    ) {
      return;
    }

    if (event.code === "Space") {

      event.preventDefault();
      togglePlay();

    } else if (event.code === "ArrowRight") {

      video.currentTime = Math.min(
        video.duration || 0,
        video.currentTime + 10
      );

    } else if (event.code === "ArrowLeft") {

      video.currentTime = Math.max(
        0,
        video.currentTime - 10
      );

    } else if (event.code === "ArrowUp") {

      video.volume = Math.min(1, video.volume + 0.05);
      updateVolume();

    } else if (event.code === "ArrowDown") {

      video.volume = Math.max(0, video.volume - 0.05);
      updateVolume();

    } else if (event.key.toLowerCase() === "m") {

      video.muted = !video.muted;
      updateVolume();

    } else if (event.key.toLowerCase() === "f") {

      fullscreenButton.click();

    }

  });

  updatePlayButton();
  updateVolume();

  if (sourceURL) {

    loadVideo(sourceURL);

  } else {

    setLoading(false);
    placeholder.hidden = false;
    setStatus("WAITING");

  }

});
