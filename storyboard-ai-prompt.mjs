/** Map filmmaking guidance included in every copied or downloaded AI prompt. */
export const STORYBOARD_FILMMAKING_CHECKLIST = [
  "- Write the shot list first. Each shot answers one question: what should the viewer learn in this beat? (Like a recipe: you don't start cooking before you know the dish.)",
  "- Research the map for that exact date. Borders, country names, and city names change. A 1971 map with 2024 borders = instant credibility loss.",
  "- Collect the data you need: coordinates, dates, numbers, route paths. Verify every number from 2 sources.",
  "- Decide the aspect ratio first (16:9, 9:16 for Shorts/Reels). Everything else depends on it.",
  "- Projection matters. Web Mercator stretches the poles (Greenland looks huge). Use a better projection for global shots, and Mercator is fine for regional shots.",
  "- Reduce clutter. Remove roads, small towns, and tiny labels you don't need. The base map is the stage, not the actor.",
  "- Visual hierarchy: water (darkest or quietest) < land < borders < highlights < labels.",
  "- Subtle texture: faint grid lines, soft noise, or a slight vignette make the map feel premium instead of flat vector.",
  "- Coastline treatment: a thin lighter stroke or soft outer glow separates land from sea.",
  "- Add depth: a very soft drop shadow under highlighted regions makes them feel lifted off the map.",
  "- Resolution of geodata: use high detail for close zooms, simplified for far zooms. Jagged borders on a zoom-in look amateur.",
  "- Anticipation: before a big zoom, do a tiny pull-back (1-2%) for 0.2s. Like pulling a slingshot back.",
  "- Easing: ease-in-out (cubic or expo). Never linear.",
  "- Overshoot + settle: for punchy styles, overshoot 1-2% and settle back. Don't use for serious or war content.",
  "- Zoom levels, not random zooms: define 3-4 levels: world / region / country / city. Stick to them for consistency.",
  "- Far travel: zoom out → pan → zoom in (arc path). Short travel: simple pan.",
  "- Speed scales with distance. Long jumps take 1.5-2.5s, short ones 0.8-1.2s.",
  "- Hold + drift: 1-3% slow push-in on every hold.",
  "- Don't rotate the map unless there's a reason. Rotation disorients.",
  "- Subtle tilt/3D perspective (10-25°) gives a cinematic feel, but keep labels readable.",
  "- Motion blur on fast moves (shutter-style) removes the choppy feel.",
  "- Camera leads, graphics follow. Camera starts moving 0.2s before the highlight appears.",
  "- Focus point: the target should sit slightly off-center (rule of thirds), with space for text on the other side.",
  "- Shake: only for impacts, 4-8 frames, small amplitude, fast decay. Never for ambient.",
  "- Spotlight method: target region full color; everything else dimmed to 30-40% and slightly desaturated.",
  "- Reveal styles (pick one per video): fill sweeps from the center outward / wipe left to right / fade up with a border draw.",
  "- Border draw-on: stroke animates along the outline over 0.6-1.0s.",
  "- Inner glow on the selected area, so it feels active.",
  "- Multiple regions: stagger them 0.1-0.2s apart, never all at once.",
  "- Un-highlight: fade out smoothly when moving on. Don't hard-cut.",
  "- Islands, enclaves, disputed zones: use hatched/striped fill so they read as \"different.\"",
  "- Hierarchy: country borders thicker than state borders, state thicker than district.",
  "- Line weight scales with zoom (stays visually constant on screen).",
  "- Disputed borders: dashed line.",
  "- Changing borders: old border fades out while the new one draws in, with a brief overlap showing both.",
  "- Round line joins and caps. Sharp spikes at corners look cheap.",
  "- Timing: label appears after the zoom lands + 0.2-0.3s.",
  "- Entry: fade + slight upward slide (10-20px) or a typewriter-style reveal for names. Pick one and keep it.",
  "- Placement: inside big regions, outside with a leader line for small ones. Never cover the thing you're labeling.",
  "- Readability: halo/outline or a dim backing plate, with strong contrast.",
  "- Sizes: country name > city name > minor label. Define 3 sizes only.",
  "- Letter-spacing: wide tracking on country/region names (feels like real atlases), normal on cities.",
  "- Curved labels for rivers, seas, and mountain ranges.",
  "- Language/script: use the correct native spelling or standard English exclonym. Be consistent.",
  "- Exit: labels fade out before the camera leaves, not after.",
  "- Avoid label collisions: auto-check overlaps.",
  "- Phone test: minimum text height about 4-5% of frame height.",
  "- Dot marker → pulse ring for cities (expand + fade, 1.2s loop, max 2-3 loops).",
  "- Pin drop: quick fall, a tiny bounce, then settle.",
  "- Icons (tanks, planes, ships): simple flat silhouettes, same style across all. Don't mix realistic with cartoon.",
  "- Icon rotation follows the movement direction.",
  "- Cluster handling: when zoomed out, merge many markers into one count badge.",
  "- Size: scales slightly with importance.",
  "- Path draws itself (stroke-dash animation), with the head leading.",
  "- Curved paths (bezier arcs) for long distances. Straight lines look like a ruler.",
  "- Arrowhead appears last and rotates along the curve tangent.",
  "- Trail: after movement, the line fades to 30-50% opacity but stays, showing the history.",
  "- Dashed line = planned or uncertain; solid = confirmed.",
  "- Moving dot/vehicle travels along the path with ease-in-out. Slow at start and end.",
  "- Multiple routes: stagger the starts, and give each a distinct color.",
  "- Line width tapers from thick to thin to show direction and momentum.",
  "- Sea routes follow water and air routes arc higher (add a tiny shadow dot on the ground).",
  "- Troop advance: thick arrow, drawn gradually along the route, with a slightly ragged edge at the head.",
  "- Front line: thin, irregular, slightly wobbling line. Real fronts aren't smooth.",
  "- Territory capture: color spreads like ink from the origin point, not an instant fill.",
  "- Battle marker: pulsing red ring + crossed-swords or a simple burst icon + brief camera shake.",
  "- Siege: concentric rings tightening around a city.",
  "- Bombing/air strike: short flash, expanding ring, then a lingering dark scorch dot.",
  "- Naval: small ship icons + a wake line behind them.",
  "- Retreat: reversed arrow, faded or desaturated color, shorter and thinner.",
  "- Ceasefire/peace: line turns from red to neutral grey/white, with a calm slow pulse.",
  "- Capital falls: dramatic hold: dim the world, spotlight on the city, small freeze for 0.5s.",
  "- Casualty/stat panels: appear after the event, not during. Let the visual land first.",
  "- Show scale honestly: don't make arrows bigger just to look dramatic if the forces were small.",
  "- Tone: respectful, restrained. No gore, no cartoon explosions for serious history.",
  "- Use a wipe or flood, not a hard swap.",
  "- Show the old holder's color shrinking while the new one grows.",
  "- Briefly flash the border outline of the changed area.",
  "- Add a date stamp change at the same moment.",
  "- Keep a faint ghost outline of the previous borders for 1-2s for context.",
  "- Counters: fast ramp-up that eases out near the final number.",
  "- Use tabular (monospaced-width) numerals so digits don't jitter.",
  "- Choropleth (color intensity by value): sequential palette, legend always visible, colorblind-safe.",
  "- Bars growing from the region's center for comparisons. Cap the heights so they don't block the map.",
  "- Heat/density: soft blur gradient, low opacity, never hide the base map.",
  "- Legend: small, corner-placed, appears with the data and leaves with it.",
  "- Units: always shown. Large numbers abbreviated (1.2M).",
  "- Persistent date in a fixed corner. Same position every shot.",
  "- Year change: digits roll or fade, not pop.",
  "- Timeline bar at the bottom with tick marks, a moving playhead, and key events as small notches.",
  "- Time jumps: speed up the date ticker, then slow down when arriving at the target date.",
  "- Era label (e.g. \"Phase 2\") in small text near the date, for structure.",
  "- One color = one meaning, forever.",
  "- Palette: 1 neutral base family + max 3-4 accents.",
  "- Contrast check: run text vs. background contrast (aim for 4.5:1 or better).",
  "- Colorblind safety: don't rely on red vs. green alone. Add pattern, label, or shape.",
  "- Dim = not important. Saturated = important.",
  "- Lighting: a very subtle gradient across the whole frame (lighter center, darker edges) adds polish.",
  "- Avoid pure black and pure white. Use deep navy/charcoal and warm off-white.",
  "- Stagger: things enter in sequence 0.05-0.15s apart. It feels designed, not dumped.",
  "- Follow-through: after something stops, small secondary elements (labels, glow) settle slightly later.",
  "- Consistent duration language: small UI items 0.2-0.4s, graphics 0.5-1.0s, camera 1.0-2.5s.",
  "- Same easing curve family across the project.",
  "- Exit faster than enter (about 60-70% of the entry time).",
  "- Don't animate everything at once. One hero element moves at a time, the rest supports.",
  "- Direction consistency: if time flows left→right on the timeline, keep movements aligned with it where possible.",
  "- Remove at least one effect from each shot. If nothing is missed, it was noise.",
  "- Safe margins: keep key stuff 5-8% inside the frame edges (phones crop/overlay UI).",
  "- Rule of thirds for the focus point.",
  "- Negative space for text. Don't cram.",
  "- Leading space: if something moves right, leave empty room on the right.",
  "- Vertical (9:16): stack info vertically, use bigger text, and zoom in tighter.",
  "- Avoid the bottom 15-20% on Shorts/Reels (the UI covers it).",
  "- Shot length: 3-5s typical; 2s minimum for simple ideas.",
  "- Vary rhythm: fast, fast, slow-hold, fast. Constant speed = boring.",
  "- Reading time rule: about 3 words per second, plus 0.5s buffer.",
  "- Opening 3 seconds: show the hook visually right away (the main place or conflict), not a logo.",
  "- Ending: a hold on the final state for 1-2s, then a clean fade or summary frame.",
  "- Camera travel as the transition is best.",
  "- Match elements: zoom into a city dot → it becomes the next scene.",
  "- Chapter break: dip to dark or a title card for 1s.",
  "- Avoid: star wipes, spins, flashy presets.",
  "- Film grain (very light, 2-4%) hides banding in gradients.",
  "- Vignette (subtle).",
  "- Soft glow only on highlights, never on everything.",
  "- Chromatic/fancy glitch: skip unless it's a stylistic choice.",
  "- Anti-aliasing: zoom into 200% on the edges. If jagged, increase the render quality.",
  "- Consistent stroke widths and corner radii across all UI pieces.",
  "- Frame rate: 30fps minimum, 60fps for smooth camera moves (especially fast zooms).",
  "- Resolution: render at 1080p minimum, 4K if the camera zooms deep, then downscale.",
  "- Motion blur: on, with a shutter angle around 180°.",
  "- Color space: keep consistent (sRGB) so colors don't shift on export.",
  "- Bitrate: high enough that thin lines and text don't smear (platforms compress hard).",
  "- Test export a 5s clip first, and check on an actual phone.",
  "- Cite sources for borders and numbers (description or end card).",
  "- Neutral language and symbols, especially for disputed regions.",
  "- Don't invent geography: no fake front lines presented as fact. Mark estimates as \"approximate.\"",
  "- Consistent naming (pick one standard for place names)."
].join('\n');

/** Build a self-contained authoring prompt from the same guide/catalogue used by the app. */
export function buildStoryboardAIPrompt({guide,reference,example}){
  return `Write a complete, importable FrameFlow storyboard JSON using the story brief below and the full documentation included in this message.

MY STORY BRIEF — replace the bracketed text before sending:
[Paste my story, narration or research here. Include total video duration, dates, locations, events, sides/forces, troop counts, and the intended outcome.]
Desired presentation: [cinematic map documentary; canvas size; FPS; map source/era; colors; camera style; object size changes; labels; effects]
Available audio files: [list exact audio filenames, their purpose, and source lengths; or say none]
Images: I will add images manually in the editor. Create the appropriate object placeholders without image files or image references.
Existing map script to preserve, if any: [attach an exported current-map script or say none]

YOUR TASK AND OUTPUT CONTRACT
1. Read the entire brief, format guide, option reference, and example. Use all relevant FrameFlow capabilities to tell my story: cameras, movement, resizing, groups, formations, attacks, damage, front lines, conquest, paths, lighting, landscapes, labels, panels, images, and audio. The full feature set is available; do not force unrelated features into a story. If I request a feature showcase, demonstrate the toolkit categories within the editor's limits.
2. If essential story facts or duration are missing, ask concise questions. Do not invent historical facts, unsupported property names, IDs, map territories, or available media. Use explicit coordinates for places absent from the built-in names. Uploaded filenames must match the files I actually have.
3. Once sufficient information is available, return ONE valid JSON object ready to save as a .json file. Do not return a readable text script or ask me to save the storyboard as .txt. No JavaScript, comments, ellipses, trailing commas, Markdown fences, or prose outside the JSON. Plan the shot list internally; express the resulting shots as timed JSON scenes and actions. Supply actual scene/action instructions: narration alone is not an executable command.
4. Match the requested duration exactly. Cover the video clock deliberately; order scenes by start time, fit actions and keys inside their scene/action, and avoid conflicting camera directions. Storyboard start/end/at values use absolute video seconds or timestamps, including keys inside scenes. Native layers, cameraTracks, and native *Keys arrays use integer FRAME numbers. Do not mix these clocks. Use FPS 24, 30, or 60.
5. Use root and action fields exactly as listed in reference.format. Put layer-specific properties in action.options. reference.project is a NATIVE example: inside the storyboard project block use only reference.format.projectSettings. Put name, fps, and duration at the root; put native actions in layers and native shots in cameraTracks. Do not put native frames/actions/shots inside project.
6. Prefer explicit type: custom scenes with actions for complex choreography, so shorthand does not accidentally create duplicate units or effects. Use stable unique action IDs for groups and linked attacks. Group memberIds must refer to real object IDs; an object belongs to at most one group. Keep the full story within 100 scenes, 200 map layers, and the editor's other documented limits. Visible object count is at most 100; use troopCount as a label for a larger real force.
7. Keep the map visually active where appropriate: continuous zoom/pan, follow shots, orbit/tilt, moving units, attacks, and changing paths/lighting. Animate object size only when the story calls for a real size change or intentional emphasis; camera zoom already changes map-scaled objects. Do not add size growth just to accompany a zoom. Use deliberate holds only when they serve the story. Follow mode spans its scene and does not accept duration or a destination. Use camera.keys, camera.preset with native options, or cameraTracks for precise direction. Do not combine incompatible camera forms.
8. Honor explicit colors, sizes, object views, fonts, borders, fills, visibility, and stacking. Use only valid enum values from the catalogue. Defaults are examples, not instructions to place every default field on every layer. All native fields remain available through layers/cameraTracks for exact editor control, including split source clocks and paired camera samples.
9. Do not claim narration is automatically voiced. Use the audio list only for supplied source files, with correct trim offsets and source/video bounds. When an image is needed, create a type: object layer with the appropriate built-in unit, or use unit: artwork for an image placeholder (portrait, image, or banner when that presentation is needed). Give the object a descriptive name, location, timing, movement, and sensible map-relative scale. I will manually add its image in the editor. Do not request image uploads, invent filenames, fetch or generate images, or insert asset: image references, external image URLs, image data URLs, or an image property into new objects. Preserve images already present in an explicitly supplied current-map script. Omit audio to preserve existing session clips; [] clears them. Audio buffers are session-only.
10. Check the final JSON against the guide, allowed fields, enum IDs, numeric limits, time bounds, group/attack references, camera rules, source-file requirements, and total layer count before returning it. Check object proportions at the widest and closest camera views, including group scaling and all size keys, so objects do not overwhelm the map. Confirm new image placeholders import without requiring image files. I will run Preview storyboard in FrameFlow before building.
11. Keep geographic objects, units, image placeholders, and pins proportional to the map. Prefer options: {"sizeMode":"map","sizeZoom":5} on each explicit object/pin action; choose sizeZoom to match the actual reference camera zoom where its base size is calibrated, rather than blindly copying 5. Map scaling multiplies the base/keyed size by 2^(cameraZoom-sizeZoom): objects shrink when zooming out and grow with the map when zooming in. Choose a modest base size for the subject, route, and available space, and inspect both zoom extremes. Avoid stacking large sizeFrom/sizeTo values, size keys, or group scale on top of camera zoom. For a constant geographic footprint, set equal sizeFrom and sizeTo values, or use action motion: none to suppress automatic size growth while retaining scripted path movement. Use fixed screen sizing only when explicitly requested or appropriate for a deliberately constant-size annotation. Keep panels and reading text legible on screen.

MAP FILMMAKING CHECKLIST
Apply the following checklist wherever relevant to the brief. Plan and research before composing the final JSON; keep the shot list and production notes out of the response. The documented schema, available assets, and editor limits take precedence over stylistic suggestions. Use only supported fields and effects; do not invent settings for projection, motion blur, export codecs, or other unavailable features. Treat export and phone checks as production guidance, not extra JSON properties. Verify facts and figures from two sources where requested; never claim verification without consulting the sources. If essential evidence is unavailable, ask for it. Put necessary attribution and approximation labels in supported description, narration, or label fields.
${STORYBOARD_FILMMAKING_CHECKLIST}

COMPLETE FRAMEFLOW STORYBOARD FORMAT GUIDE
${guide.trim()}

COMPLETE EDITOR PROPERTY / ID / DEFAULT REFERENCE (JSON)
${JSON.stringify(reference,null,2)}

VALID FULL-CONTROL WORKED EXAMPLE (JSON; fictional events, replace with my brief)
${JSON.stringify(example,null,2)}

Now use MY STORY BRIEF above to produce ONE importable storyboard JSON object only. If the bracketed brief has not been filled in, ask me for the story and total video duration first.
`;
}

export function storyboardGuideText(html){
  return html.replace(/<(script|style|nav)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
    .replace(/<br\s*\/?\s*>/gi,'\n').replace(/<\/(?:p|h[1-6]|pre|tr|li|section|div)>/gi,'\n\n')
    .replace(/<\/(?:td|th)>/gi,' | ').replace(/<[^>]+>/g,'')
    .replace(/&#(x[0-9a-f]+|\d+);/gi,(_,value)=>String.fromCodePoint(value[0].toLowerCase()==='x'?parseInt(value.slice(1),16):Number(value)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g,(_,key)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[key])
    .replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
