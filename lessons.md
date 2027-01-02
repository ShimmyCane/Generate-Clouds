# Lessons learned: Generate Clouds, 0.1 to 2.0

What the history of this project teaches, across features. The detail for each feature is in `research/lessons.md`; the questions and answers are in `convo/`.

## Asking and building
- **Build first, then ask.** The first version came with its choices written down and questions under them. It was quicker to redirect than to specify.
- **"Add a page" means the same app, another view.** A night page with its own renderer was quick to write and looked like a different app. Start from the engine that exists (0.10.0).
- **A short complaint is a real fault.** "It froze", "why do I get this?" and "it's just too slow" each led to a cause no check had caught.
- **The person's eyes and photographs beat a reading of the physics.** A photo of a windy dusk found a wrong number in the air model that a calculation using the same numbers could not.

## The picture
- **Measure before trusting.** Numbers tuned by eye were wrong by a third to ten times, and looked fine.
- **Good enough is the goal.** One reference calculation, one simple fitted rule, then stop.
- **A physically better rule can look worse.** Keep the old one and write down why.
- **Tie a feature to what it really depends on** (the data, the time, the rain on that line of sight). Fixed masks look fake.
- **A shared number changes in every place** (the air model lives in `js/sun.js` and in the shader).

## Speed
- **Time the parts before choosing a fix.** Turning each part off in turn showed the sky sum was 9% of a frame and the height-free cover lines 29 to 49%; reading the code had ranked them the other way round. A fix a talk measured as twice as fast (fewer light taps behind thick cloud) gave 8 to 10% here.
- **Bake what does not change with height.** One map of the cover lines, drawn only when its inputs change, took a quarter off most frames with the same shapes; with the map off the picture is the same to the pixel, which keeps the check honest.
- **Measure how long the page is held, not only what it ends up showing.** A frozen page passed every check.
- **Build only what a page needs.** The night page stopped compiling cloud code: 8 s held became under 1 s.
- **Show something first, fetch later,** and draw the nearest thing the device already has.
- **A light first build may drop lighting, not shapes,** or the swap looks like another sky.

## Data
- **A fallback must not invent the thing the page is about.** A failed forecast drew a cumulus sky over a clear city.
- **"Now" is the place's own clock,** not UTC.
- **Say what was not measured.** Made-up features stay labelled.

## Testing
- **No browser can be fetched here? Run the page in node.** A made-up DOM and a `GC.GL.create` that records each draw, then the last full frame redrawn with moderngl on the CPU, gave true pictures of whole opens (2.4.0). The ground is flat without its data.
- **A map's colours are not the ground's colours.** Map tiles are drawn to be read: near-white land, pink roads, names. Sort them into land cover and use the cover's own colour (2.5.0).
- **Two fields that should agree must come from one source.** Rain had its own copy of the cloud pattern on a clock that no longer ran, so showers fell from clear sky (2.5.0).
- **A test camera must stand above the ground.** Use `GC.Terrain.ceilAt`; from under the ground, a reflection can look like sky.
- **Look at every picture.** Passing checks are not looking.
- **When a change should change nothing, compare pixel by pixel.**
- **Judge motion with frames over time.** A still hid a dotted lattice in the rain.
- **Software rendering cannot settle real speed, heat or sensors.** Write those down as open device checks in `todo.md`.
- **A test that passes on the wrong folder, or a baseline with the menus showing, proves nothing.** Check what was actually tested.

## Working in the repository
- **After a squash merge, start the branch again from `main`.**
- **Test scripts stay out of the repo;** the notes keep the method and the numbers.
- **The repo is public:** no home places, no photos sent in, no personal details.

## The iOS app (2.0)
- **A web page becomes an app with a thin shell.** The shell supplies only what a web view lacks: saving files, location, motion sensors, links that leave the page.
- **A method in the wrong form can compile and never be called.** The motion permission method was written as `async`, which Apple does not offer for it. A reviewing agent caught it from the documentation; the build did not.
- **A phone's safe areas do not exist in a desktop browser.** The settings close button sat under the status bar. Emulate the insets before calling a layout done.
- **A page opened from a file does not say who it is to map servers.** The app names itself.
- **No Mac is needed to build or try it.** GitHub's Mac compiles the app and can run it in a simulated iPhone, and the job log carries back what the app printed and small screenshots.

## Testing with agents
- **Give each agent a different job.** One read the native code and the workflow; one drove the packaged page as a phone. Each found a fault the other could not have, after the app had already compiled.
- **An agent's finding is a claim.** Check it against the documentation or a run.

## Scale (2.1)
- **Every scale needs its own structure.** A sky that is right at 1 km still reads as wallpaper from 100 km and as noise from space. Ask what organises the picture at each height the camera can reach, and check that the camera can reach far enough to see it.
- **A shape left to 3-D noise is a blob.** Where a cloud begins and ends must come from what the cloud is, not from chance.
- **Fit a look to a number where there is one.** The drawn cover was a third short of the reported cover; a replica of the noise in JavaScript measured it in seconds.
- **Preview the cheap picture first.** A flat map of the storms took half a second to redraw; the same change in the sky took minutes.
- **When something is missing from a picture, look from above.** The cloud was there; the renderer's steps never reached it.

## On a tablet (2.2)
- **A page at rest is not idle.** The sharp picture was redrawn again and again with under a second between; a tablet needs long rests and fewer pixels.
- **A crash nobody can reproduce needs a note from the device.** The page now records what it was doing and shows it in ⚙️.
- **Fading controls must not be pressable.** The touch that wakes them would otherwise press a button nobody could see.

## Release (2.1)
- **Put a workflow's decisions in scripts** that a test can feed made-up cases, with no GitHub and no Mac.
- **Say what "rebuild" means in the version rule.** "Only a new major version" left ordinary merges without an app.

