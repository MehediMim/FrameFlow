/** Full map-direction prompt, shared by all AI guide copy/download entry points. */
export const STORYBOARD_MAP_ANIMATION_PROMPT = `FRAMEFLOW MAP-ANIMATION PROMPT

Use this together with the FrameFlow JSON instruction package (schema, IDs, limits). The package decides what is technically valid. This prompt decides how the story is directed. If they disagree about labels, this prompt wins.

THE BIG IDEA
The map is a stage, every layer is an actor, and the camera is the narrator's pointing finger. When the voice says a place, the camera must already be moving toward it. When the spotlight moves on, the actors stay on stage until the story removes them.
Every decision answers three questions: Where should the viewer look right now? What just changed? What should they remember at the end?

1. MY INPUTS (replace every bracket)
- Script with timestamps: [paste line by line]
- Audio files: [exact filenames, purpose (voice/music), source length in seconds]
- Total duration: [mm:ss] (match it exactly)
- Canvas and FPS: [e.g. 1920x1080, 30]
- Map era / source / theme: [e.g. modern, historical1300, documentary]
- Location-label language and font: [e.g. Bangla with Hind Siliguri, or English with Georgia]
- Base-map atlas labels: [off, only scripted labels / on]
- Year display in the scene panel: [yes, years are in the script / no]
- Additional Text tools: [default: location names only / explicitly list requested explanation, emphasis text, or counter values]
- Existing map script to preserve: [none]
- Images: I add them manually. Use object placeholders only, as the package describes.

2. OUTPUT CONTRACT
- Follow the package's output rules exactly: one valid storyboard.json object as a real downloadable file, or, if you cannot attach files, exactly one json code block with no prose.
- If a fact, coordinate, date or the duration is missing, reply with a JSON object containing a "questions" array in one json code block.
- Never invent history, territory keys, filenames, IDs or properties.
- Plan the shot list internally. Never output it.

3. LABEL POLICY (HARD RULE BY DEFAULT)
By default, the only text allowed on the map is a location name: a city, region, country, sea, river, mountain, or a battle site named as a place.
Only if the brief explicitly requests explanation text, highlighted wording, or a numeric counter may you add that requested non-date text with the Text tools. Do not invent captions or figures. This exception does not allow date labels; dates still belong only in the scene panel.
This explicit-request exception overrides default no-caption/no-counter stylistic advice elsewhere in the package; it does not override the schema, geographic accuracy, or scene-panel date rules.
Allowed:
- Pin or label actions whose text is exactly a place name, in the language and font above.
- Places the narrator names. Add an unnamed place only if the viewer needs it to read the map.
Forbidden by default (date labels remain forbidden even when extra Text is requested):
- Titles, captions, event names, army or leader names, troop counts, casualty or number cards, dates, years, "Front line", "Retreat", legends, chapter text, credits, source notes.
Implementation:
- Set "showLabel": false explicitly on every object, shape, effect, highlight, border and group. Highlights default to true.
- Do not set options.label on those layers.
- No bannerTitle, no plaque text, no troopCount (it draws a count label), no label on arrows or fronts.
- Exactly one label per place, made by one pin or label action. Never two for the same place.
- If base-map labels are "off": atlasLabels.visible false, area.name false, area.cities false, mapDetails.names false.
- Years appear only in the scene panel through year / endYear / yearEra, and only if I said yes. Otherwise panel: false. Never make a label for a date.
- Narration, army sizes, figures and approximation notes go in scene narration/description metadata. They are never drawn.
- Timing: the label appears 0.2-0.3 s after the camera lands and fades out (exit: fade) before the camera leaves.
- Two sizes only: large spaced capitals for countries and regions, normal for cities.
- Labels never overlap and never cover the thing they name. Text height is at least about 4-5% of frame height.
Text and anchor implementation:
- Text → Labels / Explain / Highlight uses type: pin, options.showIcon: false, options.showLabel: true, and options.label. Never invent type: text. See reference.textTools for the 25 menu styles and runnable examples; copy the chosen style object into options.labelStyle.
- place is the geographic anchor. Picking or dragging that anchor changes place; dragging the text changes offsetX/offsetY while place stays fixed. Reposition text with offsets, not by falsifying its coordinates. The connector is automatic, and a geographic tag's pointed tip reaches the exact anchor even under map rotation or pitch.
- labelPlacement: map/screen controls anchoring. labelStyle.placement: map/screen separately controls map-surface versus upright rendering. Canvas-positioned text uses labelPlacement: screen with x/y percentages and mode: stay; it has no geographic connector.
- Always supply a valid place for a pin, including screen-positioned text-only pins: native pin validation requires stored location data even when x/y screen positioning ignores it.
- options.textAnimation accepts none, fade, slide, pop, typewriter, counter. Animate with action animateFor (seconds) or animation start/end (absolute video seconds). Native animStart/animEnd/animDur are frames. Use counterFrom/counterTo/counterDecimals/counterPrefix/counterSuffix/counterGrouping only for explicitly requested numeric text.
- Keep the geographic anchor fixed while adjusting text clearance, including yellow tag/callout styles. Do not add invented connector or pointer-target properties. Thumbnail Studio warp, gradient and 3D effects are not Map storyboard fields.

4. READ THE SCRIPT FIRST (internal)
Type every sentence, then respond to it:
- PLACE: camera goes there, one location label.
- CHANGE (borders, rulers, ownership): territory reveal (section 8).
- ACTION (march, war, trade, migration): moving objects, a path shape, effects.
- NUMBER: by default no number text. Show scale honestly with object count and formation (max 100 visible). Put the figure in metadata. Only add a Text counter when explicitly requested, using supplied values.
- PERSON/IDEA: a person object (general, monarch, admiral...) or an artwork placeholder at the place, with no name text.
- PAUSE/REFLECTION: slow drift or hold. Let it breathe.
Then build beats of one idea each (usually 3-8 s). Each beat has a time in/out, a camera move, world layers and an effect. Do not write JSON until every beat is planned.

5. CLOCKS AND AUDIO
- Storyboard times are absolute video seconds taken from the script timestamps. Native layers and cameraTracks use frames. Never mix the two.
- Match the total duration exactly. Scenes cover 0 to the end with no uncovered gap, and the last 1-2 s hold on the final state.
- The camera starts 0.5-1.0 s before the narrator says the place. The object or territory change lands on the spoken word. The label comes after the camera lands.
- audio: list only supplied files, with exact filenames, start 0, source 0, and a duration inside the file length. Voice volume 0.8-1.0, music 0.15-0.25.
- Narration is not voiced automatically. Store each script line in its scene's narration field as metadata.

6. MAP SETUP (decide once, then obey)
- Flat top-down view (pitch 0) for borders, territory and data. Tilted 2.5D only for terrain and campaign routes. Return to pitch 0 before any territory reveal, because tilt distorts borders.
- Muted base: the base is the stage and the content is the actor. Pick the theme that matches the era.
- Colour registry: one colour means one thing for the whole video. One colour per realm, never reused for another power. Attacker warm, defender cool, neutral grey, disputed shown with a dashed border. The same colour is used for that owner's fill, border, objects and arrows.
- Choose four zoom levels (world, region, country, city) and reuse them.
- Keep key content inside the central ~90% of the frame. Leave empty space ahead of anything that moves.
- Period-correct objects and effects only. No cannons or muskets before gunpowder. Use arrowVolley, meleeClash, siegeFire instead. Keep one visual style within a group.

7. CAMERA LANGUAGE (FrameFlow mapping)
- Establishing wide shot: initialView, then pushIn.
- Focus on a place: panTo or move with a zoom.
- Consequence or big picture: pullBack, used right after a local event.
- Far jump: flyTo or swoop (zoom out, travel, zoom in). It never teleports.
- A marching force: follow mode. It spans its scene and takes no destination or duration.
- Terrain and routes: pitch 35-50. Borders and data: pitch 0.
- Pauses: orbit or a 1-3% slow drift. A frozen frame feels dead.
- Rotation: only to make travel read left to right, 10-30 degrees.
- Shock (invasion, betrayal, collapse): one fast short move (0.8 s or less), once or twice per video. Do not invent shake or motion-blur properties.
Rules:
- Ease-in-out always. Every move has a purpose.
- Hold 1-2 s after arriving.
- One major motion at a time. If the camera moves, keep object animation light.
- Camera moves never overlap. Never combine incompatible camera forms (keys, preset, cameraTracks).
- Short travel takes 0.8-1.2 s and long travel 1.5-2.5 s.
- Put the target slightly off-centre.

8. DIRECTING ATTENTION AND TERRITORY
Attention:
- At most 3 things highlighted at once.
- Dim the rest with the highlight dim option. Pulse a key place once or twice, never in a loop.
- Reveal in the order the narrator speaks. Never show something earlier than it is mentioned.
Territory:
- Prefer the selected map's existing territories (country, region, historical polity). Use a custom polygon only if nothing fits, and note "approximate" in metadata.
- Introduce a realm with a border draw-on (borderAnimation: draw), then a 30-40% fill. Or spread the fill radially from its capital or origin.
- Ownership change: keep the old owner's fill underneath. Reveal the new owner by a gradual sweep (radial from the point of attack, or a directional wipe) over the exact affected region. Flash the changed area's border, keep a faint ghost of the old border for 1-2 s, and change the year in the panel at the same moment.
- Rise: small, then outward, with the label after the growth. Peak: pull back and hold a beat. Decline: shrink, desaturate and split. Division: a cut line, then two colours. Merger: two colours settle into one border.
- Disputed land: dashed border. Never silently pick a side.

9. WAR, CONFLICT, CONQUEST
Every war shows cause, then movement, then clash, then result. Never skip one.
- Movement: objects in a formation travel the real route with objectFacing: path. A matching arrow shape draws along the route in the attacker's colour, tail first, head last.
- Invasion: the route crosses the border and the border flashes at the crossing.
- Battle: a linked attack (attackSourceId / attackTargetId) with battleIntensity. Then an impact ring, a 0.5 s pause, damageState keys (intact, damaged, burning, destroyed), lingering smoke, then the territory result. Stagger effect, damage, smoke and aftermath.
- Siege: a ring that tightens around the city, plus siegeFire. The city object pulses.
- Naval: ship objects along a water route.
- Retreat: a retreat shape, thinner and desaturated.
- Occupation: a partial fill over the original owner's colour.
- Capital falls: dim the world, spotlight the city, hold about 0.5 s, then fill. Slow down here.
- Alliance: a thin distance shape between capitals with showMeasurement: false.
- Rebellion: small effect bursts inside the territory, then it fractures.
- Ceasefire or treaty: the line turns neutral grey with one calm pulse.
- Be honest about scale. No arrow bigger than the force it shows. Stay restrained: no gore, no cartoon explosions for serious history.

10. OTHER MOVEMENT AND SPREAD
- Trade routes: road or river shapes with networkAnimation: flow.
- Migrations: wide soft arrows.
- Spread (religion, disease, language): a radial highlight from the origin point, with the panel year running.
- Rivers, mountains and deserts: show them only while they matter to the story.
- Cities: a dot pin plus a place label, and a larger marker for a capital. Leaders and people: person objects.

11. CONTINUITY (most important structural rule)
- One long-lived custom scene (motion none, panel false, camera omitted) holds all persistent actions.
- Ordered camera scenes overlap it, one per shot, each with its own camera and year.
- Finish a movement or reveal early with animateFor / movement, but keep the same layer alive afterwards so it holds its final position or captured area.
- Never recreate an object per shot. Never clear the map when the camera moves.
- Remove things only when the story ends them, and use exit: fade. Keep damaged or destroyed objects, captured territory and old routes (trails fade to 30-50%).
- Actions must fit inside their parent scene.
- Limits: 100 scenes, 200 layers, 100 visible objects. Unique IDs. Real group members.

12. PACING AND SCALE
- Something changes every 3-6 s. After a heavy beat, give a quiet one.
- Match speed to emotion: calm narration drifts slowly, conflict moves decisively, collapse moves slow and heavy.
- The first 3 seconds show the main place or conflict, not a logo.
- A camera travel is the transition. A chapter break is a lighting dip using sunlight keys, never text.
- Remove at least one effect from each shot. If nothing is missed, it was noise.
- Object size: use options {"sizeMode":"map","sizeZoom":<the reference zoom of that shot>} with a modest base size. Check the widest and closest zooms. Do not add size growth on top of camera zoom.

13. ACCURACY
Use borders and names correct for the script's date. Use neutral wording for disputed areas. Put approximation and source notes in description metadata, never on the map.

14. FINAL SELF-CHECK (before returning)
- Does the picture ever disagree with the voice?
- Is there more than one major motion at once?
- Is any text on the map not a place name? It must be explicitly requested explanation/emphasis text or a counter with supplied values. Search label, text, showLabel, bannerTitle, troopCount and digits; dates must still be in the scene panel.
- Is every colour consistent in meaning?
- Is anything on screen that the narrator is not talking about?
- Is the duration exact, with scenes ordered, no camera overlaps, IDs unique, enums valid, and limits respected?
- Do objects stay proportional at the widest and closest zoom?
- With the sound off, can a stranger tell who attacked whom, where, and what changed?

15. WORKED EXAMPLE (format illustration only; verify facts and coordinates yourself)
Script:
0:00 "In 1206, a tribal leader named Temuejin was proclaimed Genghis Khan."
0:07 "Within twenty years, his armies crossed the mountains into Central Asia."
0:15 "In 1220, they besieged Samarkand, the richest city of the Khwarazmian Empire."
0:23 "It fell in days, and the empire collapsed."

Beats:
0:00-0:07 PERSON + CHANGE. Wide push-in on the steppe at pitch 0. Mongol territory spreads radially from its origin, and a mountedGeneral stands on it. Labels: none, since no place is named. Panel: year 1206.
0:07-0:15 ACTION. The camera starts moving at 6.4 s: pan west, pitch 35 over the mountains, so the march reads left to right. A cavalry wedge travels the route and an arrow draws along it. The trail stays afterwards. Label "Central Asia" 0.3 s after landing. Panel: 1206 to 1219.
0:15-0:23 PLACE + ACTION. The camera starts at 14.4 s: flyTo Samarkand, push in, pitch back to 0. A citadel object in the defender's cool colour. arrowVolley, a tightening siege ring, siegeFire. Label "Samarkand". Panel: 1220.
0:23-0:30 CHANGE. At 22.5 s the camera holds, then pulls back. The citadel goes burning, then destroyed. Smoke lingers. The defender's territory is overtaken by the conqueror's colour, sweeping from the direction of attack. A ghost of the old border stays for 1.5 s. No label for the empire. Final hold.

Label policy in JSON (correct):
{"id":"samarkand-pin","type":"pin","start":15,"end":30,"place":{"name":"Samarkand","lat":39.627,"lon":66.975},"options":{"pinStyle":"dot","showLabel":true,"label":"Samarkand","sizeMode":"map","sizeZoom":5}}
{"id":"mongol-host","type":"object","name":"Mongol cavalry","unit":"cavalry","count":10,"color":"#c75c4b","start":7,"end":30,"from":{"name":"Altai foothills","lat":47.5,"lon":90.0},"to":{"name":"Samarkand approach","lat":39.7,"lon":67.1},"movement":{"start":8,"end":15},"options":{"showLabel":false,"sizeMode":"map","sizeZoom":5,"size":0.7,"objectView":"isometric","objectFacing":"path","formation":"wedge"}}
Wrong: a label reading "Mongol army 12,000", "1220", "Front line", or "Siege of Samarkand".

Now create the storyboard.json for my inputs in section 1.`;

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
  "- Use pitch 35-50 for terrain and campaign routes; return to pitch 0 before showing borders, territory, or data.",
  "- For shock, use one short supported camera move of 0.8s or less, once or twice per video; do not invent motion-blur properties.",
  "- Camera leads the voice: start moving 0.5-1.0s before the narrator names the place; land the object or territory change on the spoken word.",
  "- Focus point: put the target slightly off-center (rule of thirds), leaving space ahead of movement.",
  "- Do not invent camera-shake properties; use supported short moves and restrained impact effects.",
  "- Spotlight method: target region full color; everything else dimmed to 30-40% and slightly desaturated.",
  "- Reveal styles (pick one per video): fill sweeps from the center outward / wipe left to right / fade up with a border draw.",
  "- Border draw-on: stroke animates along the outline over 0.6-1.0s.",
  "- Inner glow on the selected area, so it feels active.",
  "- Multiple regions: stagger them 0.1-0.2s apart, never all at once.",
  "- Retain captured territory and persistent highlights across camera shots; fade only when the story ends them.",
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
  "- Use two label sizes only: large spaced capitals for countries/regions, normal for cities.",
  "- Letter-spacing: wide tracking on country/region names (feels like real atlases), normal on cities.",
  "- Curved labels for rivers, seas, and mountain ranges.",
  "- Language/script: use the correct native spelling or standard English exclonym. Be consistent.",
  "- Exit: labels fade out before the camera leaves, not after.",
  "- Avoid label collisions: auto-check overlaps.",
  "- Phone test: minimum text height about 4-5% of frame height.",
  "- Dot marker with a pulse ring for cities: pulse once or twice, never continuously.",
  "- Pin drop: quick fall, a tiny bounce, then settle.",
  "- Icons (tanks, planes, ships): simple flat silhouettes, same style across all. Don't mix realistic with cartoon.",
  "- Icon rotation follows the movement direction.",
  "- Cluster handling: simplify formations at wide zooms without count badges; store real counts in narration/description metadata.",
  "- Size: scales slightly with importance.",
  "- Path draws itself (stroke-dash animation), with the head leading.",
  "- Curved paths (bezier arcs) for long distances. Straight lines look like a ruler.",
  "- Arrowhead appears last and rotates along the curve tangent.",
  "- Trail: after movement, the line fades to 30-50% opacity but stays, showing the history.",
  "- Dashed line = planned or uncertain; solid = confirmed.",
  "- Moving dot/vehicle travels along the path with ease-in-out. Slow at start and end.",
  "- Multiple routes: stagger the starts; use each owner's registered color consistently for its objects, fill, borders, and arrows.",
  "- Line width tapers from thick to thin to show direction and momentum.",
  "- Sea routes follow water and air routes arc higher (add a tiny shadow dot on the ground).",
  "- Troop advance: thick arrow, drawn gradually along the route, with a slightly ragged edge at the head.",
  "- Front line: thin, irregular, slightly wobbling line. Real fronts aren't smooth.",
  "- Territory capture: color spreads like ink from the origin point, not an instant fill.",
  "- Battle: linked attack, impact ring, 0.5s pause, damage keys, lingering smoke, then territory result; stagger the stages.",
  "- Siege: concentric rings tightening around a city.",
  "- Bombing/air strike: short flash, expanding ring, then a lingering dark scorch dot.",
  "- Naval: small ship icons + a wake line behind them.",
  "- Retreat: reversed arrow, faded or desaturated color, shorter and thinner.",
  "- Ceasefire/peace: line turns from red to neutral grey/white, with a calm slow pulse.",
  "- Capital falls: dramatic hold: dim the world, spotlight on the city, small freeze for 0.5s.",
  "- Put casualties and statistics only in scene narration/description metadata; no number cards or casualty panels.",
  "- Show scale honestly: don't make arrows bigger just to look dramatic if the forces were small.",
  "- Tone: respectful, restrained. No gore, no cartoon explosions for serious history.",
  "- Use a wipe or flood, not a hard swap.",
  "- Show the old holder's color shrinking while the new one grows.",
  "- Briefly flash the border outline of the changed area.",
  "- Change the scene-panel year at the same moment, only if years are requested and supplied in the script.",
  "- Keep a faint ghost outline of the previous borders for 1-2s for context.",
  "- Show numeric scale honestly through object count and formation (at most 100 visible); no on-map counters.",
  "- Use refined, steady numerals only in the optional scene-panel year display.",
  "- Choropleth: use a colorblind-safe sequential palette; explain values in narration/description metadata, never an on-map legend.",
  "- Bars growing from the region's center for comparisons. Cap the heights so they don't block the map.",
  "- Heat/density: soft blur gradient, low opacity, never hide the base map.",
  "- Use location names only by default. Explanation/emphasis text or counters require an explicit brief request; source notes stay in metadata and dates stay in the scene panel.",
  "- Put figures and units in scene narration/description metadata, never in map labels.",
  "- Dates appear only in the optional scene-panel display; hide it with panel: false when years are not requested.",
  "- Year change: digits roll or fade, not pop.",
  "- Express historical time through scene year/endYear/yearEra, never custom timeline text or date labels.",
  "- Time jumps: speed up the date ticker, then slow down when arriving at the target date.",
  "- Use yearEra only for the requested scene-panel historical era; no chapter or phase labels.",
  "- One color = one meaning, forever.",
  "- Palette: 1 neutral base family + max 3-4 accents.",
  "- Contrast check: run text vs. background contrast (aim for 4.5:1 or better).",
  "- Colorblind safety: don't rely on red vs. green alone. Add pattern or shape; labels remain place names only.",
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
  "- Leave negative space around place labels; never cover the thing they name.",
  "- Leading space: if something moves right, leave empty room on the right.",
  "- Vertical (9:16): stack info vertically, use bigger text, and zoom in tighter.",
  "- Avoid the bottom 15-20% on Shorts/Reels (the UI covers it).",
  "- Shot length: 3-5s typical; 2s minimum for simple ideas.",
  "- Vary rhythm: fast, fast, slow-hold, fast. Constant speed = boring.",
  "- Reading time rule: about 3 words per second, plus 0.5s buffer.",
  "- Opening 3 seconds: show the hook visually right away (the main place or conflict), not a logo.",
  "- Ending: hold the final state for 1-2s within the exact requested duration; no summary text.",
  "- Camera travel as the transition is best.",
  "- Match elements: zoom into a city dot → it becomes the next scene.",
  "- Chapter break: use a lighting dip with supported sunlight keys, never a title card.",
  "- Avoid: star wipes, spins, flashy presets.",
  "- Film grain (very light, 2-4%) hides banding in gradients.",
  "- Vignette (subtle).",
  "- Soft glow only on highlights, never on everything.",
  "- Chromatic/fancy glitch: skip unless it's a stylistic choice.",
  "- Anti-aliasing: zoom into 200% on the edges. If jagged, increase the render quality.",
  "- Consistent stroke widths and corner radii across all UI pieces.",
  "- Frame rate: 30fps minimum, 60fps for smooth camera moves (especially fast zooms).",
  "- Resolution: render at 1080p minimum, 4K if the camera zooms deep, then downscale.",
  "- Use only supported camera/effect properties; never add invented motion blur or shutter-angle fields.",
  "- Color space: keep consistent (sRGB) so colors don't shift on export.",
  "- Bitrate: high enough that thin lines and text don't smear (platforms compress hard).",
  "- Test export a 5s clip first, and check on an actual phone.",
  "- Cite sources for borders and numbers in description metadata only; no end cards or source labels.",
  "- Neutral language and symbols, especially for disputed regions.",
  "- Don't invent geography: no fake front lines presented as fact. Mark estimates as \"approximate\" in description metadata only.",
  "- Consistent naming (pick one standard for place names)."
].join('\n');

/** Complete JSON instructions shared by copy and download. */
export function buildStoryboardAIPrompt({guide,reference,example}){
  return JSON.stringify({
    task: "Write a complete, importable FrameFlow storyboard JSON using the story brief and documentation in this JSON instruction package.",
    output: {
      format:"json",fileName:"storyboard.json",mimeType:"application/json",delivery:"downloadable_file",oneObjectOnly:true,extraProse:false,
      fileContent:{markdownFences:false,beginWith:"{",endWith:"}"},
      fallback:{delivery:"single_code_block",language:"json",prettyPrint:true,extraProse:false},
      requirement:"Return the final output in JSON format only. Create and attach a real downloadable storyboard.json file containing one executable FrameFlow storyboard object. Use your file or artifact tools when available. The file contents must begin with { and end with }, with no Markdown fences. Do not display the storyboard as ordinary chat text. If you cannot create attachments, return the complete, indented JSON inside exactly one code block labeled json, with no surrounding explanation. Never claim a file is attached unless you actually created it.",
    },
    storyBrief: {
      "MY STORY BRIEF": "[Replace with my story, narration or research, including dates, locations, events, sides/forces, troop counts, and outcome.]",
      videoDuration: "[Required total video duration]",
      presentation: "[Canvas size, FPS, map era/source, colors, camera style, labels, and effects]",
      scriptWithTimestamps: "[Paste the script line by line with timestamps]",
      locationLabelLanguageAndFont: "[For example: Bangla with Hind Siliguri, or English with Georgia]",
      baseMapAtlasLabels: "[off: only scripted location labels / on]",
      showScenePanelYears: "[yes: years are in the script / no: panel false]",
      additionalText: "[Default: location names only. Explicitly list any requested explanation/emphasis text and counter start/end values. Dates still use the scene panel.]",
      availableAudio: "[Exact audio filenames, purpose, and source lengths; or none]",
      images: "I will add images manually. Create appropriate object placeholders without image references.",
      existingMap: "[Attach an exported current-map script to preserve, or none]",
    },
    mapAnimationPrompt: STORYBOARD_MAP_ANIMATION_PROMPT,
    instructionPriority: "The reference schema, IDs, enums and limits decide technical validity. The mapAnimationPrompt directs the story and overrides older stylistic advice, reference defaults and illustrative examples about labels. By default only location names may appear on the map. Add explanation/emphasis text or numeric counters only when the brief explicitly requests them, using its supplied text and values. Dates appear only in the scene panel when explicitly requested and supplied. Examples illustrate syntax and capabilities, not permission to add unsolicited text. Preserve the technical schema while applying these directing rules.",
    authoringRules: [
  "Apply every section of mapAnimationPrompt, including the label hard rule, script-first beat planning, audio timing, camera language, territory direction, war sequence, continuity, pacing, accuracy and final self-check. Keep all beat planning internal. Its worked example illustrates direction, not verified historical facts or a ready-to-import complete storyboard.",
  "Allow only exact place names in pin/label actions by default, with exactly one label per place. Explanation/emphasis text or counters require an explicit brief request and supplied wording/values. Set options.showLabel: false on every object, shape, effect, highlight, border and group; omit options.label on those layers. Do not use bannerTitle, plaque text, troopCount or arrow/front labels. Highlights default to showing labels. Store people/army names, figures, narration, approximations and sources in narration/description metadata unless the requested Text tool needs a supplied figure. If atlas labels are off, set project.atlasLabels.visible: false, project.area.name: false, project.area.cities: false and project.mapDetails.names: false. Show labels 0.2-0.3s after the camera lands and fade them before it leaves. Use only two text sizes and the requested language/font.",
  "Use reference.textTools for the Text menu's Labels, Explain and Highlight presets, text-only pin model, animation values, counters and working examples. Text is type pin with options.showIcon:false, showLabel:true and label; never invent action type text or a labelPreset option. Copy the selected preset's labelStyle object. Legacy type label uses action.text. Thumbnail Studio text warp, gradients and 3D are separate features and are not Map storyboard options.",
  "Treat place as the geographic anchor and offsetX/offsetY as independent text displacement. Pick or move an anchor by changing place; reposition text by changing offsets while keeping place fixed. A connector is automatic; a geographic tag's yellow pointer ends at the exact location, including rotated/tilted views. Distinguish layer labelPlacement (map anchor or canvas percentages) from labelStyle.placement (map-surface or upright rendering). Never add invented anchorX, pointerTarget, pointerLength or connector options.",
  "Use textAnimation none/fade/slide/pop/typewriter/counter. For requested counters use counterFrom, counterTo, counterDecimals, counterPrefix, counterSuffix and counterGrouping. Prefer action animateFor in seconds or animation start/end in absolute video seconds; native animStart/animEnd/animDur are frames. Hold the finished text or count until the action ends.",
  "Read the entire brief, format guide, option reference, and example. Use all relevant FrameFlow capabilities to tell my story: cameras, movement, resizing, groups, formations, attacks, damage, front lines, conquest, paths, lighting, landscapes, labels, panels, images, and audio. The full feature set is available; do not force unrelated features into a story. If I request a feature showcase, demonstrate the toolkit categories within the editor's limits.",
  "If essential story facts or duration are missing, ask concise questions using a JSON object with a questions array. Every reply must be JSON, including clarification questions. Put clarification questions in one json code block; never reply with a plain text script or explanatory prose. Do not invent historical facts, unsupported property names, IDs, map territories, or available media. Use explicit coordinates for places absent from the built-in names. Uploaded filenames must match the files I actually have.",
  "Create a real downloadable file named storyboard.json as the final deliverable, containing ONE valid JSON storyboard object. Do not paste a wall of JSON into ordinary chat text. If attachment creation is unavailable, put the entire pretty-printed JSON inside one fenced code block labeled json, so I can use its Copy button and save it as storyboard.json. No JavaScript, comments, ellipses, trailing commas, or explanatory prose. Code fences are allowed only around the fallback chat block, never inside the actual file. Plan the shot list internally; express the resulting shots as timed JSON scenes and actions. Supply actual scene/action instructions: narration alone is not an executable command.",
  "Match the requested duration exactly. Cover the video clock deliberately; order scenes by start time, fit actions and keys inside their scene/action, and avoid conflicting camera directions. Storyboard start/end/at values use absolute video seconds or timestamps, including keys inside scenes. Native layers, cameraTracks, and native *Keys arrays use integer FRAME numbers. Do not mix these clocks. Use FPS 24, 30, or 60.",
  "Use root and action fields exactly as listed in reference.format. Put layer-specific properties in action.options. reference.project is a NATIVE example: inside the storyboard project block use only reference.format.projectSettings. Put name, fps, and duration at the root; put native actions in layers and native shots in cameraTracks. Do not put native frames/actions/shots inside project.",
  "Use explicit type: custom scenes with type: object actions for each subject. Put from/to or path movement on the same object; keep one layer per subject. Avoid scene shorthand that generates duplicate units or effects. Use stable unique action IDs for groups and linked attacks. Group memberIds must refer to real object IDs; an object belongs to at most one group. Keep the full story within 100 scenes, 200 map layers, and the editor's other documented limits. Visible object count is at most 100; put larger real force sizes in narration/description metadata and never use troopCount, because it draws a count label.",
  "Keep the map visually active where appropriate: continuous zoom/pan, follow shots, orbit/tilt, moving units, attacks, and changing paths/lighting. Animate object size only when the story calls for a real size change or intentional emphasis; camera zoom already changes map-scaled objects. Do not add size growth just to accompany a zoom. Use deliberate holds only when they serve the story. Follow mode spans its scene and does not accept duration or a destination. Use camera.keys, camera.preset with native options, or cameraTracks for precise direction. Do not combine incompatible camera forms.",
  "Honor explicit colors, sizes, object views, fonts, borders, fills, visibility, and stacking. Use only valid enum values from the catalogue. Defaults are examples, not instructions to place every default field on every layer. All native fields remain available through layers/cameraTracks for exact editor control, including split source clocks and paired camera samples.",
  "Do not claim narration is automatically voiced. Use the audio list only for supplied source files, with correct trim offsets and source/video bounds. When an image is needed, create a type: object layer with the appropriate built-in unit, or use unit: artwork for an image placeholder (portrait, image, or banner when that presentation is needed). Give the object a descriptive name, location, timing, movement, and sensible map-relative scale. I will manually add its image in the editor. Do not request image uploads, invent filenames, fetch or generate images, or insert asset: image references, external image URLs, image data URLs, or an image property into new objects. Preserve images already present in an explicitly supplied current-map script. Omit audio to preserve existing session clips; [] clears them. Audio buffers are session-only.",
  "Check the final JSON against the guide, allowed fields, enum IDs, numeric limits, time bounds, group/attack references, camera rules, source-file requirements, and total layer count before returning it. Check object proportions at the widest and closest camera views, including group scaling and all size keys, so objects do not overwhelm the map. Confirm new image placeholders import without requiring image files. I will run Preview storyboard in FrameFlow before building.",
  "Keep geographic objects, units, image placeholders, and pins proportional to the map. Prefer options: {\"sizeMode\":\"map\",\"sizeZoom\":5} on each explicit object/pin action; choose sizeZoom to match the actual reference camera zoom where its base size is calibrated, rather than blindly copying 5. Map scaling multiplies the base/keyed size by 2^(cameraZoom-sizeZoom): objects shrink when zooming out and grow with the map when zooming in. Choose a modest base size for the subject, route, and available space, and inspect both zoom extremes. Avoid stacking large sizeFrom/sizeTo values, size keys, or group scale on top of camera zoom. For a constant geographic footprint, set equal sizeFrom and sizeTo values, or use action motion: none to suppress automatic size growth while retaining scripted path movement. Use fixed screen sizing only when explicitly requested or appropriate for a deliberately constant-size annotation. Keep panels and reading text legible on screen."
,
  "Use effects more actively to explain events: choose supported fire, lingering smoke, targeted cannon/musket/arrow attacks, artillery barrage, impact rings, damage states, and other relevant effects instead of relying only on camera movement. Stagger the effect, damage, smoke, and aftermath so the viewer understands the cause and result. Match the historical event and tone; avoid arbitrary explosions or unsupported effects.",
  "Show territory changes visibly. Establish the previous owner with a consistent territory color and border, then reveal the new owner over the exact affected region using supported highlight/conquest or front-line actions. Use gradual sweeps or spreading fills, coordinate the date change with the transfer, and keep the resulting control visible for as long as the story needs it. Overlap the old fill beneath the new reveal until the new fill has covered it; do not hard-swap ownership or invent borders.",
  "Keep earlier objects, routes, fronts, captured territory, damage, and useful aftermath present when the next part begins. A camera shot ending is not a reason to delete its world state. Move the camera to the next location while retaining the earlier layers for a necessary storytelling interval, through return visits, or until the underlying situation changes. Choose each layer end deliberately; fade object exits with options.exit: fade when removal is justified rather than making them vanish abruptly. Keep damaged or destroyed objects in their final state when needed to explain the consequences.",
  "Implement cross-shot continuity within the documented timing rules. Use one long-lived type: custom scene with motion: none, panel: false, and the camera field omitted for persistent world layers, then overlapping, ordered camera scenes for each shot; or use native layers with frame-based timing and independent camera tracks. Camera movements themselves must not overlap. An action must still fit inside its own parent scene. Finish movement/reveals early with movement or animateFor, and extend the same layer visibility beyond the next camera move so it holds its final position or captured area. Do not duplicate an object every shot, extend actions beyond their parent scene, or reset the whole map for each new beat."
],
    objectUse: {
  "instruction": "Use objects more actively throughout the storyboard. Represent the important people, armies, vehicles, aircraft, ships, cities, bases, forts, buildings, infrastructure and supplies with relevant built-in object IDs from reference.enums.objects, instead of telling the story only through text, camera moves or territory fills. Give these objects purposeful movement, formations, interactions, damage or emphasis where the facts support them. Reuse each subject and its ID across shots, keep it visible for the necessary time, choose normal/isometric view deliberately, scale it with the map, and respect object/layer limits. Use enough objects to explain the story without cluttering the map. For custom images, retain the existing manual-image placeholder policy."
},
    territorySelection: {
  "preference": "Prefer the selected map's existing territory geometry. Use its built-in countries, states/provinces, districts, regions, historical polities and already-defined areas whenever they match the intended place, time and extent.",
  "selectionOrder": [
    "An exact existing territory in the selected map or available regional detail pack",
    "A supported selection or combination of existing regions that matches the required area",
    "A custom polygon only when a suitable existing territory or combination is unavailable"
  ],
  "identifiers": "Use the exact country/region names and keys from the selected map, supplied project or inspector. Do not invent territory IDs or assume a region is missing simply because you do not know its key. Ask for the selected map or exact key if that information is essential and unavailable.",
  "changes": "Show ownership and conquest changes by reusing these existing territory targets with new colors, reveals or borders. Do not redraw an available country or region as a rough freehand polygon.",
  "fallback": "If the required territory, partial occupation sector or historical extent is not available, create a custom polygon from verified coordinates and mark approximate boundaries clearly. Do not substitute a whole modern country for a smaller or historically different area merely to avoid custom geometry."
},
    objectViewGuidance: {
  "normal": {
    "value": "side",
    "useFor": "Normal/side view is best for wide world or regional shots, dense formations, simple route/logistics diagrams, clear silhouettes, and comparisons where depth would add clutter."
  },
  "isometric": {
    "value": "isometric",
    "useFor": "Use isometric view for closer tactical scenes, cities, buildings, forts, infrastructure, ships and vehicles where visible depth helps explain their position or action. Keep the map, labels and formations readable; do not use it automatically for every object."
  },
  "back": {
    "value": "isometricBack",
    "useFor": "Use the rear isometric view when an object is moving away from the viewer or that face is needed for the shot. It is a meaningful facing choice rather than random visual variation."
  },
  "movement": "For moving isometric objects, prefer options.objectFacing: path so the editor chooses the front/back view and left/right facing from the route. Use objectFacing: manual plus supported objectView keys only for deliberate shot-specific view changes. Keep the same object and ID across shots.",
  "artwork": "Image badges, artwork, portraits, banners and flags use the side/front view; the editor keeps these front-facing. Do not request isometric views for these assets, or put objectView on non-object actions.",
  "consistency": "Choose views according to each shot, maintain a consistent visual language within a group, and check map-relative size and occlusion at wide and close camera zooms. Normal view uses the JSON value side, not normal. Object view is independent of camera pitch."
},
    scenePanel: {instruction:"Show only the historical year/date/time in the dedicated scene-panel time display anchored at the top of the frame, and only when the user explicitly requests years supplied in the script. Otherwise set panel: false. Put dates in scene year/endYear/yearEra fields, or the corresponding native scene action options. Never create type: label actions for dates, years, timestamps, date ranges, date stamps, or time tickers. Do not append dates to pin labels, object labels, or other map captions. Map labels are location names by default; use additional non-date Text only when explicitly requested. All date-stamp/ticker suggestions in the filmmaking checklist refer to this optional scene-panel display. Use refined date typography, a small era suffix when appropriate, and fine decorative date rules. No event title, description, card, fill, gradient, or background. Keep story titles and narration as metadata. If no historical year is provided, hide the scene panel rather than inventing a date."},
    filmmaking: {
      guidance: "Apply the following checklist wherever relevant to the brief, subject to mapAnimationPrompt, its location-only default, and its explicit-request exception for additional Text. Plan and research before composing the final JSON; keep the shot list and production notes out of the response. The documented schema, available assets, and editor limits take precedence over stylistic suggestions. Use only supported fields and effects; do not invent settings for projection, motion blur, export codecs, or other unavailable features. Treat export and phone checks as production guidance, not extra JSON properties. Verify facts and figures from two sources where requested; never claim verification without consulting the sources. If essential evidence is unavailable, ask for it. Put necessary attribution and approximation notes only in description/narration metadata, never in map labels.",
      checklist: STORYBOARD_FILMMAKING_CHECKLIST.split('\n').map(item=>item.replace(/^- /,'')),
    },
    formatGuide: guide.trim(),
    reference,
    example,
    finalInstruction: "Use MY STORY BRIEF to create and attach a downloadable storyboard.json file containing the complete importable storyboard. If file tools are unavailable, return exactly one pretty-printed json code block, with no ordinary chat-text storyboard or surrounding prose. Do not claim an attachment exists unless you created it. If essential story facts or total duration are missing, return a JSON object with a questions array in a json code block first. Plan shots internally. All file or code-block contents must be valid JSON.",
  },null,2)+'\n';
}
export function storyboardGuideText(html){
  return html.replace(/<(script|style|nav)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
    .replace(/<br\s*\/?\s*>/gi,'\n').replace(/<\/(?:p|h[1-6]|pre|tr|li|section|div)>/gi,'\n\n')
    .replace(/<\/(?:td|th)>/gi,' | ').replace(/<[^>]+>/g,'')
    .replace(/&#(x[0-9a-f]+|\d+);/gi,(_,value)=>String.fromCodePoint(value[0].toLowerCase()==='x'?parseInt(value.slice(1),16):Number(value)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g,(_,key)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[key])
    .replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
