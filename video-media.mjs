import { uid } from './video-project.mjs';
import { isProjectJSON, readStudioProjectFile, parseStudioProjectJSON } from './video-project-files.mjs';

export class VideoStore {
  async open() {
    this.db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('frameflow-video-studio', 1);
      request.onupgradeneeded = () => { request.result.createObjectStore('media', { keyPath: 'id' }); request.result.createObjectStore('projects'); };
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    return this;
  }
  async read(store, key) {
    return new Promise((resolve, reject) => {
      const request = this.db.transaction(store).objectStore(store).get(key);
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
  }
  async write(store, value, key) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(store, 'readwrite'), target = transaction.objectStore(store);
      key === undefined ? target.put(value) : target.put(value, key);
      transaction.oncomplete = resolve; transaction.onerror = () => reject(transaction.error); transaction.onabort = () => reject(transaction.error || Error('Storage write cancelled.'));
    });
  }
}
const waitMedia = (element, event, ready) => new Promise((resolve, reject) => {
  if (ready()) return resolve();
  const timer = setTimeout(() => finish(Error('This media took too long to load. Try another format.')), 20000);
  const done = () => finish(), error = () => finish(Error('This browser cannot read the media. Try MP4/WebM video, PNG/JPEG images, or MP3/WAV audio.'));
  const finish = error => { clearTimeout(timer); element.removeEventListener(event, done); element.removeEventListener('error', errorHandler); error ? reject(error) : resolve(); };
  const errorHandler = error;
  element.addEventListener(event, done, { once: true }); element.addEventListener('error', errorHandler, { once: true });
});
export class VideoMedia {
  constructor() { this.entries = new Map(); this.context = null; this.playbackVersion = 0; }
  audioContext() { return this.context ||= new AudioContext(); }
  async import(file, id = uid()) {
    const project = isProjectJSON(file) ? await readStudioProjectFile(file) : null;
    if (project && project.kind !== 'map') throw Error('Open a Video Studio project on its own to restore its timeline.');
    const type = project ? 'map' : file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : null;
    if (!type) throw Error(`${file.name}: choose an image, video, audio file, or saved Map Studio JSON project.`);
    const meta = { id, type, name: file.name, size: file.size, lastModified: file.lastModified || 0, duration: 8, width: 0, height: 0 };
    const entry = await this.load({ id, blob: file, meta, project });
    return { ...entry.meta };
  }
  async load(record) {
    if (this.entries.has(record.id)) return this.entries.get(record.id);
    const { meta, blob } = record;
    const entry = { meta: { ...meta }, blob, url: URL.createObjectURL(blob) };
    try {
      if (meta.type === 'map') {
        const engine = await import('./map-engine.mjs?v=shape-sizing-1');
        const { createMapSources, mapSourceOf } = await import('./map-sources.mjs');
        const { detailFileOf, LEGACY_REGION_COUNTRY } = await import('./map-country-details.mjs');
        const { detailCountriesOf, targetMembers } = await import('./map-regions.mjs');
        entry.mapProject = engine.validateMapProject(record.project || parseStudioProjectJSON(await blob.text()));
        entry.geo = await createMapSources().load(mapSourceOf(entry.mapProject));
        const { CITIES } = await import('./map-places.mjs');
        const { createImagery } = await import('./map-imagery.mjs');
        const { createRelief } = await import('./map-relief.mjs');
        const { createTopographic } = await import('./map-topographic.mjs');
        const modern = entry.geo.land || entry.geo;
        modern.cities = CITIES; modern.imagery = createImagery(); modern.relief = createRelief();
        modern.topographic = createTopographic({ imagery: modern.imagery, relief: modern.relief });
        entry.geo.imagery = modern.imagery; entry.geo.relief = modern.relief; entry.geo.topographic = modern.topographic;
        const area = engine.areaOf(entry.mapProject), countries = new Set(detailCountriesOf(area));
        for (const item of [...entry.mapProject.actions,...entry.mapProject.shots]) {
          for (const target of [item.target,item.from,item.to,item.place,...(item.highlightExclude || [])]) {
            for (const member of targetMembers(target)) {
              if (member.kind === 'region') countries.add(member.country || area.country || LEGACY_REGION_COUNTRY);
              else if (member.kind === 'all' && member.country) countries.add(member.country);
            }
          }
        }
        if (!entry.geo.historical) for (const country of countries) {
          const response = await fetch(detailFileOf(country));
          if (!response.ok) throw Error(`Could not load map details for ${country}.`);
          engine.installCountryDetail(entry.geo, await response.json());
        }
        entry.mapCanvas = document.createElement('canvas');
        entry.mapCanvas.width = entry.mapProject.width; entry.mapCanvas.height = entry.mapProject.height;
        entry.drawMap = engine.drawMap;
        entry.prepareMapFrame = async frame => {
          const tiles = engine.imageryNeeds(entry.mapProject, entry.geo, entry.mapCanvas.width, entry.mapCanvas.height, frame);
          if (tiles.length) await engine.mapTileProvider(entry.mapProject, entry.geo)?.ready(tiles);
        };
        const { loadFonts } = await import('./fonts.mjs');
        await loadFonts(engine.mapFontsUsed(entry.mapProject));
        await engine.preloadBadges(entry.mapProject);
        entry.meta.duration = entry.mapProject.frames / entry.mapProject.fps;
        entry.meta.width = entry.mapProject.width; entry.meta.height = entry.mapProject.height;
      } else if (meta.type === 'image') {
        entry.element = new Image(); entry.element.src = entry.url;
        await entry.element.decode(); entry.meta.width = entry.element.naturalWidth; entry.meta.height = entry.element.naturalHeight;
      } else {
        entry.element = document.createElement(meta.type === 'audio' ? 'audio' : 'video');
        entry.element.preload = 'auto'; entry.element.muted = true; entry.element.playsInline = true; entry.element.src = entry.url;
        await waitMedia(entry.element, 'loadedmetadata', () => entry.element.readyState >= 1);
        // Browser-recorded WebM can omit its duration header. Seeking to the end
        // lets the demuxer discover its finite length without changing the file.
        if (entry.element.duration === Infinity) {
          entry.element.currentTime = 1e10;
          await waitMedia(entry.element, 'durationchange', () => Number.isFinite(entry.element.duration));
          entry.element.currentTime = 0;
          await waitMedia(entry.element, 'seeked', () => !entry.element.seeking);
        }
        if (!Number.isFinite(entry.element.duration) || entry.element.duration <= 0) throw Error('This file has no finite duration. Convert it to a standard MP4, WebM, or audio file.');
        entry.meta.duration = entry.element.duration;
        entry.meta.width = entry.element.videoWidth || 0; entry.meta.height = entry.element.videoHeight || 0;
      }
      if (this.entries.has(record.id)) { URL.revokeObjectURL(entry.url); return this.entries.get(record.id); }
      this.entries.set(record.id, entry);
      return entry;
    } catch (error) { URL.revokeObjectURL(entry.url); entry.element?.removeAttribute('src'); throw error; }
  }
  get(id) { return this.entries.get(id); }
  pauseVisuals() {
    this.playbackVersion++;
    this.retainVisualPlayback(new Set());
  }
  retainVisualPlayback(ids) {
    for (const [id, entry] of this.entries) if (entry.meta.type === 'video' && !ids.has(id) && !entry.element.paused) entry.element.pause();
  }
  async visual(id, seconds = 0, { playback = false, speed = 1 } = {}) {
    const entry = this.get(id);
    if (!entry) throw Error('Some source files are missing. Upload the original files to reconnect them.');
    if (entry.meta.type === 'map') {
      const frame = Math.max(0, Math.min(entry.mapProject.frames - 1, Math.floor(seconds * entry.mapProject.fps)));
      if (entry.mapFrame !== frame) {
        await entry.prepareMapFrame(frame);
        entry.drawMap(entry.mapCanvas.getContext('2d'), entry.mapCanvas.width, entry.mapCanvas.height, entry.mapProject, frame, entry.geo);
        entry.mapFrame = frame;
      }
      return entry.mapCanvas;
    }
    if (entry.meta.type === 'image') return entry.element;
    if (entry.meta.type !== 'video') return null;
    const version = this.playbackVersion;
    const video = entry.element, time = Math.max(0, Math.min(seconds, Math.max(0, video.duration - .035)));
    if (!playback && !video.paused) video.pause();
    // Let the browser decode consecutive preview frames normally. Exact seeking
    // remains the default for scrubbing, snapshots, exports and shared sources.
    if (Math.abs(video.currentTime - time) > (playback && !video.paused ? .18 : .001)) {
      video.currentTime = time;
      await waitMedia(video, 'seeked', () => !video.seeking && Math.abs(video.currentTime - time) < .04);
    }
    await waitMedia(video, 'loadeddata', () => video.readyState >= 2);
    if (playback && version === this.playbackVersion) {
      if (video.playbackRate !== speed) video.playbackRate = speed;
      if (video.paused && !entry.playPromise) {
        entry.playPromise = video.play().catch(() => {}).finally(() => { entry.playPromise = null; });
      }
    }
    return video;
  }
  async audio(id) {
    const entry = this.get(id);
    if (!entry) throw Error('An audio source is missing. Upload the original file to reconnect it.');
    if (entry.meta.type === 'image' || entry.meta.type === 'map') return null;
    if (entry.audioPromise) return entry.audioPromise;
    entry.audioPromise = this.audioContext().decodeAudioData(await entry.blob.arrayBuffer()).catch(error => {
      if (entry.meta.type === 'video') {
        const stream = entry.element.captureStream?.();
        const hasAudio = stream?.getAudioTracks().length > 0;
        stream?.getTracks().forEach(track => track.stop());
        if (!hasAudio) return null;
      }
      entry.audioPromise = null;
      throw Error(`Cannot decode audio in ${entry.meta.name}. Mute this clip or use another media format.`, { cause: error });
    });
    return entry.audioPromise;
  }
  dispose() {
    for (const entry of this.entries.values()) { entry.element?.pause?.(); entry.element?.removeAttribute('src'); URL.revokeObjectURL(entry.url); }
    this.entries.clear(); this.context?.close().catch(() => {});
  }
}
