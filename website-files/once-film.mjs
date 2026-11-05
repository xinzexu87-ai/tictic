/** A silent, control-free vignette. Once finished it holds its last frame. */
export class OnceFilm {
  constructor(video, { reduced = matchMedia('(prefers-reduced-motion: reduce)'), saveData = navigator.connection?.saveData === true, limit = 4.5 } = {}) {
    this.video = video;
    this.reduced = reduced;
    this.saveData = saveData;
    this.limit = limit;
    this.visible = false;
    this.finished = false;
    this.starting = false;
    video.dataset.playback = 'once';
    video.controls = false;
    video.loop = false;
    video.muted = true;
    this.sync = this.sync.bind(this);
    video.addEventListener('timeupdate', () => {
      if (video.currentTime >= this.limit) this.finish();
    });
    video.addEventListener('ended', () => this.finish());
    document.addEventListener('visibilitychange', this.sync);
    reduced.addEventListener('change', this.sync);
  }
  finish() {
    this.finished = true;
    this.video.pause();
    this.video.dataset.finished = 'true';
  }
  setVisible(visible) {
    this.visible = visible;
    this.sync();
  }
  sync() {
    if (this.video.ended || this.video.currentTime >= this.limit) this.finish();
    if (!this.visible || this.finished || this.reduced.matches || this.saveData || document.hidden) {
      this.video.pause();
      return;
    }
    if (this.video.paused && !this.starting) {
      this.starting = true;
      this.video.play().catch(() => {}).finally(() => {
        this.starting = false;
        // A tab or visibility change can race the asynchronous play request.
        if (!this.visible || this.finished || this.reduced.matches || document.hidden) this.video.pause();
      });
    }
  }
}
